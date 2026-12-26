// The page: a door, then the hall. What the messages mean is in PROTOCOL.md.
import { Pieces } from "./pieces.js";
import { Mesh } from "./mesh.js";
import { Player } from "./player.js";
import { Subs, label, language } from "./subs.js";
import { Looks } from "./looks.js";
import { Circle } from "./circle.js";

const $ = id => document.getElementById(id), video = $("film");
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let ws, me, film = { show: 0, take: 0, title: "", subs: [], audio: [] }, play = null, player, mesh, library, settings, seats = [], encoded = { from: 0, to: 0 }, over = false, myName = "", entered = 0, tries = 0, goOn = false, folder = null;
// Tells the host that this is the same viewer after their line broke or the page was loaded anew. Each tab has its own.
const key = (() => {
  const made = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  try { const old = sessionStorage.getItem("key"); if (/^[0-9a-f]{32}$/.test(old)) return old; sessionStorage.setItem("key", made); } catch {}
  return made;
})();
const subs = new Subs(video), pieces = new Pieces(), dealt = new Map(), count = { host: 0, friends: 0 };

// The host's clock, from the quickest of the latest answers.
let pings = [];
const clock = () => performance.now() + (pings.length ? pings.reduce((a, b) => (b.trip < a.trip ? b : a)).off : 0);

const say = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };

const looks = new Looks(subs, store, say);
let house = { mesh: true, locked: false, rights: [] }, load = 0, picture = { kbits: 0, sizes: [] }, queue = [];
// What this viewer may do. At the host's computer that is everything.
const may = right => !!me && (me.host || !!seats.find(s => s.id === me.id)?.rights.includes(right));
const circle = new Circle(() => ({ me, seats, house, mesh, settings, load, film, picture }), say, store);
looks.onopen = () => circle.open && circle.show(false);
$("circle-open").addEventListener("click", () => { if (circle.open && looks.open) looks.show(false); });
$("name").value = store.get("name") || "";
$("door").onsubmit = e => {
  e.preventDefault();
  store.set("name", $("name").value);
  $("line").textContent = "Finding your seat…";
  // A film may only make sound after a click, and this is the one.
  video.play().catch(() => {});
  sit($("name").value);
};

function sit(name) {
  myName = name;
  const url = new URL("ws", location.href);
  url.protocol = url.protocol.replace("http", "ws");
  const line = ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  ws.onopen = () => say({ t: "hello", name, key });
  ws.onclose = () => { if (!over && line === ws) again(); };
  ws.onmessage = e => {
    if (line !== ws) return;
    if (typeof e.data === "string") return hear(JSON.parse(e.data));
    count.host += e.data.byteLength;
    if (new Uint8Array(e.data)[12] && pieces.mine(e.data)) mesh?.pass(e.data);
    pieces.put(e.data);
  };
}

// The line broke. The film goes on from what is here while this page tries to get back in.
function again() {
  if (!me) return end("There is no seat to be had here. Is the link right, and the show still on?");
  if (++tries > 40) return end("The show is over, or the line to it broke.");
  drawNote();
  setTimeout(() => { if (!over) sit(myName); }, Math.min(500 * 2 ** tries, 8000));
}

function end(why) {
  over = true;
  document.body.classList.add("shut");
  $("line").textContent = why;
  $("lobby").hidden = false;
  $("hall").hidden = true;
  player?.destroy();
  if (document.fullscreenElement) document.exitFullscreen();
  mesh?.close();
  ws.close();
}

