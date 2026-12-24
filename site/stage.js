// The show: a film that leaves the host once, in strips, and friends who hand the strips to each other.
const $ = id => document.getElementById(id), canvas = $("stage"), pen = canvas.getContext("2d");
// The button names the visitor's own system, if kinode runs there. Android and ChromeOS call themselves Linux or X11 as well.
const own = /Windows NT/.test(navigator.userAgent) ? "Windows" : /Linux x86_64/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? "Linux" : "";
if (own) document.querySelector(".get").textContent = `Download for ${own}`;
const BONE = "#efe6d5", INK = "#12100e", RED = "#d5251c";
const STRIPS = 10, RATE = 4, AHEAD = 2.100, FLIGHT = 0.620;
const SEATS = [["Ada", "laptop", "en"], ["Bo", "tv", "de"], ["Cleo", "tablet", "fr"], ["Dov", "laptop", "es"], ["Emi", "phone", "el"], ["Fen", "tv", "pl"], ["Gus", "phone", ""], ["Hal", "laptop", "en"]];
const still = matchMedia("(prefers-reduced-motion: reduce)");

let W = 0, H = 0, upright = false, edge = 0, eye = { x: 0, y: 0, r: 0 }, field = {}, px = 1;
let seats = [], flights = [], now = 0, T = 0;
// The two pictures there are at any time: the one that was, and the one that comes. Each knows where in the film it began.
let gen = 0, old = { shot: 0, from: 0 }, next = { shot: 0, from: 0 };
const sheet = () => Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH }), sheets = [sheet(), sheet()], pens = sheets.map(s => s.getContext("2d"));
const lerp = (a, b, k) => a + (b - a) * k, ease = k => k < 0.500 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---- Where everything is

function measure() {
  W = innerWidth; H = innerHeight; upright = W < H * 1.050; px = Math.min(devicePixelRatio || 1, slow ? 1 : 2);
  canvas.width = W * px; canvas.height = H * px;
  if (upright) {
    // Below the words, however many lines they take, and above the buttons.
    edge = $("links").getBoundingClientRect().bottom + H * 0.075;
    const tall = $("note").getBoundingClientRect().top - edge;
    eye.r = Math.min(W * 0.115, H * 0.062); eye.x = W * 0.170; eye.y = seam(eye.x) + eye.r * 0.450;
    field = { x: W * 0.590, y: edge + tall * 0.460, rx: Math.min(W * 0.270, tall * 0.900), ry: tall * 0.310, unit: Math.min(W * 1.500, tall * 2.300) };
  } else {
    eye.r = Math.min(H * 0.135, W * 0.078); eye.y = H * 0.500; eye.x = seam(eye.y) + eye.r * 0.420;
    field = { x: W * 0.746, y: H * 0.460, rx: W * 0.158, ry: H * 0.315, unit: Math.min(W, H * 1.850) };
  }
  place(true);
}
// The slanted edge between paper and dark: its x at a height, or its height at an x when the page is upright.
const seam = at => upright ? edge - H * 0.050 * at / W : W * (0.480 - 0.110 * at / H);

const SIZES = [0, 0.300, 0.225, 0.190, 0.175, 0.150, 0.122, 0.106, 0.093], LOOK = { tv: [1, 1.100], laptop: [1, 1], tablet: [1, 0.940], phone: [1, 0.800] };
function place(at_once) {
  const n = seats.length;
  seats.forEach((s, i) => {
    // A gap on the side of the host.
    const gap = Math.max(Math.PI * 2 / n, 1.350), a = n < 2 ? 0 : Math.PI + gap / 2 + i / (n - 1) * (Math.PI * 2 - gap), one = n === 1 ? 0 : 1, w = field.unit * SIZES[n] * LOOK[s.kind][1];
    s.goal = { x: field.x + Math.cos(a) * field.rx * one * (n > 5 ? 1.100 : 1), y: field.y + Math.sin(a) * field.ry * one, w };
    if (at_once || !s.w) Object.assign(s, s.w ? s.goal : { ...s.goal, w: s.goal.w * 0.200 });
  });
  draw_buttons();
}
const frame = s => ({ x: s.x - s.w / 2, y: s.y - s.w * 9 / 32, w: s.w, h: s.w * 9 / 16 });

// ---- Who has what

