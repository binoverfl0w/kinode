// What kinode makes of films, links and computers that are not as they should be. Needs no browser.
//   node tools/sources.mjs          makes its own short films
// Takes PORT to PORT + 17.
import { createServer } from "node:http";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { check, film, ffmpeg, finish, folder, line, port, serve, start, wait, WINDOWS } from "./rig.mjs";

const PORT = port(8920), own = folder("sources"), clip = own + "/clip.mkv";
film(clip, 60);
const trial = c => !/[^ ]*(\.mkv|http)/.test(c), codec = c => /-c:v (\S+)/.exec(c)?.[1], encodes = k => k.calls().filter(c => /-c:v (?!copy)/.test(c) && !trial(c));
const host = async k => line(k.url, "Host");
const encoded = (h, from = 0) => h.heard(m => m.t === "encoded" && m.to > m.from && h.got.indexOf(m) >= from, 25000);

// A server that is out of order for a while is no reason to use another encoder.
async function flaky() {
  const dir = own + "/flaky"; mkdirSync(dir);
  const web = createServer((q, r) => existsSync(dir + "/down") ? r.writeHead(503).end() : serve(clip, q, r)).listen(PORT + 1, "127.0.0.1");
  // Down while the first two encoders start.
  const k = await start(dir, PORT + 2, ["--address", "127.0.0.1"], { ffmpeg: `case "$*" in *http*-c:v*) n=$(grep -c 'http.*-c:v' "$D/calls"); [ $n -le 2 ] && touch "$D/down";; esac\n"$REAL" "$@"; e=$?\ncase "$*" in *http*-c:v*) rm -f "$D/down";; esac\nexit $e` });
  const h = await host(k); h.say({ t: "open", src: `http://127.0.0.1:${PORT + 1}/film.mkv` });
  const got = await encoded(h), tried = encodes(k).map(codec);
  check("a link that fails twice is tried again with the same encoder", !!got && tried.length === 3 && new Set(tried).size === 1, tried);
  await k.end(); web.close();
}

// No graphics card: found out once, not with every film.
async function bare() {
  const dir = own + "/bare"; mkdirSync(dir);
  const k = await start(dir, PORT + 4, ["--address", "127.0.0.1"], { settings: { quality: 20000 }, ffmpeg: `case "$*" in *vulkan*|*nvenc*|*vaapi*|*qsv*|*amf*) echo "no device" >&2; exit 1;; esac\nexec "$REAL" "$@"` });
  const h = await host(k);
  for (let i = 1; i <= 2; i++) { const from = h.got.length; h.say({ t: "open", src: clip }); check(`without a graphics card film ${i} plays`, !!(await h.heard(m => m.t === "film" && m.film.show === i)) && !!(await encoded(h, from))); }
  const used = encodes(k).map(codec);
  check("and no start is wasted on finding that out", used.length === 2 && used.every(c => c === "libx264"), used);
  const p = h.last("picture");
  check("sizes the processor cannot make are not offered", p.sizes.length > 0 && p.sizes.every(s => s.high <= 1080) && p.sizes.some(s => s.kbits === p.kbits), p);
  await k.end();
}

// A driver that hangs while it is tried does not hold up a film that something better can make; it is given up only after 10 s.
async function hanging() {
  const dir = own + "/hanging"; mkdirSync(dir);
  // Whatever this computer has, the first is well here, and the last never answers.
  const k = await start(dir, PORT + 12, [clip, "--address", "127.0.0.1"], { ffmpeg: `case "$*" in *lavfi*vulkan*|*vulkan*lavfi*) exit 0;; *lavfi*openh264*) exec sleep 30;; esac\nexec "$REAL" "$@"` });
  const t = Date.now(), h = await host(k), got = await h.heard(m => m.t === "encoded" && m.to > 0, 9000);
  check("an encoder that hangs when tried holds nothing up", !!got, Date.now() - t);
  await k.end();
}