function hear(m) {
  switch (m.t) {
    case "welcome": return enter(m);
    case "film": return setFilm(m.film, m.play);
    case "seats": seats = m.seats; circle.connect(); return drawSeats();
    case "house": house = m; circle.connect(); return drawSeats();
    case "dress": return looks.suggested(m.look);
    case "picture": picture = m; circle.draw(); return drawTracks();
    case "queue": queue = m.names; return play && drawNote();
    case "next": return putNext();
    case "folder": return library?.folder(m) ?? (folder = m);
    case "asks": return asked(m.from);
    case "gauges": return circle.gauge(m.gauges);
    case "gone": seats = seats.filter(s => s.id !== m.id); mesh?.drop(m.id); return drawSeats();
    case "play": return setPlay(m.play);
    case "dealt": return noteDealt(m.n, m.of);
    case "encoded": encoded = m; return;
    case "tracks": film.subs = m.subs; return usualSubs();
    case "cues": return subs.add(m.n, m.text);
    case "chat": return talk(seats.find(s => s.id === m.from)?.name ?? "Someone", m.text);
    case "load": load = load ? load * 0.6 + m.sent * 0.4 : m.sent; return circle.draw();
    case "trouble": return trouble(m.why);
    case "settings": settings = m.settings; library?.set(settings); if (me.invite.address !== settings.address) { me.invite.address = settings.address; invite(me); } circle.draw(); return drawTracks();
    case "files": return library?.files(m);
    case "signal": return mesh?.hear(m.from, JSON.parse(m.data));
    case "pong": {
      const now = performance.now();
      pings.push({ trip: now - m.c, off: m.s - (m.c + now) / 2 });
      if (pings.length > 12) pings.shift();
      return;
    }
    case "sorry": return end(m.why);
  }
}

async function enter(m) {
  const first = !me;
  me = m;
  tries = 0;
  entered = performance.now();
  seats = m.seats;
  house = { mesh: m.mesh, locked: m.locked, rights: m.rights };
  queue = m.queue;
  // Until the first answer, the welcome itself says roughly what time it is.
  if (first) pings = [{ trip: 1e9, off: m.play.at - performance.now() }];
  const ping = () => say({ t: "ping", c: performance.now() });
  ping(); setTimeout(ping, 150); setTimeout(ping, 400);
  if (first) {
    $("lobby").hidden = true;
    $("hall").hidden = false;
    setInterval(ping, 2000);
    pieces.onwhole = () => { mesh?.tell({ have: pieces.whole() }); report(); };
    for (const id of ["invite", "shelves"]) $(id).hidden = !m.host;
    if (m.host) invite(m);
  }
  if (!m.host) {
    mesh?.close();
    mesh = new Mesh(m.relays, (to, data) => say({ t: "signal", to, data: JSON.stringify(data) }));
    mesh.me = m.id;
    mesh.accepts = id => circle.accepts(id);
    mesh.start(film.take);
    mesh.onslice = b => { count.friends += b.byteLength; pieces.put(b); };
    mesh.onask = (l, n, parts) => { for (const part of parts) { const b = pieces.slice(n, part); if (b) mesh.give(l, b); } };
    mesh.onchange = l => { if (l) mesh.say(l, { have: pieces.whole(), gives: mesh.gives }); report(); circle.draw(); };
  }
  circle.fresh();
  looks.enter(m.host, m.look);
  if (first || m.film.show !== film.show || m.film.take !== film.take) setFilm(m.film, m.play); else setPlay(m.play);
  if (subs.on) say({ t: "subs", n: subs.on });
  // These went out before this page was here; the others may hold them.
  for (const d of m.dealt) { noteDealt(d.n, d.of); dealt.set(d.n, performance.now() - 1200); }
  drawSeats();
  library?.announce();
  if (first) {
    setInterval(turn, 200);
    setInterval(() => { measure(); report(); }, 1000);
    if (m.host) {
      const { Library } = await import("./library.js");
      library = new Library($("library"), say);
      if (settings) library.set(settings);
      if (folder) library.folder(folder);
      if (!film.show && !film.title) library.open();
    }
  }
}

// Another film, or the same in other pieces.
function setFilm(card, now) {
  const other = card.show !== film.show;
  film = card;
  pieces.start(film.take);
  mesh?.start(film.take);
  dealt.clear();
  player?.destroy();
  player = null;
  encoded = { from: 0, to: 0 };
  $("stop").close();
  if (!film.show && !film.title) goOn = false;
  if (other) { subs.reset(); wasReady = false; stops = []; }
  if (film.show) {
    player = new Player(video, film, pieces, clock);
    if (!player.usable) return end("This browser cannot play the film. Any recent Chrome, Edge, Firefox or Safari can.");
    player.onblocked = drawNote;
  }
  document.title = film.title || "kinode";
  $("title").textContent = film.title;
  const [name, ...part] = film.title.split(" · ");
  $("name-of-film").textContent = name;
  $("part").textContent = part.join(" · ");
  if (film.back || film.poster) $("back").src = film.back || film.poster; else $("back").removeAttribute("src");
  $("length").textContent = time(film.duration / 1000);
  $("seek").max = film.duration / 1000;
  if (!player) {
    $("now").textContent = time(0);
    $("seek").value = 0;
    $("track").style.setProperty("--at", 0);
    for (const id of ["ready", "held", "done"]) $(id).style.width = 0;
  }
  setPlay(now);
  if (other && film.show) {
    usualSubs();
    library?.started();
    if (goOn) say({ t: "play" });
    goOn = false;
  }
  drawTracks();
}

