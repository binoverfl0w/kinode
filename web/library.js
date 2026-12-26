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

// What a catalog can be narrowed to, mostly genres or years; whether it wants one picked; and whether it goes on past its first page.
const has = (c, name) => (c.extra ?? []).some(e => e.name === name) || !!c.extraSupported?.includes(name);
const choices = c => (c.extra ?? []).find(e => e.name === "genre")?.options ?? c.genres ?? [];
const demands = c => [...new Set([...(c.extra ?? []).filter(e => e.isRequired).map(e => e.name), ...(c.extraRequired ?? [])])];

// Calls `more` whenever the end of `list` comes near, as long as that says there is more.
function endless(list, end, more) {
  let busy = false;
  const watch = new IntersectionObserver(async seen => {
    if (busy || !seen.at(-1).isIntersecting) return;
    busy = true;
    const on = await more();
    busy = false;
    // Looks again, as what came may not have filled the window.
    watch.unobserve(end);
    if (on) watch.observe(end); else end.remove();
  }, { root: list, rootMargin: "600px" });
  watch.observe(end);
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
    if (fresh) this.back = []; else if (this.now) this.back.push({ view: this.now, whole: this.whole === this.now && this.drawn === this.now, top: this.root.scrollTop, kids: [...this.shelf.childNodes], lines: [...this.shelf.querySelectorAll(".line")].map(l => [l, l.scrollLeft]) });
    this.show(view);
  }

  async show(view) {
    this.now = view;
    this.whole = null;
    this.root.scrollTop = 0;
    await view();
    if (this.now === view) this.whole = view;
  }

  // Back to a view as it was left, with all that had been loaded there. One that was not finished is made again.
  return() {
    const last = this.back.pop();
    if (!last) return;
    if (!last.whole) return this.show(last.view);
    this.now = this.whole = this.drawn = last.view;
    this.shelf.replaceChildren(...last.kids);
    this.root.scrollTop = last.top;
    for (const [line, left] of last.lines) line.scrollTo({ left, behavior: "instant" });
  }

  draw(...kids) { this.drawn = this.now; this.shelf.replaceChildren(...[this.back.length ? el("button", { class: "quiet", onclick: () => this.return() }, "← Back") : null, ...kids].flat().filter(Boolean)); }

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
    // One that wants a genre or year picked shows its first.
    const rows = this.catalogs(c => demands(c).every(d => d === "genre" && choices(c).length)).slice(0, 12);
    if (!rows.length) return this.draw(el("h2", {}, "No shelves yet"), el("p", {}, "Add a Stremio addon that has films, such as Cinemeta, under Settings. Films on this computer work without any."));
    const genres = [...new Set(rows.flatMap(({ c }) => demands(c).length ? [] : choices(c)))];
    this.draw(genres.length ? el("nav", { class: "chips", "aria-label": "Genres" }, genres.map(g => el("button", { onclick: () => this.go(() => this.genre(g)) }, g))) : null,
      rows.map(({ a, c }) => this.shelfRow(a, c, demands(c).length ? choices(c)[0] : null)));
  }

  shelfRow(a, c, genre) {
    return this.row(c.name ?? c.id, [kind(c.type), genre].filter(Boolean).join(", "), this.pages(a, c, genre), { all: has(c, "skip") || choices(c).length ? () => this.wall(a, c, genre) : null });
  }

  // Everything of one genre, shelf by shelf.
  async genre(g) {
    const view = this.now;
    await this.ready;
    if (this.now !== view) return;
    const rows = this.catalogs(c => choices(c).includes(g) && demands(c).every(d => d === "genre"));
    this.draw(el("h1", {}, g), rows.length ? rows.map(({ a, c }) => this.shelfRow(a, c, g)) : el("p", {}, "None of your addons has a shelf for this."));
  }

  // All of one shelf, as far down as one cares to go.
  wall(a, c, genre) {
    const all = choices(c), must = demands(c).includes("genre"), box = el("div");
    const pick = g => {
      genre = g;
      for (const b of chips?.children ?? []) b.setAttribute("aria-pressed", b.value === (g ?? ""));
      box.replaceChildren(this.row("", "", this.pages(a, c, g), { wide: true, all: null }));
    };
    const options = [...(must ? [] : [["", "All"]]), ...all.map(g => [g, g])];
    // A hundred years are too many for buttons.
    const chips = all.length && all.length <= 30 ? el("nav", { class: "chips", "aria-label": "Genres" }, options.map(([value, name]) => el("button", { value, onclick: () => pick(value || null) }, name))) : null;
    const list = all.length > 30 ? el("select", { "aria-label": "Which", onchange: () => pick(list.value || null) }, options.map(([value, name]) => el("option", { value, selected: value === (genre ?? "") }, name))) : null;
    this.draw(el("h1", {}, c.name ?? c.id, " ", el("small", {}, kind(c.type))), chips, list, box);
    pick(genre);
  }

  // The pages of a catalog, one at each call, and null after the last.
  pages(a, c, genre, extra = {}) {
    let skip = 0;
    return async () => {
      if (skip === null) return null;
      const d = await this.ask(a, "catalog", c.type, c.id, { ...(genre ? { genre } : {}), ...extra, ...(skip ? { skip } : {}) }), metas = d.metas ?? [];
      skip = metas.length && has(c, "skip") && d.hasMore !== false ? skip + metas.length : null;
      return metas;
    };
  }

  async results(q) {
    this.search.value = q;
    const view = this.now;
    await this.ready;
    if (this.now !== view) return;
    const rows = this.catalogs(c => (c.extra ?? []).some(e => e.name === "search") || c.extraSupported?.includes("search"));
    if (!rows.length) return this.draw(el("h2", {}, "Nothing here can be searched"), el("p", {}, "Add a Stremio addon with search, such as Cinemeta, under Settings."));
    const found = rows.map(({ a, c }) => this.row(kind(c.type), a.manifest.name, once(() => this.ask(a, "catalog", c.type, c.id, { search: q })), { wide: true }));
    const none = el("p", { hidden: true }, `Nothing found for “${q}”.`);
    this.draw(none, found);
    await Promise.all(found.map(f => f.done));
    none.hidden = found.some(f => !f.hidden);
  }

  // `next` gives one page of films at each call, and null when there are no more. `all` opens the whole shelf.
  row(name, note, next, { wide = false, all = null } = {}) {
    const line = el("div", { class: wide ? "wall" : "line" }, Array.from({ length: 8 }, () => el("span", { class: "poster-box" }))), end = el("i", { class: "end", "aria-hidden": "true" });
    const r = el("section", {}, name ? el("div", { class: "head" }, el("h2", {}, name, " ", el("small", {}, note)), all ? el("button", { class: "quiet", "aria-label": `See all: ${name}, ${note}`, onclick: () => this.go(all) }, "See all") : null) : null, wide ? line : reel(line));
    const seen = new Set();
    const more = async () => {
      let metas;
      try { metas = await next(); } catch (e) { if (!seen.size) line.replaceChildren(); end.before(el("p", { class: "hush" }, why(e))); return false; }
      const fresh = (metas ?? []).filter(m => m.id && !seen.has(m.id) && seen.add(m.id));
      end.before(...fresh.map(m => this.poster(m)));
      // A page of nothing new would have it ask for ever.
      return fresh.length > 0;
    };
    r.done = (async () => {
      let metas;
      try { metas = await next(); } catch (e) { return line.replaceChildren(el("p", { class: "hush" }, why(e))); }
      for (const m of metas ?? []) seen.add(m.id);
      if (!seen.size) return wide && !name ? line.replaceChildren(el("p", { class: "hush" }, "Nothing here.")) : (r.hidden = true);
      line.replaceChildren(...metas.map(m => this.poster(m)), end);
      endless(wide ? this.root : line, end, more);
    })();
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
    const back = full.background ?? full.poster, facts = [full.releaseInfo ?? full.year, full.runtime, full.imdbRating && `IMDb ${full.imdbRating}`, ].filter(Boolean).join("  ·  ");
    const head = el("div", { class: "bill" }, back ? picture(back, "back") : null, el("div", {}, el("h1", {}, full.name), el("p", { class: "facts" }, facts), full.description ? el("p", {}, full.description) : null, this.ways(full)));
    const videos = (full.videos ?? []).filter(v => v.id);
    if (videos.length < 2 && m.type !== "series") {
      const list = el("div", { class: "streams" });
      this.draw(head, list, this.like(full));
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
    this.draw(head, tabs, eps, this.like(full));
    show(m.season ?? seasons[0]);
  }

  // Where else a film leads: its genres, its people, its trailer.
  ways(full) {
    const of = (names, ...own) => [...new Set([names ?? [], (full.links ?? []).filter(l => own.includes(l.category?.toLowerCase())).map(l => l.name)].flat().flatMap(n => String(n).split(/,\s*/)).filter(Boolean))].slice(0, 6);
    const line = (label, names, go) => names.length ? el("p", { class: "leads" }, label ? el("span", {}, label) : null, names.map(n => el("button", { onclick: () => this.go(() => go(n)) }, n))) : null;
    const trailer = (full.trailers ?? []).map(t => t.source).find(s => /^[\w-]{6,20}$/.test(s ?? ""));
    const known = this.catalogs(c => !demands(c).length).flatMap(({ c }) => choices(c));
    return [line("", of(full.genres ?? full.genre, "genres").filter(g => known.includes(g)), g => this.genre(g)),
      line("By", of(full.director, "directors"), n => this.results(n)), line("With", of(full.cast, "cast"), n => this.results(n)),
      trailer ? el("p", { class: "leads" }, el("a", { href: `https://www.youtube.com/watch?v=${trailer}`, target: "_blank", rel: "noreferrer" }, "Trailer")) : null];
  }

  // Films of the same genres, those that share the most of them first.
  like(full) {
    const mine = [full.genres ?? full.genre ?? []].flat().slice(0, 4);
    const from = this.catalogs(c => c.type === full.type && !demands(c).length && mine.some(g => choices(c).includes(g)))[0];
    if (!from) return null;
    const asked = mine.filter(g => choices(from.c).includes(g));
    return this.row("More like this", kind(full.type), once(async () => {
      const got = await Promise.allSettled(asked.map(genre => this.ask(from.a, "catalog", from.c.type, from.c.id, { genre }))), by = new Map();
      for (const m of got.flatMap(g => g.value?.metas ?? [])) if (m.id !== full.id) by.set(m.id, { m, n: (by.get(m.id)?.n ?? 0) + 1 });
      return { metas: [...by.values()].sort((a, b) => b.n - a.n).slice(0, 40).map(x => x.m) };
    }));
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
        const rows = good.slice(0, 80).map(s => el("div", { class: "choice" }, el("button", { class: "stream", onclick: () => this.play(a, s, what) }, el("b", {}, s.name ?? "Play"), el("span", {}, s.description ?? s.title ?? "")), this.later(nameOf(what), () => this.play(a, s, what, true))));
        const rest = rows.splice(12);
        const others = rest.length ? el("button", { class: "quiet", onclick: () => others.replaceWith(...rest) }, `Show ${rest.length} more`) : null;
        box.replaceChildren(el("h2", {}, a.manifest.name), ...rows, ...(others ? [others] : []),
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
        el("div", {}, el("button", {}, "Save"), said)),
      el("h2", {}, "When the evening is over"),
      el("p", { class: "hush" }, "Closing kinode stops it on this computer. Everybody is told, and the link stops working. Left alone, it closes some time after everybody has gone."),
      el("button", { onclick: () => document.getElementById("end").showModal() }, "Close kinode"));
  }
}

// A single page, for `row`.
const once = ask => { let asked = false; return async () => { if (asked) return null; asked = true; return (await ask()).metas ?? []; }; };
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
