// The host's shelves: films from Stremio addons and from this computer. Only the host's page loads this.
import { language } from "./subs.js";

const el = (name, attrs = {}, ...kids) => {
  const e = document.createElement(name);
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith("on")) e[k] = v; else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
};
const picture = (src, cls) => { const i = el("img", { alt: "", loading: "lazy", class: cls, src }); i.onerror = () => i.remove(); return i; };

const order = new Intl.Collator("en", { numeric: true }).compare;

// Paths are written as the host's computer does: from `/`, or from `C:\` or `\\server\`. In no folder at all are the drives.
const slash = dir => dir.startsWith("/") ? "/" : "\\";
const inside = (dir, name) => { const s = slash(dir); return dir ? (dir.endsWith(s) ? dir : dir + s) + name : name + s; };
// Whether two files are of one series: up to where they first differ they are the same, and there both have a number, but no year.
export function kin(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (i > 0 && /\d/.test(a[i - 1])) i--;
  const [x, y] = [a, b].map(s => /^\d+/.exec(s.slice(i))?.[0]), year = n => /^(19|20)\d\d$/.test(n);
  return a !== b && !!x && !!y && !(year(x) && year(y));
}

// A row with a button at each end that has more to show. The keyboard needs none: the row follows the focus.
function reel(line) {
  const turn = way => () => {
    const step = line.children[1] ? line.children[1].offsetLeft - line.children[0].offsetLeft : line.clientWidth;
    line.scrollBy({ left: way * step * Math.max(1, Math.floor(line.clientWidth / step)), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const arrow = (cls, label, d, way) => { const b = el("button", { class: "turn " + cls, type: "button", tabindex: -1, "aria-label": label, hidden: true, onclick: turn(way) }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return b; };
  const back = arrow("back-turn", "Back along this row", "M15.5 3 18 5.5 11.5 12l6.5 6.5-2.5 2.5-9-9z", -1), on = arrow("on-turn", "More of this row", "M8.5 3 6 5.5l6.5 6.5L6 18.5 8.5 21l9-9z", 1);
  const look = () => { back.hidden = line.scrollLeft < 8; on.hidden = line.scrollLeft + line.clientWidth > line.scrollWidth - 8; };
  line.addEventListener("scroll", look, { passive: true });
  new ResizeObserver(look).observe(line);
  new MutationObserver(look).observe(line, { childList: true });
  return el("div", { class: "reel" }, line, back, on);
}

export class Library {
  constructor(root, say) {
    Object.assign(this, { root, say, settings: null, addons: [], back: [], waiting: null });
    // What comes after the film: first what the host put in line, then what follows by itself, such as the next episodes. Each has a
    // `name`, and `go` to put it on, which says whether that worked.
    this.lined = [];
    this.following = [];
    this.shelf = root.querySelector("#shelf");
    this.search = root.querySelector("#search");
    root.querySelector("#find").onsubmit = e => { e.preventDefault(); const q = this.search.value.trim(); this.go(q ? () => this.results(q) : () => this.home(), true); };
    root.querySelector("#mark").onclick = () => { this.search.value = ""; this.go(() => this.home(), true); };
    root.querySelector("#files").onclick = () => this.go(() => this.say({ t: "look", dir: this.dir ?? "" }), true);
    this.lineUp = root.querySelector("#line-up");
    this.lineUp.onclick = () => this.go(() => this.upNext(), true);
    root.querySelector("#settings").onclick = () => this.go(() => this.setup(), true);
  }

  open() { this.root.hidden = false; if (!this.now) this.go(() => this.home(), true); }
  close() { this.root.hidden = true; }

  // Shows a view. `fresh` starts over; otherwise the way back is kept.
  go(view, fresh = false) {
    if (fresh) this.back = []; else if (this.now) this.back.push([this.now, this.root.scrollTop]);
    this.now = view;
    this.root.scrollTop = 0;
    view();
  }

  return() { const last = this.back.pop(); if (!last) return; this.now = last[0]; Promise.resolve(last[0]()).then(() => (this.root.scrollTop = last[1])); }

  draw(...kids) { this.shelf.replaceChildren(...[this.back.length ? el("button", { class: "quiet", onclick: () => this.return() }, "← Back") : null, ...kids].flat().filter(Boolean)); }

  // Addons

  async set(settings) {
    const first = !this.settings, changed = JSON.stringify(this.settings?.addons) !== JSON.stringify(settings.addons);
    this.settings = settings;
    if (!changed) return;
    const known = new Map(this.addons.map(a => [a.url, a]));
    this.addons = settings.addons.map(url => known.get(url) ?? { url, base: url.replace(/\/manifest\.json(\?.*)?$/, ""), manifest: null });
    this.ready = Promise.all(this.addons.filter(a => !a.manifest).map(async a => { try { a.manifest = await get(a.url); } catch (e) { a.why = String(e.message ?? e); } }));
    await this.ready;
    if (first && this.now && !this.back.length && !this.search.value) this.now();
  }

  // The addons that answer `resource` for this kind of film.
  able(resource, type, id) {
    return this.addons.filter(({ manifest: m }) => m?.resources?.some(r => {
      const own = typeof r === "string" ? { name: r } : r, types = own.types ?? m.types, starts = own.idPrefixes ?? m.idPrefixes;
      return own.name === resource && (!types || types.includes(type)) && (!id || !starts?.length || starts.some(p => id.startsWith(p)));
    }));
  }

  ask(addon, resource, type, id, extra) {
    const more = extra && Object.keys(extra).length ? "/" + Object.entries(extra).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&") : "";
    return get(`${addon.base}/${resource}/${encodeURIComponent(type)}/${encodeURIComponent(id)}${more}.json`);
  }

  catalogs(fits) { return this.addons.flatMap(a => (a.manifest?.catalogs ?? []).filter(fits).map(c => ({ a, c }))); }

  // Views

  async home() {
    const view = this.now;
    this.draw(el("p", { class: "hush" }, "Fetching the shelves…"));
    await this.ready;
    if (this.now !== view) return;
    const need = c => (c.extra ?? []).filter(e => e.isRequired).length + (c.extraRequired?.length ?? 0);
    const rows = this.catalogs(c => !need(c)).slice(0, 12);
    if (!rows.length) return this.draw(el("h2", {}, "No shelves yet"), el("p", {}, "Add a Stremio addon that has films, such as Cinemeta, under Settings. Films on this computer work without any."));
    this.draw(rows.map(({ a, c }) => this.row(`${c.name ?? c.id}`, kind(c.type), () => this.ask(a, "catalog", c.type, c.id))));
  }

  async results(q) {
    const view = this.now;
    await this.ready;
    if (this.now !== view) return;
    const rows = this.catalogs(c => (c.extra ?? []).some(e => e.name === "search") || c.extraSupported?.includes("search"));
    if (!rows.length) return this.draw(el("h2", {}, "Nothing here can be searched"), el("p", {}, "Add a Stremio addon with search, such as Cinemeta, under Settings."));
    const found = rows.map(({ a, c }) => this.row(kind(c.type), a.manifest.name, () => this.ask(a, "catalog", c.type, c.id, { search: q }), true));
    const none = el("p", { hidden: true }, `Nothing found for “${q}”.`);
    this.draw(none, found);
    await Promise.all(found.map(f => f.done));
    none.hidden = found.some(f => !f.hidden);
  }

  row(name, note, fetch, wide = false) {
    const line = el("div", { class: wide ? "wall" : "line" }, Array.from({ length: 8 }, () => el("span", { class: "poster-box" })));
    const r = el("section", {}, el("h2", {}, name, " ", el("small", {}, note)), wide ? line : reel(line));
    r.done = fetch().then(d => { const all = (d.metas ?? []).slice(0, wide ? 40 : 50); if (!all.length) r.hidden = true; line.replaceChildren(...all.map(m => this.poster(m))); }, e => line.replaceChildren(el("p", { class: "hush" }, why(e))));
    return r;
  }

  poster(m) {
    return el("button", { class: "film", title: m.name, onclick: () => this.go(() => this.title(m)) },
      el("span", { class: "poster-box" }, m.poster ? picture(m.poster) : null, el("b", {}, m.name)), el("span", { class: "name" }, m.name), m.releaseInfo ? el("span", { class: "hush" }, String(m.releaseInfo)) : null);
  }

  async title(m) {
    const view = this.now;
    this.draw(el("h2", {}, m.name));
    await this.ready;
    let full = m.full;
    for (const a of full ? [] : this.able("meta", m.type, m.id)) { try { full = (await this.ask(a, "meta", m.type, m.id)).meta; if (full) break; } catch {} }
    if (this.now !== view) return;
    m.full = full = { ...m, ...full };
    const back = full.background ?? full.poster, facts = [full.releaseInfo ?? full.year, full.runtime, full.imdbRating && `IMDb ${full.imdbRating}`, (full.genres ?? full.genre)?.slice(0, 3).join(", ")].filter(Boolean).join("  ·  ");
    const head = el("div", { class: "bill" }, back ? picture(back, "back") : null, el("div", {}, el("h1", {}, full.name), el("p", { class: "facts" }, facts), full.description ? el("p", {}, full.description) : null));
    const videos = (full.videos ?? []).filter(v => v.id);
    if (videos.length < 2 && m.type !== "series") {
      const list = el("div", { class: "streams" });
      this.draw(head, list);
      return this.streams(list, { m: full, video: null, id: full.behaviorHints?.defaultVideoId ?? videos[0]?.id ?? m.id });
    }
    const seasons = [...new Set(videos.map(v => v.season ?? 1))].sort((a, b) => (a || 1e9) - (b || 1e9)), eps = el("div", { class: "episodes" }), tabs = el("div", { class: "seasons" });
    const show = s => {
      m.season = s;
      for (const t of tabs.children) t.setAttribute("aria-pressed", t.value == s);
      eps.replaceChildren(...videos.filter(v => (v.season ?? 1) === s).sort((a, b) => (a.episode ?? a.number ?? 0) - (b.episode ?? b.number ?? 0)).map(v => el("button", { class: "episode", onclick: () => this.go(() => this.episode(full, v)) },
        el("span", { class: "still" }, v.thumbnail ? picture(v.thumbnail) : null), el("b", {}, `${v.episode ?? v.number ?? ""}  ${v.name ?? v.title ?? ""}`), v.released && new Date(v.released) > new Date() ? el("small", {}, "not out yet") : null)));
    };
    tabs.append(...seasons.map(s => el("button", { value: s, onclick: () => show(s) }, s ? `Season ${s}` : "Specials")));
    this.draw(head, tabs, eps);
    show(m.season ?? seasons[0]);
  }

  episode(full, v) {
    const list = el("div", { class: "streams" });
    this.draw(el("div", { class: "bill" }, v.thumbnail || full.background ? picture(v.thumbnail ?? full.background, "back") : null, el("div", {}, el("h1", {}, full.name), el("p", { class: "facts" }, episodeName(v)), v.overview ?? v.description ? el("p", {}, v.overview ?? v.description) : null)), list);
    return this.streams(list, { m: full, video: v, id: v.id });
  }

  // What can be played of this title, addon by addon as they answer.
  async streams(list, what) {
    const able = this.able("stream", what.m.type, what.id);
    if (!able.length) return list.replaceChildren(el("h2", {}, "Nowhere to get it from yet"), el("p", {}, "None of your addons has this film itself. Add one that does, set up with your debrid service: paste its link here."), this.adder(() => this.streams(list, what)));
    list.replaceChildren(...able.map(a => {
      const box = el("section", {}, el("h2", {}, a.manifest.name), el("p", { class: "hush" }, "Asking…"));
      this.ask(a, "stream", what.m.type, what.id).then(d => {
        const all = d.streams ?? [], good = all.filter(s => /^https?:/.test(s.url ?? "")), other = all.length - good.length;
        box.replaceChildren(el("h2", {}, a.manifest.name), ...good.slice(0, 80).map(s => el("div", { class: "choice" }, el("button", { class: "stream", onclick: () => this.play(a, s, what) }, el("b", {}, s.name ?? "Play"), el("span", {}, s.description ?? s.title ?? "")), this.later(nameOf(what), () => this.play(a, s, what, true)))),
          ...(good.length ? [] : [el("p", {}, all.length ? "" : "It has nothing for this one.")]), ...(other ? [el("p", { class: "hush" }, `${other} more ${other > 1 ? "are" : "is"} left out: torrents without a debrid service, or pages to open elsewhere.`)] : []));
      }, e => box.replaceChildren(el("h2", {}, a.manifest.name), el("p", { class: "hush" }, why(e))));
      return box;
    }));
  }

  // `queued`: it was next in line, so what was to come after it still is, unless it has something of its own to follow.
  play(addon, s, what, queued = false) {
    const name = nameOf(what), after = this.episodesAfter(addon, s.behaviorHints?.bingeGroup, what);
    if (after.length || !queued) this.following = after;
    this.announce();
    const headers = Object.entries(s.behaviorHints?.proxyHeaders?.request ?? {}).map(([k, v]) => `${k}: ${v}`);
    this.waiting = this.subtitles(s, what);
    this.say({ t: "open", src: s.url, title: name, poster: what.m.poster ?? "", back: what.m.background ?? "", headers });
    this.close();
    return true;
  }

  // Subtitles from addons, the few likeliest of each language.
  async subtitles(s, what) {
    const h = s.behaviorHints ?? {}, extra = {};
    if (h.videoHash) extra.videoHash = h.videoHash;
    if (h.videoSize) extra.videoSize = h.videoSize;
    if (h.filename) extra.filename = h.filename;
    const got = await Promise.allSettled(this.able("subtitles", what.m.type, what.id).map(a => this.ask(a, "subtitles", what.m.type, what.id, extra)));
    const all = [...(s.subtitles ?? []), ...got.flatMap(g => g.value?.subtitles ?? [])].filter(x => /^https?:/.test(x.url ?? ""));
    const words = t => new Set((t ?? "").toLowerCase().split(/[^a-z0-9]+/)), mine = words(h.filename ?? s.title ?? s.description), like = x => [...words(x.subtitleFileName ?? x.movieReleaseName)].filter(w => mine.has(w)).length;
    const by = new Map();
    for (const x of all) { const l = language(x.lang); if (!by.has(l)) by.set(l, []); by.get(l).push(x); }
    return [...by].sort((a, b) => a[0].localeCompare(b[0])).flatMap(([, xs]) => xs.sort((a, b) => like(b) - like(a)).slice(0, 3)).slice(0, 120)
      .map(x => ({ lang: x.lang ?? "", note: (x.subtitleFileName ?? x.movieReleaseName ?? "").replace(/\.(srt|ass|ssa|vtt|sub)$/i, "").slice(0, 60), url: x.url }));
  }

  // The film is on: now its subtitles may follow.
  async started() {
    const waiting = this.waiting;
    this.waiting = null;
    const links = await waiting;
    if (links?.length) this.say({ t: "links", links });
  }

  // The episodes after this one that are out. Where to get them is only asked when it is their turn, as links do not last.
  episodesAfter(addon, group, what) {
    if (!what.video) return [];
    const at = v => (v.season || 1e6) * 1e4 + (v.episode ?? v.number ?? 0);
    return what.m.videos.filter(v => at(v) > at(what.video) && !(new Date(v.released) > new Date())).sort((a, b) => at(a) - at(b)).map(video => ({ name: episodeName(video), go: async () => {
      const it = { m: what.m, video, id: video.id };
      let s;
      try { const all = (await this.ask(addon, "stream", it.m.type, it.id)).streams.filter(s => /^https?:/.test(s.url ?? "")); s = group ? all.find(s => s.behaviorHints?.bingeGroup === group) : all[0]; } catch {}
      // The same kind of file again, or the host picks.
      if (s) return this.play(addon, s, it, true);
      this.go(() => this.episode(it.m, video), true);
      this.open();
      return false;
    } }));
  }

  // A film from this computer is on, and this is what lies beside it: the rest of its series follows.
  folder({ dir, film, films }) {
    const after = films.filter(f => kin(f, film) && order(f, film) > 0).sort(order);
    if (after.length) this.following = after.map(f => ({ name: bare(f), go: async () => this.file(inside(dir, f), true) }));
    this.announce();
    return true;
  }

  get queue() { return [...this.lined, ...this.following]; }

  // Tells everybody what is next, by name alone.
  announce() {
    const names = this.queue.slice(0, 50).map(q => q.name);
    this.say({ t: "queue", names });
    this.lineUp.hidden = !names.length;
    this.lineUp.textContent = this.lined.length ? `Next (${this.lined.length})` : "Next";
  }

  // Puts on what is next, or `q` out of turn. What was to follow before that is then passed over.
  async next(q = this.queue[0]) {
    if (!q) return false;
    if (this.lined.includes(q)) this.lined = this.lined.filter(o => o !== q); else this.following = this.following.slice(this.following.indexOf(q) + 1);
    this.announce();
    return q.go();
  }

  later(name, go) {
    const b = el("button", { class: "quiet", type: "button", onclick: () => { this.lined.push({ name: bare(name), go }); this.announce(); b.textContent = "In line"; b.disabled = true; } }, "Later");
    b.setAttribute("aria-label", `Later: ${name}`);
    return b;
  }

  upNext() {
    const row = (q, ...more) => el("div", { class: "choice" }, el("button", { class: "file", onclick: () => this.next(q) }, q.name), ...more);
    this.draw(el("h2", {}, "In line"), this.lined.length ? el("div", { class: "list" }, this.lined.map(q => row(q, el("button", { class: "quiet", "aria-label": `Take out: ${q.name}`, onclick: () => { this.lined = this.lined.filter(o => o !== q); this.announce(); this.upNext(); } }, "Take out")))) : el("p", { class: "hush" }, "Nothing. “Later” beside a film puts it here."),
      this.following.length ? [el("h2", {}, this.lined.length ? "After that" : "What follows"), el("div", { class: "list" }, this.following.slice(0, 30).map(q => row(q)))] : null);
  }

  files({ dir, up, dirs, films }) {
    this.dir = dir;
    const at = n => inside(dir, n), look = d => this.say({ t: "look", dir: d });
    const link = el("input", { placeholder: "https://…", "aria-label": "Link to a film", type: "url" });
    this.draw(el("h2", {}, "On this computer ", el("small", {}, dir)),
      el("div", { class: "list" }, up && up !== dir ? el("button", { class: "quiet", onclick: () => look(up) }, "↑ One up") : null, dirs.map(d => el("button", { class: "folder", onclick: () => look(at(d)) }, d + slash(dir))),
        films.sort(order).map(f => el("div", { class: "choice" }, el("button", { class: "file", onclick: () => this.file(at(f)) }, f), this.later(f, () => this.file(at(f), true))))),
      films.length || !dir ? null : el("p", { class: "hush" }, "No films in this folder."),
      el("h2", {}, "Or a direct link"), el("form", { class: "row", onsubmit: e => { e.preventDefault(); if (link.value.trim()) this.file(link.value.trim()); } }, link, el("button", {}, "Show it")));
  }

  file(src, queued = false) {
    if (!queued) this.following = [];
    this.announce();
    this.waiting = null;
    this.say({ t: "open", src });
    this.close();
    return true;
  }

  adder(then) {
    const link = el("input", { placeholder: "https://…/manifest.json", "aria-label": "Addon link", spellcheck: "false" }), said = el("p", { role: "status", class: "hush" });
    return el("form", { class: "add", onsubmit: async e => {
      e.preventDefault();
      let url = link.value.trim().replace(/^stremio:\/\//, "https://").replace(/\/configure\/?$/, "/manifest.json");
      if (!/^https?:\/\//.test(url)) return (said.textContent = "An addon's link starts with https:// or stremio://");
      if (!/\/manifest\.json(\?.*)?$/.test(url)) url = url.replace(/\/?$/, "/manifest.json");
      if (this.settings.addons.includes(url)) return (said.textContent = "You have this one already.");
      said.textContent = "Looking at it…";
      try {
        const m = await get(url);
        if (!m.id || !m.resources) throw new Error("this is no Stremio addon");
        if (m.behaviorHints?.configurationRequired) { said.replaceChildren(`${m.name} has to be set up first. `, el("a", { href: url.replace(/\/manifest\.json.*$/, "/configure"), target: "_blank", rel: "noreferrer" }, "Set it up"), " and paste the link you get there."); return; }
        await this.set({ ...this.settings, addons: [...this.settings.addons, url] });
        this.say({ t: "settings", settings: this.settings });
        then();
      } catch (e) { said.textContent = `That did not work: ${why(e)}`; }
    } }, el("div", { class: "row" }, link, el("button", {}, "Add")), said);
  }

  async setup() {
    const view = this.now;
    await this.ready;
    if (this.now !== view) return;
    const s = this.settings, field = (name, label, hint, value, attrs = {}) => { const i = el(attrs.rows ? "textarea" : "input", { id: "set-" + name, value: attrs.rows ? null : value, ...attrs }, attrs.rows ? value : ""); return [el("label", { for: "set-" + name }, label), i, el("p", { class: "hush" }, hint)]; };
    const save = more => { this.settings = { ...this.settings, ...more }; this.say({ t: "settings", settings: this.settings }); };
    const said = el("span", { role: "status" });
    this.draw(el("h2", {}, "Stremio addons"),
      el("div", { class: "addons" }, this.addons.map(a => el("div", {}, a.manifest?.logo ? picture(a.manifest.logo) : null, el("b", {}, a.manifest?.name ?? new URL(a.url).host), el("span", { class: "hush" }, a.manifest ? a.manifest.description ?? "" : `does not answer: ${a.why}`),
        el("button", { class: "quiet", onclick: async () => { const addons = this.settings.addons.filter(u => u !== a.url); await this.set({ ...this.settings, addons }); save({}); this.setup(); } }, "Remove")))),
      this.adder(() => this.setup()),
      el("p", { class: "hush" }, "An addon's link can hold the key to your debrid service. It stays on this computer; your friends never get to see it."),
      el("h2", {}, "Your connection"),
      el("form", { class: "fields", onsubmit: e => { e.preventDefault(); const v = n => e.target.querySelector("#set-" + n).value.trim(); save({ upload: Math.round(v("upload") * 1000), helpers: v("helpers").split("\n").map(h => h.trim()).filter(Boolean), address: v("address") }); said.textContent = " Saved"; } },
        field("upload", "Upload for the film, in Mbit/s", "About 80 % of what a speed test says is wise.", s.upload / 1000, { type: "number", min: 0.5, max: 1000, step: "any", required: true }),
        field("helpers", "Servers that help browsers find each other", "One a line. STUN tells them their own address: stun:host:port. TURN carries the film where networks allow no direct lines: turn:host:port,user,password. Holds for who comes in after this.", s.helpers.join("\n"), { rows: 3, spellcheck: "false" }),
        field("address", "Address friends reach you at", "Leave empty for your own public address. With a tunnel, the beginning of its link: https://name:10000", s.address),
        el("div", {}, el("button", {}, "Save"), said)));
  }
}

const kind = t => ({ movie: "Films", series: "Series", tv: "TV", channel: "Channels", anime: "Anime" })[t] ?? t;
const episodeName = v => `${v.season ? `S${v.season} ` : ""}E${v.episode ?? v.number ?? "?"}${v.name ?? v.title ? ` · ${v.name ?? v.title}` : ""}`;
const nameOf = what => what.video ? `${what.m.name} · ${episodeName(what.video)}` : what.m.name;
const bare = file => file.replace(/\.(mkv|mp4|m4v|avi|mov|webm|m?ts|m2ts|wmv|mpe?g|flv|ogv)$/i, "");
const why = e => e.name === "TimeoutError" ? "It took too long to answer." : e instanceof TypeError ? "It cannot be reached." : `${e.message ?? e}`;

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), credentials: "omit", referrerPolicy: "no-referrer" });
  if (!r.ok) throw new Error(`it answered ${r.status}`);
  return r.json();
}