// Old subtitles say nothing about their encoding, but the language does.
async function letters() {
  const dir = own + "/letters", films = dir + "/films"; mkdirSync(films, { recursive: true });
  const lines = { ru: ["windows-1251", "Привет, как дела?", [0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x2c, 0x20, 0xea, 0xe0, 0xea, 0x20, 0xe4, 0xe5, 0xeb, 0xe0, 0x3f]], el: ["windows-1253", "Καλημέρα", [0xca, 0xe1, 0xeb, 0xe7, 0xec, 0xdd, 0xf1, 0xe1]], pl: ["windows-1250", "Zażółć gęślą", [0x5a, 0x61, 0xbf, 0xf3, 0xb3, 0xe6, 0x20, 0x67, 0xea, 0x9c, 0x6c, 0xb9]], de: ["windows-1252", "Grüße für Käthe", [...Buffer.from("Grüße für Käthe", "latin1")]], fr: ["utf-8", "Où êtes-vous ?", [...Buffer.from("Où êtes-vous ?")]] };
  film(films + "/Old.mkv", 20);
  for (const [lang, [, , bytes]] of Object.entries(lines)) writeFileSync(`${films}/Old.${lang}.srt`, Buffer.concat([Buffer.from("1\n00:00:01,000 --> 00:00:05,000\n"), Buffer.from(bytes), Buffer.from("\n")]));
  const k = await start(dir, PORT + 6, [films + "/Old.mkv", "--address", "127.0.0.1"]), h = await host(k);
  const on = await h.heard(m => (m.film ?? {}).subs?.length === 5);
  check("subtitles beside the film are found", !!on, h.last("film") ?? h.last("welcome"));
  if (on) for (const [i, s] of on.film.subs.entries()) {
    h.say({ t: "subs", n: i + 1 });
    const text = await h.heard(m => m.t === "cues" && m.n === i + 1, 6000);
    const want = Object.entries(lines).find(([l]) => s.lang.startsWith(l));
    check(`${want?.[0] ?? s.lang}: ${want?.[1][0]} is read right`, !!want && !!text?.text.includes(want[1][1]), { s, text });
  }
  await k.end();
}

// One slow server does not keep the other subtitles waiting.
async function together() {
  const dir = own + "/together"; mkdirSync(dir);
  let now = 0, most = 0;
  const web = createServer(async (q, r) => { most = Math.max(most, ++now); await wait(1500); now--; r.end("1\n00:00:01,000 --> 00:00:05,000\nhello\n"); }).listen(PORT + 9, "127.0.0.1");
  const k = await start(dir, PORT + 10, [clip, "--address", "127.0.0.1"]), h = await host(k);
  await h.heard(m => m.film?.show);
  h.say({ t: "links", links: ["en", "de", "fr", "it"].map(lang => ({ lang, url: `http://127.0.0.1:${PORT + 9}/${lang}.srt` })) });
  await h.heard(m => m.subs?.length === 4);
  const friends = []; for (let i = 0; i < 4; i++) { const f = i ? await line(invited(h), "F" + i) : h; friends.push(f); f.say({ t: "subs", n: i + 1 }); }
  const all = await Promise.all(friends.map((f, i) => f.heard(m => m.t === "cues" && m.n === i + 1 && m.text.includes("hello"), 6000)));
  check("several subtitles are fetched at once", all.every(Boolean) && most > 1, { most, got: all.map(Boolean) });
  await k.end(); web.close();
}

// From a folder up to the top, which on Windows is the list of drives, and down again.
async function folders() {
  const dir = own + "/folders", s = WINDOWS ? "\\" : "/"; mkdirSync(dir + "/films/More", { recursive: true });
  writeFileSync(dir + "/films/Some.mkv", ""); writeFileSync(dir + "/films/notes.txt", "");
  const k = await start(dir, PORT + 14, ["--address", "127.0.0.1"]), h = await host(k);
  const look = async at => { const from = h.got.length; h.say({ t: "look", dir: at }); return h.heard(m => m.t === "files" && h.got.indexOf(m) >= from); };
  const here = await look((dir + "/films").replaceAll("/", s));
  check("a folder shows its films and folders", here?.films.join() === "Some.mkv" && here.dirs.join() === "More", here);
  let top = here, steps = 0; while (top?.up && steps++ < 40) top = await look(top.up);
  check(WINDOWS ? "above everything are the drives" : "the way up ends at /", WINDOWS ? top?.dir === "" && top.dirs.includes("C:") : top?.dir === "/" && top.dirs.includes("usr"), top);
  if (WINDOWS) { const c = await look("C:\\"); check("and a drive opens", c?.dir === "C:\\" && c.dirs.includes("Windows"), c); }
  await k.end();
}

// However much a page is just saying, it hears that the show is over, and does not take it for a broken line.
async function goodbye() {
  const dir = own + "/goodbye"; mkdirSync(dir);
  const k = await start(dir, PORT + 16, ["--address", "127.0.0.1"]), h = await host(k), friends = [];
  await h.heard(m => m.t === "welcome");
  for (let i = 0; i < 6; i++) friends.push(await line(invited(h), "F" + i));
  const talk = setInterval(() => { for (const f of friends) if (f.ws.readyState === 1) for (let i = 0; i < 3; i++) f.say({ t: "ping", c: 1 }); }, 20);
  await wait(300);
  const t = Date.now(), clean = await k.end(), took = Date.now() - t;
  await wait(300); clearInterval(talk);
  const heard = friends.filter(f => f.last("sorry")).length;
  check("all hear that the show is over", heard === friends.length, heard);
  check("and it ends cleanly, and soon", clean && took < 3000, { clean, took });
}
const invited = h => { const v = h.last("welcome").invite; return `http://127.0.0.1:${v.port}${v.path}`; };

// The first three put a shell script in place of FFmpeg.
await Promise.all([...(WINDOWS ? [] : [flaky, bare, hanging]), letters, together, folders, goodbye].map(f => f().catch(e => check(f.name + " went to its end", false, e.message))));
finish();