const friends = () => seats.filter(s => !s.alone);
const fly = (from, to, strip, at) => { flights.push({ from, to, strip, at, gen }); to.due[strip] = gen; };
// Hands out the strips: each one goes to one friend, who passes it on to the others. Who has no lines gets all from the host.
function deal() {
  const all = friends();
  for (const s of seats) for (let n = 0; n < STRIPS; n++) {
    if (s.alone) fly(null, s, n, now + n * 0.110);
    else if (all[n % all.length] === s) fly(null, s, n, now + n * 0.090);
  }
}
// `s` holds strip `n` now and gives it to those who still need it.
function pass(s, n) { if (!s.alone) friends().filter(o => o !== s && o.due[n] < gen && o.has[n] < gen).forEach((o, i) => fly(s, o, n, now + 0.040 + i * 0.045)); }
// For whoever came late, or lost the friend who had it: from anybody who has it, else from the host.
function mend() {
  flights = flights.filter(f => seats.includes(f.to) && (!f.from || (seats.includes(f.from) && !f.from.alone && !f.to.alone)));
  for (const s of seats) for (let n = 0; n < STRIPS; n++) {
    if (s.has[n] === gen || flights.some(f => f.to === s && f.strip === n && f.gen === gen)) continue;
    const by = s.alone ? [] : friends().filter(o => o !== s && o.has[n] === gen);
    fly(by.length ? by[n % by.length] : null, s, n, now + n * 0.050);
  }
}
const whole = s => s.has.every(g => g === gen);

function bring(shot, from) { gen++; old = next; next = { shot, from }; flights = []; deal(); }
// All strips where they belong, without the flying.
function settle() { flights = []; for (const s of seats) { s.has.fill(gen); s.due.fill(gen); } }

// ---- The visitor's part

let count = 0;
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
function set_count(n) {
  n = clamp(n, 1, SEATS.length);
  while (seats.length > n) seats.pop();
  while (seats.length < n) { const [name, kind, lang] = SEATS[seats.length]; seats.push({ name, kind, lang, alone: false, x: 0, y: 0, w: 0, has: Array(STRIPS).fill(-1), due: Array(STRIPS).fill(-1) }); }
  count = n; place(); mend(); if (still.matches) { place(true); settle(); } tell();
}
function tell() {
  const alone = seats.filter(s => s.alone).length, copies = Math.min(count, (count > alone ? 1 : 0) + alone);
  $("count").textContent = count; $("friends").textContent = count === 1 ? "friend" : "friends";
  $("up").textContent = copies * RATE; $("instead").textContent = copies < count ? ` instead of ${count * RATE}` : "";
  $("fewer").disabled = count <= 1; $("more").disabled = count >= SEATS.length;
  const cut = seats.filter(s => s.alone), more = words[copies - 1], who = cut.length === 1 ? `${cut[0].name} has` : `${words[cut.length].replace(/^./, l => l.toUpperCase())} friends have`;
  const text = !cut.length ? "Click a friend to cut their direct lines." : copies === 1 ? `${cut[0].name} is the only one here, so the film comes from you either way.` : `${who} no direct lines now, so you send ${more} more ${copies === 2 ? "copy" : "copies"}.`;
  if ($("note").textContent !== text) $("note").textContent = text;
}
function draw_buttons() {
  const box = $("seats");
  while (box.children.length > seats.length) box.lastChild.remove();
  seats.forEach((s, i) => {
    let b = box.children[i];
    if (!b) { b = document.createElement("button"); b.onclick = () => { const s = seats[i]; s.alone = !s.alone; mend(); if (still.matches) settle(); draw_buttons(); tell(); }; box.append(b); }
    const g = s.goal, h = g.w * 9 / 16;
    b.style.cssText = `left:${g.x - g.w / 2 - 6}px;top:${g.y - h / 2 - 6}px;width:${g.w + 12}px;height:${h + 34}px`;
    b.setAttribute("aria-label", `${s.name}: no direct lines`); b.setAttribute("aria-pressed", s.alone);
  });
}
$("fewer").onclick = () => { opening = null; set_count(count - 1); };
$("more").onclick = () => { opening = null; set_count(count + 1); };
let look = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !still.matches) look = { x: e.clientX / W - 0.500, y: e.clientY / H - 0.500 }; });
addEventListener("resize", () => measure());
document.fonts?.ready.then(() => measure());

// ---- Drawing

function paint_film() {
  film.shots[next.shot](pens[1], T - next.from);
  if (seats.some(s => !whole(s))) film.shots[old.shot](pens[0], T - old.from);
}

function ground() {
  pen.fillStyle = BONE; pen.fillRect(0, 0, W, H);
  const band = Math.max(8, Math.min(W, H) * 0.017), side = off => { pen.beginPath(); if (upright) { pen.moveTo(0, seam(0) + off); pen.lineTo(W, seam(W) + off); pen.lineTo(W, H); pen.lineTo(0, H); } else { pen.moveTo(seam(0) + off, 0); pen.lineTo(W, 0); pen.lineTo(W, H); pen.lineTo(seam(H) + off, H); } pen.fill(); };
  pen.fillStyle = RED; side(0); pen.fillStyle = INK; side(band);
}

