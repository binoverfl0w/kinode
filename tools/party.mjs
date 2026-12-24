// Simulated friends in real browsers, watching a real film from a real kinode.
//   node tools/party.mjs CLIP [scene ...]      scenes: all blocked slow late leave jump   (default: every one, in turn)
// UPLOAD and QUALITY (Mbit/s) can be set in the environment, besides what tools/rig.mjs names. Each scene has two ports of its own.
import { browse, errors, folder, invitation, port, seek, shot, sit as seat, start, tap, wait } from "./rig.mjs";

const [clip, ...asked] = process.argv.slice(2), PORT = port(8570);
const SCENES = {
  all: { friends: 5 },
  blocked: { friends: 5, blocked: [4] },
  slow: { friends: 5, slow: [4] },
  late: { friends: 4, late: true },
  leave: { friends: 5, leave: true },
  jump: { friends: 5, jump: true },
};

// Runs in every page before kinode's own code.
function before({ blocked, slow }) {
  const Real = RTCPeerConnection;
  // Works offline, and a blocked friend finds no way to anybody.
  window.RTCPeerConnection = function (c) { return new Real({ ...c, iceServers: [], iceTransportPolicy: blocked ? "relay" : "all" }); };
  if (slow) {
    // A thin uplink: what is sent leaves at `slow` bytes a second, over all lines together.
    const send = RTCDataChannel.prototype.send, real = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, "bufferedAmount").get, line = [];
    RTCDataChannel.prototype.send = function (b) { if (typeof b === "string") return send.call(this, b); this.held = (this.held || 0) + b.byteLength; line.push([this, b]); };
    Object.defineProperty(RTCDataChannel.prototype, "bufferedAmount", { get() { return real.call(this) + (this.held || 0); } });
    let credit = 0;
    setInterval(() => {
      credit = Math.min(credit + slow / 50, slow / 5);
      while (line.length && credit > 0) {
        const [c, b] = line.shift();
        c.held -= b.byteLength; credit -= b.byteLength;
        if (c.readyState === "open") send.call(c, b);
        if (c.held < 262144) c.onbufferedamountlow?.();
      }
    }, 20);
  }
  window.log = { rows: [], stall: 0 };
  let last = performance.now();
  setInterval(() => {
    const now = performance.now(), k = window.kinode, v = document.querySelector("video"), p = k?.play;
    if (p?.running && p.pos < k.player.film.duration) {
      if (!k.player.ready) log.stall += now - last;
      else if (!v.paused) log.rows.push([Math.round((performance.timeOrigin + now) / 500), performance.timeOrigin + now - v.currentTime * 1000]);
    }
    last = now;
  }, 100);
}

async function sit(party, name, url, given = {}) {
  const seated = { name, page: await seat(party.browser, name, url, { height: 720, before, given }), since: Date.now() };
  party.seats.push(seated);
  return seated;
}

async function scene(name) {
  const s = SCENES[name], party = { seats: [], browser: await browse() };
  errors.length = 0;
  const server = await start(folder("party"), PORT + 2 * Object.keys(SCENES).indexOf(name), [clip, "--upload", process.env.UPLOAD || "10", "--quality", process.env.QUALITY || "4", "--address", "film.test"]);
  try {
    const host = await sit(party, "Host", server.url);
    const link = invitation(await host.page.evaluate(() => kinode.me.invite));
    const names = ["Ada", "Bo", "Cleo", "Dov", "Emi"];
    for (let i = 0; i < s.friends; i++) await sit(party, names[i], link, { blocked: s.blocked?.includes(i), slow: s.slow?.includes(i) ? 100000 : 0 });
    const running = () => host.page.waitForFunction(() => kinode.play?.running, { timeout: 60000 });
    const press = () => tap(host.page, "#play");
    await host.page.waitForFunction(() => kinode.film.show);
    const pressed = Date.now();
    await press();
    await running();
    const start = Date.now() - pressed, notes = [];
    if (s.jump) {
      await wait(8000);
      let t = Date.now();
      await seek(host.page, 60);
      await wait(100); await running();
      notes.push(`jump to 1:00 took ${((Date.now() - t) / 1000).toFixed(1)} s`);
      await wait(8000);
      await press(); await wait(1500);
      const at = await Promise.all(party.seats.map(x => x.page.evaluate(() => [document.querySelector("video").paused, document.querySelector("video").currentTime])));
      notes.push(`paused: ${at.every(a => a[0])}, apart by ${Math.round(1000 * (Math.max(...at.map(a => a[1])) - Math.min(...at.map(a => a[1]))))} ms`);
      t = Date.now(); await press(); await running();
      notes.push(`went on after ${((Date.now() - t) / 1000).toFixed(1)} s`);
      await wait(6000);
    } else {
      await wait(12000);
      if (s.late) {
        const t = Date.now(), late = await sit(party, "Late", link);
        await late.page.waitForFunction(() => kinode.player.ready && !document.querySelector("video").paused, { timeout: 60000 });
        notes.push(`the late one saw the film after ${((Date.now() - t) / 1000).toFixed(1)} s`);
      }
      if (s.leave) { const [gone] = party.seats.splice(2, 1); await gone.page.close(); notes.push(`${gone.name} left at 12 s`); }
      await wait(12000);
      await host.page.mouse.move(600, 300); await shot(host.page, name + "-host");
      const other = party.seats.at(-1).page; await other.mouse.move(600, 300); await shot(other, name + "-friend");
      await wait(8000);
    }
    const got = await Promise.all(party.seats.map(x => x.page.evaluate(() => ({ stall: log.stall, rows: log.rows, host: kinode.count.host, friends: kinode.count.friends, passed: kinode.mesh?.passed ?? 0, links: kinode.mesh?.open().length ?? 0, held: kinode.pieces.whole().length, at: document.querySelector("video").currentTime }))));
    // How far apart the pages show the film, half second by half second.
    const by = new Map();
    for (const g of got) for (const [k, d] of g.rows) { if (!by.has(k)) by.set(k, []); by.get(k).push(d); }
    const apart = [...by.values()].filter(a => a.length > 3).map(a => Math.max(...a) - Math.min(...a)).sort((a, b) => a - b);
    const mb = x => (x / 1e6).toFixed(1).padStart(5);
    let out = `== ${name}: began ${(start / 1000).toFixed(1)} s after play; apart by ${Math.round(apart[apart.length >> 1])} ms usually, ${Math.round(apart[Math.floor(apart.length * 0.95)])} ms at worst (95 %)${notes.map(n => "\n   " + n).join("")}\n`;
    party.seats.forEach((x, i) => { const g = got[i]; out += `   ${x.name.padEnd(5)} at ${g.at.toFixed(1).padStart(5)} s, stalled ${(g.stall / 1000).toFixed(1)} s | from host ${mb(g.host)}, from friends ${mb(g.friends)}, passed on ${mb(g.passed)} MB, ${g.links} lines\n`; });
    if (errors.length) out += "   " + [...new Set(errors)].slice(0, 12).join("\n   ") + "\n";
    console.log(out);
  } catch (e) { console.log(`== ${name}: FAILED ${e.message}\n   ${errors.slice(0, 12).join("\n   ")}\n`); process.exitCode = 1; }
  await party.browser.close();
  if (!await server.end() || server.complaints) { console.log(`   ${name}: kinode did not end cleanly`); process.exitCode = 1; }
}

for (const n of asked.length ? asked : Object.keys(SCENES)) await scene(n);
process.exit();