let stops = [];
function setPlay(now) {
  // Stopping again and again to wait means somebody's upload does not keep up.
  if (me.host && play?.running && now.wanted && !now.running && now.epoch === play.epoch && now.pos < film.duration) {
    stops = [...stops.filter(t => t > Date.now() - 180000), Date.now()];
    if (stops.length >= 3) { stops = []; trouble("The film keeps stopping to wait. A smaller picture may help: see Subtitles and sound, below."); }
  }
  play = now;
  if (player?.set(play)) { mesh?.forget(); dealt.clear(); report(); }
  if (!play.wanted) $("asks").hidden = true;
  drawPlay();
  drawNote();
}

// Who may pause may also go on. For who may not, the button asks for a pause.
const begun = () => film.show && (play.wanted || (play.pos > 0 && play.pos < film.duration));
// Jumping is no way to begin the film without the right to.
const mayJump = () => !!film.show && may("jump") && (may("run") || begun());
function drawPlay() {
  if (!me || !play) return;
  $("play").hidden = !may("run") && (!begun() || (!play.wanted && !may("pause")));
  $("seek").disabled = !mayJump();
  $("stop-open").hidden = !may("run") || (!film.show && !film.title);
  $("play").disabled = !film.show;
  icon("play", play.wanted ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 3l15 9-15 9z", !play.wanted ? "Play" : may("pause") ? "Pause" : "Ask for a pause");
  $("play").title = $("play").getAttribute("aria-label");
}

let unasked;
function asked(id) {
  $("asks").firstChild.textContent = `${seats.find(s => s.id === id)?.name ?? "Someone"} asks for a pause`;
  $("asks").hidden = false;
  clearTimeout(unasked);
  unasked = setTimeout(() => ($("asks").hidden = true), 20000);
}
$("asks").children[1].onclick = () => { $("asks").hidden = true; say({ t: "pause" }); };
$("asks").children[2].onclick = () => ($("asks").hidden = true);

const report = () => say({ t: "state", epoch: play?.epoch ?? 0, have: pieces.whole(), links: mesh ? mesh.open().map(l => l.id) : [], ready: player?.ready ?? false, behind: Math.round(mesh?.behind() ?? 0), gauge });

// How this page is doing, for the sidebar: rates over the last seconds.
let gauge = {}, before = null;
function measure() {
  const now = { at: performance.now(), host: count.host, friends: count.friends, passed: mesh?.passed ?? 0 };
  if (before) {
    const s = 0.35, k = (key, old) => Math.max(0, Math.round((old ?? 0) * (1 - s) + s * 8 * (now[key] - before[key]) / (now.at - before.at))), trips = pings.filter(p => p.trip < 1e8).map(p => p.trip);
    gauge = { host: k("host", gauge.host), friends: k("friends", gauge.friends), passed: k("passed", gauge.passed), ahead: Math.round(1000 * (player?.ahead() ?? 0)) || 0, trip: trips.length ? Math.round(Math.min(...trips)) : 0 };
    for (const l of mesh?.open() ?? []) {
      const r = (all, last, old) => Math.max(0, (old ?? 0) * (1 - s) + s * 8 * (all - (last ?? all)) / (now.at - before.at));
      l.up = r(l.sent, l.sent0, l.up); l.down = r(l.got, l.got0, l.down);
      l.sent0 = l.sent; l.got0 = l.got;
    }
  }
  before = now;
  if (circle.open) mesh?.look();
}

function noteDealt(n, of) {
  dealt.set(n, performance.now());
  const p = pieces.at(n);
  if (!p.of) p.of = of;
}

// Looks after pieces that were sent out but did not all arrive: a friend may have left or be too slow.
function mend() {
  const now = performance.now(), here = Math.floor(player.target() * 1000 / film.piece);
  // Just come in, with lines to friends still being set up: they are the ones to ask.
  const early = mesh && now - entered < 4000 && mesh.open().length < seats.filter(s => circle.wants(s)).length;
  pieces.keep(here - 3, here + 14);
  // Who is catching up starts a little ahead of the others, and needs nothing before that.
  const from = 1000 * (player.ready ? player.target() : Math.max(player.target(), video.currentTime));
  for (const [n, at] of dealt) {
    if (n < here - 1) { dealt.delete(n); continue; }
    const p = pieces.at(n);
    if (p.whole || (n + 1) * film.piece < from) continue;
    // Not much time is left for pieces that are played soon; the others may take a while to trickle in.
    const age = now - at, quiet = now - p.moved, left = n * film.piece - from, soon = left < 9000, pressing = play.running && player.ready && left < 2500;
    if (p.asked ? now - Math.max(p.asked, pressing ? 0 : p.moved) < 1500 : soon ? age < 2000 || (quiet < 300 && age < 3500) : age < 2000 || (quiet < 1500 && age < 8000)) continue;
    let missing = pieces.missing(p).slice(0, 1024);
    const helpers = mesh ? mesh.open().filter(l => l.gives && l.have.has(n)) : [];
    // First from friends who hold it; the second time, or when it is about to be played, from the host.
    if (helpers.length && !p.asked && !pressing) helpers.forEach((l, i) => {
      const need = missing.filter((_, k) => k % helpers.length === i);
      if (need.length) mesh.say(l, { n, need });
    });
    else if (pressing || (!early && (soon || age > 6000))) say({ t: "need", n, parts: missing });
    else continue;
    p.asked = now;
  }
}

let wasReady = false, wasSlow = false;
function turn() {
  if (!player) return;
  player.step();
  mend();
  const slow = (mesh?.behind() ?? 0) > 400000;
  if (slow && !wasSlow) report();
  wasSlow = slow;
  if (player.ready !== wasReady) { wasReady = player.ready; report(); drawNote(); }
  const at = seeking ?? player.target(), all = film.duration / 1000;
  $("now").textContent = time(at);
  $("done").style.width = 100 * at / all + "%";
  $("track").style.setProperty("--at", at / all);
  $("held").style.width = 100 * Math.min(1, (video.currentTime + player.ahead()) / all) + "%";
  $("ready").style.left = 100 * encoded.from / film.pieces + "%";
  $("ready").style.width = me.host ? 100 * (encoded.to - encoded.from) / film.pieces + "%" : 0;
  if (seeking === null) $("seek").value = at;
}

// What there is to say in the middle of the picture, if anything; and before the film, its name.
function drawNote() {
  const p = play, host = seats.find(s => s.host), over = film.show && p.pos >= film.duration;
  const before = !film.show || (!p.wanted && !p.pos);
  $("bill").hidden = !before;
  $("title").style.visibility = before ? "hidden" : "";
  if (before) {
    if (!film.show && !film.title) $("name-of-film").textContent = me.host ? "Nothing is on" : "kinode";
    $("soon").textContent = film.show ? (may("run") ? "Press play when everyone is here." : "Starts when the host presses play.") : film.title ? "Opening…" : me.host ? "Pick something under Films." : host ? `${host.name} is choosing a film.` : "Waiting for the host.";
  }
  const names = p.waiting.filter(i => i !== me.id).map(i => seats.find(s => s.id === i)?.name).filter(Boolean);
  let text = "";
  if (tries) text = "The line broke. Trying again…";
  else if (before) text = "";
  else if (player?.blocked) text = "Click to watch";
  else if (over) text = "The end";
  else if (p.wanted && !p.running) text = names.length && player.ready ? `Waiting for ${list(names)}` : "One moment…";
  else if (p.running && !player.ready) text = "Catching up…";
  else if (!p.wanted) { const by = seats.find(s => s.id === p.by); text = by && by.id !== me.id ? `${by.name} paused` : me.host ? "" : "Paused"; }
  $("note").hidden = !text;
  $("note").textContent = text;
  $("note").classList.toggle("button", !!player?.blocked);
  const next = (over || (!film.show && !film.title)) && may("run") && queue[0];
  $("next").hidden = !next;
  if (next) $("next").textContent = `Next: ${next}`;
}
$("next").onclick = () => { $("next").hidden = true; say({ t: "next" }); };

// Somebody who may, wants the next one. The host's page knows how to get at it, and begins it as soon as it is on.
async function putNext() { goOn = true; if (!await library?.next()) goOn = false; }
$("note").onclick = () => { if (player?.blocked) { player.blocked = false; player.step(); drawNote(); } };

let quiet;
function trouble(why) {
  $("trouble").textContent = why;
  $("trouble").hidden = false;
  clearTimeout(quiet);
  quiet = setTimeout(() => ($("trouble").hidden = true), 9000);
}
$("trouble").onclick = () => ($("trouble").hidden = true);

// Subtitles, sound and picture

function chooseSubs(n) {
  subs.choose(n);
  looks.ask();
  say({ t: "subs", n });
  drawTracks();
}

// The language chosen last time, as soon as the film has it.
function usualSubs() {
  const want = store.get("subs");
  if (want && !subs.on) { const i = film.subs.findIndex(t => language(t.lang) === want); if (i >= 0) return chooseSubs(i + 1); }
  drawTracks();
}

function drawTracks() {
  const pick = (id, all, on, choose) => $(id).replaceChildren(...all.map(([value, text]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-pressed", value === on); b.onclick = () => choose(value); return b; }));
  const at = $("subs").scrollTop;
  pick("subs", [[0, "None"], ...film.subs.map((t, i) => [i + 1, label(t, i)])], subs.on, n => { store.set("subs", n ? language(film.subs[n - 1].lang) : ""); chooseSubs(n); });
  $("subs").scrollTop = at;
  $("shift").hidden = !subs.on;
  $("shifted").textContent = subs.shift ? `${Math.abs(subs.shift)} s ${subs.shift < 0 ? "sooner" : "later"}` : "in step";
  $("sounds").hidden = $("sizes").hidden = !may("run");
  if (!may("run")) return;
  pick("audio", film.audio.length ? film.audio.map((t, i) => [i, label(t, i)]) : [[0, "None"]], film.audio_on, n => say({ t: "audio", n }));
  // What there is to choose from depends on the host's computer.
  pick("quality", picture.sizes.map(s => [s.kbits, `${s.high === 2160 ? "4K" : s.high + "p"} · ${s.kbits / 1000} Mbit/s`]), picture.kbits, kbits => {
    say({ t: "quality", kbits });
    if (settings && kbits > settings.upload * 0.95) trouble(`That takes ${kbits / 1000} Mbit/s for each copy, more than the ${settings.upload / 1000} Mbit/s of upload set under Films, Settings. Expect it to stop and wait.`);
  });
}
$("sooner").onclick = () => { subs.move(-0.5); drawTracks(); };
$("looks-open").onclick = () => { $("tracks").close(); looks.show(true); };
$("later").onclick = () => { subs.move(0.5); drawTracks(); };
$("tracks-open").onclick = () => { drawTracks(); $("tracks").showModal(); };
$("shelves").onclick = () => library?.open();
$("library-close").onclick = () => library.close();

// Chat

function talk(name, text) {
  const li = document.createElement("li"), b = document.createElement("b");
  b.textContent = name;
  li.append(b, " ", text);
  $("talk").append(li);
  while ($("talk").children.length > 80) $("talk").firstChild.remove();
  $("talk").scrollTop = 1e6;
  setTimeout(() => li.classList.add("old"), 9000);
}
function talking(on) {
  $("write").hidden = !on;
  document.body.classList.toggle("talking", on);
  if (on) { $("words").focus(); $("talk").scrollTop = 1e6; } else $("words").blur();
}
$("talk-open").onclick = () => talking($("write").hidden);
$("write").onsubmit = e => { e.preventDefault(); const text = $("words").value.trim(); if (text) say({ t: "chat", text }); $("words").value = ""; if (!text) talking(false); };
$("words").onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") talking(false); };

const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
const time = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = n => String(n).padStart(2, "0"); return (h ? h + ":" + two(m) : m) + ":" + two(s % 60); };

const drawSeats = () => { circle.draw(); drawPlay(); drawTracks(); if (play) drawNote(); };

// The link for friends. Unless the host gave an address, a STUN server says what this computer's looks like from outside.
async function invite({ invite: v, relays }) {
  // An address may also be the whole beginning of the link, for a tunnel: https://name:10000
  const link = host => host.includes("://") ? host.replace(/\/+$/, "") + v.path : `http://${host}:${v.port}${v.path}`;
  const show = (host, hint) => { $("link").value = link(host); $("hint").textContent = hint; };
  if (v.address?.includes("://")) show(v.address, "This link works from anywhere, as long as kinode and its tunnel run.");
  else if (v.address) show(v.address, `Port ${v.port} must lead to this computer.`);
  else {
    show(v.near[0] || "127.0.0.1", "This link works at home. Looking for your address from outside…");
    const outside = await publicAddress(relays);
    if (outside) show(outside, `Your router must send port ${v.port} (TCP) to this computer${v.near[0] ? ", " + v.near[0] : ""}. At home, use ${link(v.near[0] || "127.0.0.1")}`);
    else $("hint").textContent = "Your address from outside could not be found, so this link only works at home.";
  }
}

function publicAddress(relays) {
  return new Promise(done => {
    const pc = new RTCPeerConnection({ iceServers: relays.filter(r => r.urls.startsWith("stun:")).map(r => ({ urls: r.urls })) });
    const finish = a => { pc.close(); done(a); };
    setTimeout(finish, 6000, null);
    pc.onicecandidate = e => { const c = e.candidate; if (c?.type === "srflx" && c.address?.includes(".")) finish(c.address); };
    pc.createDataChannel("");
    pc.setLocalDescription().catch(() => finish(null));
  });
}

$("invite").onclick = () => $("card").showModal();
// In the middle of a film it asks first. The host then gets to pick the next one.
$("stop-open").onclick = () => begun() ? $("stop").showModal() : stopFilm();
$("stop-sure").onclick = () => stopFilm();
function stopFilm() { say({ t: "stop" }); library?.open(); }
$("end-sure").onclick = () => say({ t: "end" });
$("copy").onclick = async () => {
  $("link").select();
  try { await navigator.clipboard.writeText($("link").value); } catch { document.execCommand("copy"); }
  $("copy").textContent = "Copied";
  setTimeout(() => ($("copy").textContent = "Copy"), 1500);
};

// Controls

const dialogs = [$("card"), $("tracks"), $("stop"), $("end")], asking = () => dialogs.some(d => d.open);
const icon = (id, d, label) => { $(id).querySelector("path").setAttribute("d", d); $(id).setAttribute("aria-label", label); };
const toggle = () => {
  if (!me || !film.show || (!may("run") && !begun())) return;
  say({ t: play.wanted ? "pause" : "play" });
  if (play.wanted && !may("pause")) trouble(seats.some(s => s.host) ? "The host has been asked for a pause." : "The host is not here right now.");
};
const jump = s => mayJump() && say({ t: "seek", pos: Math.round(Math.max(0, Math.min(film.duration / 1000, s)) * 1000) });
const sound = () => icon("mute", video.muted || !video.volume ? "M3 9v6h4l6 5V4L7 9zM16 9l6 6-1.500 1.500-6-6zM20.500 7.500 22 9l-6 6-1.500-1.500z" : "M3 9v6h4l6 5V4L7 9zM15.500 8a5 5 0 0 1 0 8zM15 3.500a9 9 0 0 1 0 17v-2.200a7 7 0 0 0 0-12.600z", video.muted ? "Unmute" : "Mute");
const full = () => document.fullscreenElement ? document.exitFullscreen() : $("hall").requestFullscreen ? $("hall").requestFullscreen() : video.webkitEnterFullscreen?.();
let seeking = null;
$("play").onclick = toggle;
$("seek").oninput = e => { seeking = +e.target.value; };
$("seek").onchange = e => { jump(+e.target.value); seeking = null; };
$("mute").onclick = () => { video.muted = !video.muted; };
$("volume").oninput = e => { video.volume = +e.target.value; video.muted = false; store.set("volume", video.volume); };
video.onvolumechange = sound;
$("full").onclick = full;
icon("full", "M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z", "Full screen");
video.volume = $("volume").value = +(store.get("volume") ?? 1);
sound();

// Puts away what lies over the film: the chat and the panels. Says whether there was anything.
function putAway() {
  const chat = !$("write").hidden, any = chat || circle.open || looks.open;
  if (chat) talking(false);
  if (circle.open) circle.show(false);
  if (looks.open) looks.show(false);
  return any;
}

// A click beside the buttons first puts away what is open, and only with nothing open does it pause. As that stops the film for
// everybody, it waits a moment for a second click, which means full screen. A finger shows and hides the buttons instead.
let down = { x: 0, y: 0 }, soon = 0, toggled = false;
addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, finger: e.pointerType === "touch", idle: document.body.classList.contains("idle") }; }, true);
$("hall").onclick = e => {
  if (!e.target.matches("#film, #bill, #bill *, footer") || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
  if (e.detail > 1) {
    if (soon) clearTimeout(soon); else if (toggled) toggle();
    soon = 0;
    toggled = false;
    return;
  }
  toggled = false;
  if (putAway() || e.target !== video) return;
  if (player?.blocked) return $("note").onclick();
  if (down.finger) { if (!down.idle && play?.running) document.body.classList.add("idle"); return; }
  if (may("run")) soon = setTimeout(() => { soon = 0; toggled = true; toggle(); }, 250);
};
video.ondblclick = full;
// The finger that brings the buttons back does not press the one that appears under it.
$("hall").addEventListener("click", e => { if (down.finger && down.idle && e.target.closest(".veil")) e.stopPropagation(); }, true);
// Beside a dialog, from the press to the release: a selection may well end out there.
for (const d of dialogs) {
  const beside = e => { const b = d.getBoundingClientRect(); return e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom); };
  let began = false;
  d.onpointerdown = e => { began = beside(e); };
  d.onclick = e => { if (began && beside(e)) d.close(); };
}
// What the mouse pressed does not keep the keyboard, or the space bar would press it again instead of pausing.
for (const v of document.querySelectorAll(".veil")) v.onmousedown = e => { if (e.target.closest("button")) e.preventDefault(); };
addEventListener("pointerup", () => { if (["volume", "seek"].includes(document.activeElement?.id)) document.activeElement.blur(); });