function wires() {
  const all = friends(), busy = new Set(flights.filter(f => f.from && now > f.at).map(f => f.from.name + f.to.name)), k = Math.max(1, field.unit / 1440);
  pen.lineCap = "round";
  // The host's lines: everybody has one, and it is dashed as in kinode itself.
  pen.setLineDash([3 * k, 6 * k]); pen.lineWidth = 1.500 * k; pen.strokeStyle = "#efe6d566";
  for (const s of seats) { pen.beginPath(); pen.moveTo(eye.x, eye.y); pen.lineTo(s.x, s.y); pen.stroke(); }
  pen.setLineDash([]);
  all.forEach((a, i) => all.slice(i + 1).forEach(b => {
    const at_work = busy.has(a.name + b.name) || busy.has(b.name + a.name), id = a.name + b.name, heat = heats[id] = lerp(heats[id] ?? 0, at_work ? 1 : 0, 0.120);
    pen.globalAlpha = 0.300 + 0.700 * heat; pen.strokeStyle = RED; pen.lineWidth = (1.500 + 2.500 * heat) * k; pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
  }));
  pen.globalAlpha = 1;
}
const heats = {};

// Whether the visitor points at this friend, with the mouse or the keyboard. After a touch, "hover" would stay.
let mouse = false;
for (const e of ["pointermove", "pointerdown"]) addEventListener(e, e => { mouse = e.pointerType === "mouse"; });
const pointed = s => { const b = $("seats").children[seats.indexOf(s)]; return !!b && ((mouse && b.matches(":hover")) || b.matches(":focus-visible")); };

// What the film is watched on, round the picture.
function device(s, f) {
  const e = Math.max(3, f.w * 0.024), body = pointed(s) ? RED : BONE;
  pen.fillStyle = body;
  if (s.kind === "tv") { pen.fillRect(f.x - e, f.y - e, f.w + 2 * e, f.h + 2 * e); pen.beginPath(); pen.moveTo(s.x - f.w * 0.050, f.y + f.h + e); pen.lineTo(s.x + f.w * 0.050, f.y + f.h + e); pen.lineTo(s.x + f.w * 0.160, f.y + f.h + e * 2.800); pen.lineTo(s.x - f.w * 0.160, f.y + f.h + e * 2.800); pen.fill(); }
  else if (s.kind === "laptop") { pen.fillRect(f.x - e, f.y - e, f.w + 2 * e, f.h + 2 * e); pen.beginPath(); pen.moveTo(f.x - e, f.y + f.h + e * 1.500); pen.lineTo(f.x + f.w + e, f.y + f.h + e * 1.500); pen.lineTo(f.x + f.w + e * 3.600, f.y + f.h + e * 2.900); pen.lineTo(f.x - e * 3.600, f.y + f.h + e * 2.900); pen.fill(); }
  else { const wide = s.kind === "phone" ? 2.600 : 2; pen.beginPath(); pen.roundRect(f.x - e * wide, f.y - e, f.w + 2 * e * wide, f.h + 2 * e, e * 1.700); pen.fill(); }
  pen.fillStyle = "#000"; pen.fillRect(f.x, f.y, f.w, f.h);
}

function screen(s) {
  const f = frame(s), cut = WIDE / STRIPS, w = f.w / STRIPS;
  device(s, f);
  for (let n = 0; n < STRIPS; n++) if (s.has[n] >= 0) pen.drawImage(sheets[s.has[n] === gen ? 1 : 0], n * cut, 0, cut, HIGH, f.x + n * w, f.y, w + 0.600, f.h);
  const u = T - next.from, text = whole(s) && u > 0.500 && u < SHOT - 1 && film.said[next.shot]?.[s.lang];
  if (text) {
    let size = Math.max(9, f.w * 0.066); const yellow = s.lang === "fr"; pen.font = `900 ${size}px Kinky, sans-serif`; size *= Math.min(1, f.w * 0.920 / pen.measureText(text).width); pen.font = `900 ${size}px Kinky, sans-serif`; pen.textAlign = "center"; pen.textBaseline = "alphabetic";
    const wide = pen.measureText(text).width; if (yellow) { pen.fillStyle = "#ffe14d"; pen.strokeStyle = "#000"; pen.lineWidth = size * 0.260; pen.lineJoin = "round"; pen.strokeText(text, s.x, f.y + f.h * 0.900); } else { pen.fillStyle = "#000a"; pen.fillRect(s.x - wide / 2 - size * 0.350, f.y + f.h * 0.900 - size, wide + size * 0.700, size * 1.360); pen.fillStyle = "#fff"; }
    pen.fillText(text, s.x, f.y + f.h * 0.900);
  }
  const size = clamp(field.unit * 0.0125, 11, 24); pen.font = `900 ${size}px Kinky, sans-serif`; pen.textAlign = "center"; pen.textBaseline = "top"; pen.fillStyle = BONE;
  pen.fillText(s.alone ? `${s.name}, straight from you` : s.name, s.x, f.y + f.h + Math.max(3, f.w * 0.024) * 3.800);
}

