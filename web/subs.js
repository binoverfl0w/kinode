// Subtitles: what came of each track, and showing the chosen one a little earlier or later if need be.
// The browser only keeps the time; the lines are drawn here, as its own cannot be moved or outlined freely.
export const LINES = "said";

export class Subs {
  constructor(video) {
    Object.assign(this, { video, mode: "hidden", sample: false });
    this.track = video.addTextTrack("subtitles", "kinode");
    this.track.oncuechange = () => this.render();
    // An iPhone's full screen shows nothing but the video and the browser's own lines.
    video.addEventListener("webkitbeginfullscreen", () => { this.track.mode = this.mode = "showing"; });
    video.addEventListener("webkitendfullscreen", () => { this.track.mode = this.mode = "hidden"; });
    for (const e of ["resize", "loadedmetadata"]) video.addEventListener(e, () => this.fit());
    addEventListener("resize", () => this.fit());
    this.fit();
    this.reset();
  }

  // Lines may stand on the black bars, but not far away from the picture, as on a phone held upright.
  fit() {
    const v = this.video, high = v.clientHeight || innerHeight, wide = v.clientWidth || innerWidth;
    const bar = v.videoWidth ? Math.max(0, high - wide * v.videoHeight / v.videoWidth) / 2 : 0;
    document.getElementById("lines").style.setProperty("--crop", Math.max(0, bar - 0.16 * high) + "px");
    // Beside the panel for their looks, film and lines are shown whole, only smaller.
    document.getElementById("hall").style.setProperty("--shrink", Math.max(0.3, 1 - 320 / wide));
  }

  render() {
    const now = [...this.track.activeCues ?? []], box = document.getElementById(LINES);
    const parts = now.map(c => { const p = document.createElement("p"); p.dir = "auto"; p.append(c.getCueAsHTML()); return p; });
    if (!parts.length && this.sample) { const p = document.createElement("p"); p.textContent = "This is how subtitles look.\nDrag them where you like."; parts.push(p); }
    box.replaceChildren(...parts);
  }

  reset() { this.got = new Map(); this.on = 0; this.shift = 0; this.draw(); }

  choose(n) { this.on = n; this.draw(); }

  move(seconds) { this.shift = Math.round((this.shift + seconds) * 10) / 10; this.draw(); }

  // Takes in WebVTT. The same words may come twice, after a jump.
  add(n, text) {
    if (!this.got.has(n)) this.got.set(n, new Map());
    const all = this.got.get(n);
    for (const block of text.replace(/\r/g, "").split(/\n\n+/)) {
      const lines = block.split("\n"), at = lines.findIndex(l => l.includes("-->"));
      if (at < 0) continue;
      const [from, to] = lines[at].split("-->").map(t => t.trim().split(/\s/)[0].split(":").reduce((a, b) => a * 60 + +b, 0));
      const words = lines.slice(at + 1).join("\n").trim(), key = Math.round(from * 10) + words;
      if (!(to > from) || !words || all.has(key)) continue;
      all.set(key, [from, to, words]);
      if (n === this.on) this.show(from, to, words);
    }
  }

  show(from, to, words) { if (to + this.shift > 0) this.track.addCue(new VTTCue(Math.max(0, from + this.shift), to + this.shift, words)); }

  draw() {
    // Only a track that is not disabled has a list of cues.
    this.track.mode = this.mode;
    while (this.track.cues?.length) this.track.removeCue(this.track.cues[0]);
    for (const c of this.got.get(this.on)?.values() ?? []) this.show(...c);
    this.render();
  }
}

const names = (() => { try { return new Intl.DisplayNames(["en"], { type: "language" }); } catch { return null; } })();
const odd = { pob: "Portuguese (Brazil)", scc: "Serbian", zht: "Chinese (traditional)", ze: "Chinese and English" };

// "eng" and "en" are one language. What is no language stays as it is.
export const language = code => { if (!code) return ""; if (odd[code]) return odd[code]; try { return names?.of(code) ?? code; } catch { return code; } };
export const label = (t, i) => [language(t.lang), t.note].filter(Boolean).join(" · ") || `Track ${i + 1}`;