addEventListener("keydown", e => {
  if (e.key === "Escape" && !asking()) {
    if ($("library").hidden) { if (putAway()) return; }
    else if (e.target.id !== "search" || !e.target.value) return library?.close();
  }
  if (!me || over || !player || asking() || !$("library").hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const act = { " ": toggle, k: toggle, f: full, m: () => (video.muted = !video.muted), t: () => talking(true), Enter: () => talking(true), ArrowLeft: () => jump(player.target() - 10), ArrowRight: () => jump(player.target() + 10) }[e.key];
  if (!act || ([" ", "Enter"].includes(e.key) && e.target.tagName === "BUTTON") || (e.key.startsWith("Arrow") && e.target.id === "volume")) return;
  e.preventDefault();
  act();
});

let idle;
const wake = () => { document.body.classList.remove("idle"); clearTimeout(idle); idle = setTimeout(() => { if (play?.running && !looks.open && $("write").hidden && !asking()) document.body.classList.add("idle"); }, 2800); };
for (const e of ["pointermove", "pointerdown", "keydown"]) addEventListener(e, wake, true);

// For the tests, and for anyone looking into a stutter.
window.kinode = { count, pieces, get mesh() { return mesh; }, get player() { return player; }, get seats() { return seats; }, get film() { return film; }, get play() { return play; }, get library() { return library; }, get ws() { return ws; }, subs, looks, circle, get house() { return house; }, get picture() { return picture; }, get queue() { return queue; }, may, clock, get me() { return me; } };
