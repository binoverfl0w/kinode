// Direct lines between friends' browsers, over which slices are passed on.
const HIGH = 512 * 1024;

export class Mesh {
  constructor(relays, signal) {
    this.config = { iceServers: relays.map(r => r.username ? r : { urls: r.urls }) };
    this.signal = signal;
    this.lines = new Map();
    this.onslice = () => {};
    this.onask = () => {};
    this.onchange = () => {};
    this.passed = 0;
    this.take = 0;
    this.accepts = () => true;
    // Whether to pass anything on, and at most how many bytes a second, if that is not 0.
    this.gives = true;
    this.limit = 0;
    this.credit = 0;
    this.counted = 0;
  }

  async call(id) {
    this.drop(id);
    const l = this.line(id);
    // Nobody answers who does not want this line.
    setTimeout(() => { if (this.lines.get(id) === l && l.chan?.readyState !== "open") this.drop(id); }, 25000);
    this.wire(l, l.pc.createDataChannel("slices", { ordered: false }));
    await l.pc.setLocalDescription();
    this.signal(id, { sdp: l.pc.localDescription });
  }

  line(id) {
    let l = this.lines.get(id);
    if (l) return l;
    const pc = new RTCPeerConnection(this.config);
    l = { id, pc, chan: null, queue: [], bytes: 0, sent: 0, got: 0, have: new Set(), gives: true, early: [] };
    this.lines.set(id, l);
    pc.onicecandidate = e => e.candidate && this.signal(id, { ice: e.candidate });
    pc.ondatachannel = e => this.wire(l, e.channel);
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" && this.lines.get(id) === l) this.drop(id); };
    return l;
  }

  async hear(id, m) {
    if (!this.accepts(id)) return;
    try {
      const old = this.lines.get(id), offer = m.sdp?.type === "offer";
      // Two calls at once: that of the later comer counts, and `call` was only ever made by them or by hand.
      if (offer && old?.pc.signalingState === "have-local-offer" && this.me > id) return;
      if (offer) this.drop(id); else if (!old) return;
      const l = this.line(id);
      if (m.sdp) {
        await l.pc.setRemoteDescription(m.sdp);
        if (m.sdp.type === "offer") {
          await l.pc.setLocalDescription();
          this.signal(id, { sdp: l.pc.localDescription });
        }
        for (const c of l.early.splice(0)) await l.pc.addIceCandidate(c);
      } else if (m.ice) {
        if (l.pc.remoteDescription) await l.pc.addIceCandidate(m.ice); else l.early.push(m.ice);
      }
    } catch (e) { console.warn("kinode: line to", id, e); }
  }

  wire(l, chan) {
    chan.binaryType = "arraybuffer";
    chan.bufferedAmountLowThreshold = HIGH / 2;
    chan.onbufferedamountlow = () => this.pump(l);
    chan.onopen = () => { l.chan = chan; this.onchange(l); };
    chan.onclose = () => { if (this.lines.get(l.id) === l) this.drop(l.id); };
    chan.onmessage = e => {
      if (typeof e.data !== "string") { l.got += e.data.byteLength; return this.onslice(e.data, l); }
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (typeof m.gives === "boolean") l.gives = m.gives;
      if (m.take !== this.take) return;
      if (Array.isArray(m.have)) l.have = new Set(m.have);
      if (Array.isArray(m.need)) this.onask(l, m.n, m.need.slice(0, 1024));
    };
  }

  drop(id) {
    const l = this.lines.get(id);
    if (!l) return;
    this.lines.delete(id);
    l.pc.close();
    this.onchange(null);
  }

  open() { return [...this.lines.values()].filter(l => l.chan?.readyState === "open"); }

  // What is still to be passed on, in bytes: more than a little means this upload is too slow for its share.
  behind() { return this.open().reduce((a, l) => a + l.bytes + l.chan.bufferedAmount, 0); }

  // What this viewer, and the host, will have passed on from here.
  allow(gives, limit) {
    this.limit = limit;
    if (gives === this.gives) return;
    this.gives = gives;
    if (!gives) this.forget();
    this.tell({ gives });
  }

  pass(buffer) { for (const l of this.open()) this.give(l, buffer); }

  give(l, buffer) { if (!this.gives) return; l.queue.push(buffer); l.bytes += buffer.byteLength; this.pump(l); }

  pump(l) {
    if (!this.limit) { while (this.one(l)); return; }
    const now = performance.now();
    this.credit = Math.min(this.credit + this.limit * (now - this.counted) / 1000, this.limit / 4);
    this.counted = now;
    // By turns, so nobody waits for another's whole queue.
    let more = true;
    while (more && this.credit > 0) { more = false; for (const o of this.open()) if (this.credit > 0 && this.one(o)) more = true; }
    if (this.credit <= 0 && !this.later) this.later = setTimeout(() => { this.later = 0; this.pump(l); }, 40);
  }

  // Sends one slice. False: there is none, or no room.
  one(l) {
    if (!l.queue.length || l.chan?.readyState !== "open" || l.chan.bufferedAmount >= HIGH) return false;
    const b = l.queue.shift();
    l.bytes -= b.byteLength;
    // Got there another way meanwhile.
    if (l.have.has(new DataView(b).getUint32(0))) return true;
    this.passed += b.byteLength;
    l.sent += b.byteLength;
    if (this.limit) this.credit -= b.byteLength;
    l.chan.send(b);
    return true;
  }

  // How each line runs: near, direct or through a relay, and how long there and back.
  async look() {
    for (const l of this.open()) {
      try {
        const all = await l.pc.getStats(), pairs = [...all.values()].filter(s => s.type === "candidate-pair");
        const p = pairs.find(s => s.selected) ?? pairs.find(s => s.nominated && s.state === "succeeded");
        if (!p) continue;
        const ends = [all.get(p.localCandidateId)?.candidateType, all.get(p.remoteCandidateId)?.candidateType];
        l.how = ends.includes("relay") ? "relay" : ends.every(e => e === "host") ? "near" : "direct";
        if (p.currentRoundTripTime != null) l.trip = Math.round(p.currentRoundTripTime * 1000);
      } catch {}
    }
  }

  // After a jump, nothing that waits is of use to anybody.
  forget() { for (const l of this.lines.values()) { l.queue = []; l.bytes = 0; } }

  start(take) { this.take = take; this.forget(); for (const l of this.lines.values()) l.have = new Set(); }

  say(l, m) { l.chan.send(JSON.stringify({ ...m, take: this.take })); }

  tell(m) { for (const l of this.open()) this.say(l, m); }

  close() { for (const l of [...this.lines.values()]) { this.lines.delete(l.id); l.pc.close(); } }
}
