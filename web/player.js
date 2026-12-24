// Plays the pieces, and keeps in step with the room.
import Hls from "./hls.mjs";

// Two pieces make a little less than 8 s.
const FILL = 7, REFILL = 3.5, DRY = 0.25;

export class Player {
  constructor(video, film, pieces, clock) {
    Object.assign(this, { video, film, pieces, clock, play: null, ready: false, jumped: 0, lean: 0, blocked: false });
    this.onblocked = () => {};
    this.usable = Hls.isSupported();
    if (!this.usable) return;
    const hls = this.hls = new Hls({ loader: loader(film, pieces), maxBufferLength: 32, maxMaxBufferLength: 32, backBufferLength: 12, autoStartLoad: false, enableWorker: true });
    hls.on(Hls.Events.ERROR, (_, e) => {
      if (!e.fatal) return;
      console.warn("kinode: player", e.details);
      if (e.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError(); else hls.startLoad(video.currentTime);
    });
    hls.on(Hls.Events.MANIFEST_PARSED, () => { this.known = true; hls.startLoad(this.target()); });
    hls.loadSource(location.origin + "/film.m3u8");
    hls.attachMedia(video);
  }

  destroy() { this.hls?.destroy(); this.video.pause(); this.video.playbackRate = 1; }

  // Where the room is right now, in seconds.
  target() {
    const p = this.play;
    if (!p) return 0;
    return Math.min(p.pos + (p.running ? Math.max(0, this.clock() - p.at) : 0), this.film.duration) / 1000;
  }

  set(play) {
    const jump = !this.play || play.epoch !== this.play.epoch;
    this.play = play;
    if (jump) { this.ready = false; this.go(this.target()); }
    this.step();
    return jump;
  }

  go(t) {
    t = Math.min(t, this.film.duration / 1000 - 0.05);
    this.jumped = performance.now();
    this.video.currentTime = t;
    // Without a restart hls.js goes on waiting for the piece it wanted before, which may never come now.
    if (!this.known) return;
    this.hls.stopLoad();
    this.hls.startLoad(t);
  }

  // Seconds of film ready to play from here on.
  ahead() {
    const v = this.video, b = v.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime + 0.15 && b.end(i) > v.currentTime) return b.end(i) - v.currentTime;
    return 0;
  }

  // Gets back in step without a sound. Changing speed while keeping the pitch makes clicks, so the pitch is let
  // go along, too little to hear, and once in step it stays at rest until it is clearly out again.
  pace(off) {
    const v = this.video, far = Math.abs(off);
    if (far < 0.02 || off * this.lean < 0) this.lean = 0;
    else if (far > 0.1) this.lean = Math.sign(off) * (far > 0.3 ? 0.03 : 0.015);
    v.preservesPitch = false;
    if (v.playbackRate !== 1 + this.lean) v.playbackRate = 1 + this.lean;
  }

  step() {
    const v = this.video, p = this.play;
    if (!p || !this.usable) return;
    const left = this.film.duration / 1000 - v.currentTime, ahead = this.ahead(), t = this.target(), off = t - v.currentTime;
    if (this.ready) this.ready = ahead > DRY || left < 0.5;
    else this.ready = ahead >= Math.min(p.running ? REFILL : FILL, left - 0.3);
    if (!p.running) {
      if (!v.paused) v.pause();
      v.playbackRate = 1;
      this.lean = 0;
      if (Math.abs(off) > 0.1 && performance.now() - this.jumped > 700 && left > 0.2) this.go(t);
      return;
    }
    if (!this.ready) {
      // Fills up a little ahead of the others and lets them come to it.
      if (off > 1 || off < -14) this.go(t + 3);
      if (!v.paused) v.pause();
      return;
    }
    if (off < -0.3 && off > -14) { if (!v.paused) v.pause(); return; }
    if (Math.abs(off) > 1 && performance.now() - this.jumped > 1500) this.go(t);
    this.pace(off);
    if (v.paused && left > 0.2 && !this.blocked) v.play().catch(e => { if (e.name === "NotAllowedError") { this.blocked = true; this.onblocked(); } });
  }
}

// hls.js asks for files; it gets the playlist made up here, and pieces once they are whole.
function loader(film, pieces) {
  return class {
    constructor() { this.stats = { aborted: false, loaded: 0, retry: 0, total: 0, chunkCount: 0, bwEstimate: 0, loading: { start: 0, first: 0, end: 0 }, parsing: { start: 0, end: 0 }, buffering: { start: 0, first: 0, end: 0 } }; }
    destroy() { this.over = true; }
    abort() { this.over = this.stats.aborted = true; }
    async load(context, _, on) {
      this.context = context;
      const s = this.stats;
      s.loading.start = performance.now();
      const n = /\/(\d+)\.ts$/.exec(context.url);
      const data = n ? (await pieces.at(+n[1]).done).slice().buffer : (await null, playlist(film));
      if (this.over) return;
      s.loading.first = s.loading.end = performance.now();
      s.loaded = s.total = data.byteLength ?? data.length;
      on.onSuccess({ url: context.url, data }, s, context, null);
    }
  };
}

function playlist(film) {
  let out = `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${film.piece / 1000}\n#EXT-X-PLAYLIST-TYPE:VOD\n`;
  for (let n = 0; n < film.pieces; n++) out += `#EXTINF:${Math.min(film.piece, film.duration - n * film.piece) / 1000},\n${n}.ts\n`;
  return out + "#EXT-X-ENDLIST\n";
}
