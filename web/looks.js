// How subtitles look and where they stand, for this viewer alone, and the panel to change that.
import { LINES } from "./subs.js";

const $ = id => document.getElementById(id);
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const OWN = {
  kinode: ["kinode", "Kinky, sans-serif", [500, 900]],
  sans: ["Plain", "system-ui, sans-serif", [400, 700]],
  serif: ["Serif", "Georgia, 'Times New Roman', serif", [400, 700]],
  mono: ["Typewriter", "ui-monospace, monospace", [400, 700]],
};
const USUAL = { font: "kinode", weight: 500, size: 1, color: "#ffffff", edge: "none", edgeColor: "#000000", edgeWidth: 0.5, box: "#000000", boxOpacity: 0.66, x: 50, y: 100 };
const WEIGHTS = { 100: "Thin", 200: "Extra light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold", 900: "Black" };
const COLORS = ["#ffffff", "#ffe14d", "#efe6d5", "#7fe3ff", "#9dff8a", "#ff9ecb"];

// The font families named in a Google Fonts link, in the code Google gives for a web page, or by name alone.
export function families(text) {
  const out = [], take = (name, spec = "") => {
    name = name.trim();
    if (/^[A-Za-z0-9][A-Za-z0-9 -]{0,60}$/.test(name) && !out.some(f => f.name === name)) out.push({ name, spec: /^[A-Za-z,]+@[\d.,;-]+$/.test(spec) ? spec : "" });
  };
  text = text.trim().replaceAll("&amp;", "&");
  const links = text.match(/(?:https?:\/\/)?fonts\.google(?:apis)?\.com\/[^\s"'<>)]*/g);
  if (!links) take(text);
  for (const link of links ?? []) {
    let url;
    try { url = new URL(link.replace(/^(https?:\/\/)?/, "https://")); } catch { continue; }
    const page = /\/specimen\/([^/]+)/.exec(url.pathname);
    if (page) try { take(decodeURIComponent(page[1].replaceAll("+", " "))); } catch {}
    for (const key of ["family", "selection.family"]) for (const all of url.searchParams.getAll(key)) for (const one of all.split("|")) take(...one.split(":"));
  }
  return out.slice(0, 8);
}

const sheet = href => new Promise(done => {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = href;
  l.onload = () => done(true); l.onerror = () => { l.remove(); done(false); };
  document.head.append(l);
});
const loaded = new Map();
// Google answers with an error if a font lacks one of the weights asked for, so this asks for less and less.
function load(f) {
  if (!loaded.has(f.name)) loaded.set(f.name, (async () => {
    for (const spec of new Set([f.spec, "ital,wght@0,400;0,700;1,400;1,700", "wght@400;700", "", "wght@700", "wght@300"].filter((s, i) => i || s)))
      if (await sheet(`https://fonts.googleapis.com/css2?family=${f.name.replaceAll(" ", "+")}${spec && ":" + spec}&display=swap`)) { f.spec = spec; return true; }
    loaded.delete(f.name);
    return false;
  })());
  return loaded.get(f.name);
}
function weights(name) {
  const all = new Set();
  for (const f of document.fonts) if (f.family.replace(/^["']|["']$/g, "") === name) {
    const [from, to = from] = f.weight.split(" ").map(w => ({ normal: 400, bold: 700 })[w] ?? +w);
    for (const w in WEIGHTS) if (+w >= from && +w <= to) all.add(+w);
  }
  return [...all].sort((a, b) => a - b);
}

// An outline out of many small shadows, as a stroke round letters has spikes at sharp corners.
const ring = (wide, color) => [wide, wide / 2].flatMap(r => Array.from({ length: 20 }, (_, i) => `${(r * Math.cos(i * Math.PI / 10)).toFixed(4)}em ${(r * Math.sin(i * Math.PI / 10)).toFixed(4)}em 0 ${color}`)).join(", ");

// A look as it should be, whatever came in: from the host, or kept here by an older version.
function tidy(raw) {
  const out = { ...USUAL }, within = { size: [0.5, 2.5], edgeWidth: [0, 1], boxOpacity: [0, 1], x: [0, 100], y: [0, 100], weight: [100, 900] };
  for (const k in within) if (Number.isFinite(raw?.[k])) out[k] = Math.min(within[k][1], Math.max(within[k][0], raw[k]));
  for (const k of ["color", "edgeColor", "box"]) if (/^#[0-9a-f]{6}$/i.test(raw?.[k])) out[k] = raw[k];
  if (["none", "outline", "shadow"].includes(raw?.edge)) out.edge = raw.edge;
  if (typeof raw?.font === "string" && (OWN[raw.font] || families(raw.font)[0]?.name === raw.font)) out.font = raw.font;
  return out;
}
const font = f => { const [g] = families(typeof f?.name === "string" ? f.name : ""); if (!g) return null; if (/^[A-Za-z,]+@[\d.,;-]+$/.test(f.spec)) g.spec = f.spec; return g; };

export class Looks {
  constructor(subs, store, say) {
    // `own` is this viewer's look, `room` the host's suggestion if there is one, and `follow` whether to wear that.
    Object.assign(this, { subs, store, say, own: { ...USUAL }, google: [], open: false, host: false, room: null, follow: false, share: false, answered: false });
    try { const s = JSON.parse(store.get("looks")); this.own = tidy(s?.now); this.google = (s?.google ?? []).map(font).filter(Boolean); this.follow = !!s?.follow; this.share = !!s?.share; } catch {}
    this.wire();
    this.wear();
    const f = this.mine();
    if (f) load(f).then(() => this.wear());
  }

  get now() { return this.follow && this.room ? this.room.look : this.own; }
  mine() { return this.google.find(f => f.name === this.now.font) ?? (this.follow && this.room?.font?.name === this.now.font ? this.room.font : undefined); }
  keep() { this.store.set("looks", JSON.stringify({ now: this.own, google: this.google, follow: this.follow, share: this.share })); }

  // The seat is taken: what the host suggested so far, or from the host, what this page suggests.
  enter(host, text) {
    this.host = host;
    if (host) { if (this.share) this.offer(); else if (text) this.say({ t: "dress", look: "" }); } else this.suggested(text);
    this.wear();
  }

  // The host's look goes out, at most five times a second while something is being dragged.
  offer() {
    if (!this.host || this.sending) return;
    this.sending = setTimeout(() => { this.sending = 0; const f = this.mine(); this.say({ t: "dress", look: this.share ? JSON.stringify({ look: this.own, font: f && { name: f.name, spec: f.spec } }) : "" }); }, 200);
  }

  // The host's look came in, or was taken back.
  suggested(text) {
    let r = null;
    try { if (text) { const m = JSON.parse(text); r = { look: tidy(m.look), font: font(m.font) }; } } catch {}
    if (this.host) return;
    this.room = r;
    this.wear();
    if (this.follow && r) this.fetch();
    this.ask();
  }

  // Asks once whether to take the host's look, when there are subtitles to wear it.
  ask() {
    const r = this.room, same = r && JSON.stringify(r.look) === JSON.stringify(this.own);
    const on = !!r && !this.host && !this.follow && !this.answered && !same && !this.open && this.subs.on > 0;
    $("offer").hidden = !on;
    if (on) $("offer").firstChild.textContent = `The host suggests a look for subtitles${r.font && !OWN[r.look.font] ? `, with the font ${r.font.name} from Google` : ""}.`;
  }

  choose(follow) {
    this.answered = true;
    this.follow = follow;
    this.keep();
    this.wear();
    if (follow) this.fetch();
    this.ask();
  }

  async fetch() { const f = this.mine(); if (f && await load(f)) this.wear(); }

  weights() { return OWN[this.now.font]?.[2] ?? weights(this.now.font); }

  set(change) {
    // Changing the host's look makes it one's own from there on.
    if (this.follow && this.room) {
      const f = this.mine();
      if (f && !this.google.includes(f)) this.google.push(f);
      this.own = { ...this.room.look };
      this.follow = false;
      this.answered = true;
    }
    Object.assign(this.own, change);
    this.wear();
    this.keep();
    if (this.share) this.offer();
  }

  // Puts the looks on the lines, and shows them in the panel.
  wear() {
    const n = this.now, s = $("lines").style, all = this.weights();
    const weight = all.length ? all.reduce((a, b) => (Math.abs(b - n.weight) < Math.abs(a - n.weight) ? b : a)) : n.weight;
    const vars = {
      "--font": OWN[n.font]?.[1] ?? `"${n.font}", sans-serif`, "--weight": weight, "--size": n.size, "--color": n.color,
      "--box": n.box + Math.round(n.boxOpacity * 255).toString(16).padStart(2, "0"),
      "--shadow": n.edge === "outline" ? ring(0.02 + 0.09 * n.edgeWidth, n.edgeColor) : n.edge === "shadow" ? `0 ${0.03 + 0.07 * n.edgeWidth}em ${0.05 + 0.2 * n.edgeWidth}em ${n.edgeColor}, 0 0 ${0.02 + 0.08 * n.edgeWidth}em ${n.edgeColor}` : "none",
      "--x": n.x, "--y": n.y,
    };
    for (const k in vars) s.setProperty(k, vars[k]);
    if (!this.open) return;
    $("look-share").hidden = !this.host;
    $("look-offer").checked = this.share;
    $("look-whose").hidden = this.host || !this.room;
    for (const b of $("look-whose").children) b.setAttribute("aria-pressed", (b.value === "room") === !!(this.follow && this.room));
    put($("look-for"), this.host && this.share ? "For you, and for friends who take it." : "Only for you.");
    const options = (id, list, on) => $(id).replaceChildren(...list.map(([value, text]) => new Option(text, value, false, value === on)));
    options("look-font", [...Object.entries(OWN).map(([k, o]) => [k, o[0]]), ...this.google.map(f => [f.name, f.name]), ...(OWN[n.font] || this.google.some(f => f.name === n.font) ? [] : [[n.font, n.font]])], n.font);
    options("look-weight", all.map(w => [w, WEIGHTS[w]]), weight);
    $("look-weight-row").hidden = all.length < 2;
    $("font-gone").hidden = !this.google.some(f => f.name === n.font);
    for (const [id, key] of this.fields) $(id).value = n[key];
    for (const b of $("look-colors").children) b.setAttribute("aria-pressed", b.value === n.color);
    for (const b of $("look-edge").children) b.setAttribute("aria-pressed", b.value === n.edge);
    $("look-edge-more").hidden = n.edge === "none";
  }

  // Takes a font by link or name, and puts it on.
  async add(text) {
    const found = families(text), hint = $("font-hint");
    if (!found.length) { hint.textContent = "That is no Google Fonts link. Open a font on fonts.google.com and copy the address of its page."; return false; }
    hint.textContent = "Fetching…";
    const got = (await Promise.all(found.map(async f => (await load(f)) && f))).filter(Boolean);
    if (!got.length) { hint.textContent = `Google Fonts gave no “${found[0].name}”. Check the spelling, and that you are online.`; return false; }
    for (const f of got) if (!this.google.some(g => g.name === f.name)) this.google.push(f);
    $("font-link").value = "";
    hint.textContent = `${got.map(f => f.name).join(", ")} added.`;
    this.set({ font: got[0].name });
    return true;
  }

  show(on) {
    if (on) this.onopen?.();
    this.open = on;
    $("looks").hidden = !on;
    document.body.classList.toggle("styling", on);
    $("font-hint").textContent = "";
    this.subs.sample = on;
    this.subs.render();
    this.wear();
    this.ask();
    if (on) $("looks").scrollTop = 0, $("look-font").focus();
  }

  wire() {
    $("look-offer").onchange = e => { this.share = e.target.checked; this.keep(); this.wear(); this.offer(); };
    for (const b of $("look-whose").children) b.onclick = () => this.choose(b.value === "room");
    $("offer").children[1].onclick = () => this.choose(true);
    $("offer").children[2].onclick = () => this.choose(false);
    this.fields = [["look-size", "size"], ["look-color", "color"], ["look-edge-color", "edgeColor"], ["look-edge-width", "edgeWidth"], ["look-box", "box"], ["look-box-opacity", "boxOpacity"], ["look-x", "x"], ["look-y", "y"]];
    for (const [id, key] of this.fields) $(id).oninput = e => this.set({ [key]: e.target.type === "color" ? e.target.value : +e.target.value });
    $("look-colors").replaceChildren(...COLORS.map((c, i) => { const b = document.createElement("button"); b.type = "button"; b.value = c; b.style.background = c; b.setAttribute("aria-label", ["White", "Yellow", "Cream", "Blue", "Green", "Pink"][i]); b.onclick = () => this.set({ color: c }); return b; }));
    for (const b of $("look-edge").children) b.onclick = () => this.set({ edge: b.value });
    $("look-weight").onchange = e => this.set({ weight: +e.target.value });
    $("look-font").onchange = async e => {
      const font = e.target.value;
      this.set({ font });
      $("font-hint").textContent = "";
      if (this.mine() && !(await load(this.mine())) && this.now.font === font) $("font-hint").textContent = `Google Fonts did not answer for “${font}”.`;
      this.wear();
    };
    $("font-gone").onclick = () => { this.google = this.google.filter(f => f.name !== this.now.font); this.set({ font: USUAL.font }); };
    $("font-add").onsubmit = e => { e.preventDefault(); this.add($("font-link").value); };
    $("font-link").onpaste = () => setTimeout(() => { if ($("font-link").value.includes("fonts.google")) this.add($("font-link").value); });
    $("looks-usual").onclick = () => this.set({ ...USUAL });
    $("looks-close").onclick = () => this.show(false);
    $("looks").onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") this.show(false); };

    // A link let go anywhere over the film.
    const hall = $("hall"), linked = e => ["text/uri-list", "text/plain"].some(t => e.dataTransfer?.types.includes(t));
    hall.addEventListener("dragover", e => { if (linked(e)) e.preventDefault(); });
    hall.addEventListener("drop", e => {
      const text = linked(e) && (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain"));
      if (!text) return;
      const font = text.includes("fonts.google");
      if (!font && e.target.closest("input")) return;
      e.preventDefault();
      if (font && $("library").hidden) { if (!this.open) this.show(true); this.add(text); }
    });

    // The lines can be taken and put elsewhere while the panel is open.
    const lines = $("lines"), box = $(LINES);
    let held = null;
    box.onpointerdown = e => {
      if (!this.open || e.button) return;
      const b = box.getBoundingClientRect();
      held = { dx: e.clientX - b.left, dy: e.clientY - b.top };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    box.onpointermove = e => {
      if (!held) return;
      const a = lines.getBoundingClientRect(), b = box.getBoundingClientRect(), part = (at, room, was) => room < 1 ? was : Math.round(1000 * Math.max(0, Math.min(1, at / room))) / 10;
      let x = part(e.clientX - held.dx + b.width / 2 - a.left, a.width, this.now.x);
      if (Math.abs(x - 50) < 2) x = 50;
      this.set({ x, y: part(e.clientY - held.dy - a.top, a.height - b.height, this.now.y) });
    };
    box.onpointerup = box.onpointercancel = () => { held = null; };
  }
}