function strips() {
  const cut = WIDE / STRIPS, middle = { x: eye.x, y: eye.y, w: eye.r * 1.300 };
  for (const f of flights) {
    const k = clamp((now - f.at) / FLIGHT, 0, 1); if (!k) continue;
    const a = f.from ? frame(f.from) : { x: middle.x - middle.w / 2, y: middle.y - middle.w * 9 / 32, w: middle.w, h: middle.w * 9 / 16 }, b = frame(f.to), e = ease(k);
    const ax = a.x + (f.strip + 0.500) * a.w / STRIPS, bx = b.x + (f.strip + 0.500) * b.w / STRIPS, ay = a.y + a.h / 2, by = b.y + b.h / 2, bend = Math.sin(k * Math.PI) * (f.from ? 0.100 : 0.050), small = 1 - 0.350 * Math.sin(k * Math.PI);
    const x = lerp(ax, bx, e) - (by - ay) * bend, y = lerp(ay, by, e) + (bx - ax) * bend, w = lerp(a.w, b.w, e) / STRIPS * small, h = lerp(a.h, b.h, e) * small, edge = Math.max(1, h * 0.020);
    pen.fillStyle = f.from ? RED : BONE; pen.fillRect(x - w / 2 - edge, y - h / 2 - edge, w + 2 * edge, h + 2 * edge);
    pen.drawImage(sheets[1], f.strip * cut, 0, cut, HIGH, x - w / 2, y - h / 2, w, h);
  }
}

// The host: kinode's eye, with the film in it.
function host() {
  const { x, y, r } = eye, beat = flights.some(f => !f.from && now > f.at) ? 1 + 0.018 * Math.sin(now * 26) : 1;
  pen.fillStyle = RED; pen.beginPath(); pen.arc(x, y, r * beat, 0, 7); pen.fill();
  pen.save(); pen.beginPath(); pen.arc(x, y, r * 0.660, 0, 7); pen.clip(); const h = r * 1.340, w = h * 16 / 9; pen.drawImage(sheets[1], x - w / 2 + lean.x * -10, y - h / 2, w, h); pen.restore();
  pen.lineWidth = r * 0.060; pen.strokeStyle = INK; pen.beginPath(); pen.arc(x, y, r * 0.660, 0, 7); pen.stroke();
  // Along the lower edge of the ring.
  const text = "YOU", size = r * 0.230; pen.font = `900 ${size}px Kinky, sans-serif`; pen.fillStyle = BONE; pen.textAlign = "center"; pen.textBaseline = "middle";
  [...text].forEach((l, i) => { const a = Math.PI / 2 - (i - 1) * 0.200; pen.save(); pen.translate(x + Math.cos(a) * r * 0.840, y + Math.sin(a) * r * 0.840); pen.rotate(a - Math.PI / 2); pen.fillText(l, 0, 0); pen.restore(); });
}

// ---- Running

// They come in one after the other, so that the sum on the left grows while the upload does not.
// Fewer pixels where drawing them all takes too long.
let slow = false, late = 0;
let opening = [0.300, 0.950, 1.600, 2.250, 2.900], last = 0;
function step(ms) {
  requestAnimationFrame(step);
  late = lerp(late, Math.min(100, ms - last), 0.020);
  if (!slow && late > 28 && now > 3) { slow = true; measure(); }
  const dt = Math.min(0.050, (ms - last) / 1000 || 0); last = ms; now += dt;
  if (opening && now > opening[0]) { opening.shift(); if (!opening.length) opening = null; set_count(count + 1); }
  // Who asked for less motion sees one still picture.
  if (!still.matches) T += dt;
  if (T > next.from + SHOT - AHEAD) bring((next.shot + 1) % film.shots.length, next.from + SHOT);
  for (const f of flights.filter(f => now >= f.at + FLIGHT)) { f.to.has[f.strip] = f.gen; if (!f.from) pass(f.to, f.strip); }
  flights = flights.filter(f => now < f.at + FLIGHT);
  const k = 1 - Math.exp(-dt * 7);
  lean.x = lerp(lean.x, look.x, k); lean.y = lerp(lean.y, look.y, k);
  seats.forEach((s, i) => { const deep = 10 + 7 * (i % 3); s.w = lerp(s.w, s.goal.w, k); s.x = lerp(s.x, s.goal.x - lean.x * deep, k); s.y = lerp(s.y, s.goal.y - lean.y * deep, k); });
  draw();
}
function draw() { pen.setTransform(px, 0, 0, px, 0, 0); paint_film(); ground(); wires(); seats.forEach(screen); strips(); host(); }

measure();
if (still.matches) { opening = null; T = 2.500; set_count(5); }
else { opening.shift(); set_count(1); }
requestAnimationFrame(step);
