// A whole evening, with a made-up Stremio addon: browsing, a series, subtitles, sound, jumps, chat, a broken line.
//   node tools/evening.mjs            makes its own films with FFmpeg, in the system's folder for temporary files
// Takes PORT + 5 too, for the addon.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { browse, check, errors, ffmpeg, finish, folder, invitation, port, press, seek, serve, shot, sit as seat, start, tap, until as comes, wait, WINDOWS } from "./rig.mjs";
const PORT = port(8640), films = tmpdir() + "/kinode-films", own = folder("evening"), KEY = "SECRETKEY42";
const until = async (...a) => { if (!await comes(...a)) throw Error("waited in vain for " + a[1]); };
const note = (...a) => console.log("     ", ...a);

// Ten minutes with two sound tracks and two languages of subtitles, one line every 5 s.
mkdirSync(films, { recursive: true });
const stamp = (s, c) => `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}${c}000`;
const srt = say => Array.from({ length: 120 }, (_, i) => `${i + 1}\n${stamp(i * 5, ",")} --> ${stamp(i * 5 + 4, ",")}\n${say} ${i * 5}\n`).join("\n");
if (!existsSync(films + "/one.mkv")) {
  writeFileSync(films + "/a.srt", srt("line")); writeFileSync(films + "/b.srt", srt("rreshti"));
  ffmpeg("-f", "lavfi", "-i", "testsrc2=s=1280x720:r=24:d=600", "-f", "lavfi", "-i", "sine=440:d=600", "-f", "lavfi", "-i", "sine=1760:d=600", "-i", films + "/a.srt", "-i", films + "/b.srt", "-map", "0", "-map", "1", "-map", "2", "-map", "3", "-map", "4", "-c:v", "libx264", "-preset", "ultrafast", "-b:v", "2M", "-c:a", "aac", "-c:s", "srt",
    "-metadata:s:a:0", "language=eng", "-metadata:s:a:1", "language=sqi", "-metadata:s:s:0", "language=eng", "-metadata:s:s:1", "language=sqi", "-metadata:s:s:1", "title=Forced", films + "/one.mkv");
}

const video = n => ({ id: `tt99:1:${n}`, season: 1, episode: n, name: n === 1 ? "The Lantern" : "The Projector", released: "2020-01-01T00:00:00.000Z" });
let reads = 0;
const addon = createServer((q, r) => {
  const path = decodeURIComponent(q.url), json = o => { r.setHeader("access-control-allow-origin", "*"); r.setHeader("content-type", "application/json"); r.end(JSON.stringify(o)); };
  if (!path.startsWith("/" + KEY)) return r.writeHead(404).end();
  if (path.endsWith("/manifest.json")) return json({ id: "test", version: "1.0.0", name: "Lantern", description: "Made-up films", types: ["series", "movie"], resources: ["catalog", "meta", "stream", "subtitles"], idPrefixes: ["tt99"], catalogs: [{ type: "series", id: "all", name: "Lantern", extra: [{ name: "search" }] }, { type: "movie", id: "reels", name: "Reels", extra: [{ name: "genre", options: ["Noir", "Farce"] }, { name: "skip" }] }, { type: "movie", id: "years", name: "Years", extra: [{ name: "genre", options: ["2020", "2019"], isRequired: true }] }] });
  if (path.includes("/catalog/movie/")) {
    const id = path.includes("/years/") ? "years" : "reels", genre = /genre=(\w+)/.exec(path)?.[1], from = +(/skip=(\d+)/.exec(path)?.[1] ?? 0), all = genre ? 60 : 120;
    if (id === "years" && !genre) return r.writeHead(400).end();
    return json({ metas: Array.from({ length: Math.max(0, Math.min(50, all - from)) }, (_, i) => ({ id: `tt99${id}${genre ?? ""}${from + i}`, type: "movie", name: `${genre ?? "Reel"} ${from + i + 1}` })) });
  }
  if (path.includes("/meta/movie/")) return json({ meta: { id: path.split("/").pop().replace(".json", ""), type: "movie", name: "A reel", genres: ["Noir", "Unheard of"], director: ["Ida Night"] } });
  if (path.includes("/catalog/")) return json({ metas: [{ id: "tt99", type: "series", name: "Night Trains" }] });
  if (path.includes("/meta/")) return json({ meta: { id: "tt99", type: "series", name: "Night Trains", description: "Two people, one lantern.", videos: [video(2), video(1)] } });
  if (path.includes("/stream/")) return json({ streams: [{ name: "Torrent", infoHash: "00" }, { name: "Lantern\n720p", description: "Night.Trains.mkv\n140 MB", url: `http://127.0.0.1:${PORT + 5}/${KEY}/film/${path.includes("1:2") ? 2 : 1}.mkv`, behaviorHints: { bingeGroup: "x", filename: "Night.Trains.mkv", proxyHeaders: { request: { "X-Lantern": "lit" } } } }, { name: "Broken", url: `http://127.0.0.1:${PORT + 5}/${KEY}/gone.mkv` }] });
  if (path.includes("/subtitles/")) return json({ subtitles: [{ id: "1", lang: "deu", url: `http://127.0.0.1:${PORT + 5}/${KEY}/de.srt` }] });
  if (path.endsWith("/de.srt")) return r.end(Buffer.from(srt("Zeile für"), "latin1"));
  if (path.includes("/film/")) {
    if (q.headers["x-lantern"] !== "lit") return r.writeHead(403).end();
    reads++;
    return serve(films + "/one.mkv", q, r);
  }
  r.writeHead(404).end();
}).listen(PORT + 5, "127.0.0.1");

const kinode = await start(own, PORT, ["--address", "film.test"], { settings: { addons: [] } }), browser = await browse();
// Keeps all that the page is told.
const before = () => { window.heard = ""; const W = WebSocket; window.WebSocket = class extends W { constructor(...a) { super(...a); this.addEventListener("message", e => { if (typeof e.data === "string") heard += e.data; }); } }; };
const sit = (name, url) => seat(browser, name, url, { height: 760, before, minds: () => false });
const running = page => until(page, () => kinode.play.running && kinode.player?.ready && !document.querySelector("video").paused);
const timed = async f => { const t = Date.now(); await f(); return ((Date.now() - t) / 1000).toFixed(1) + " s"; };
const cue = page => page.evaluate(() => ({ at: document.querySelector("video").currentTime, text: [...(kinode.subs.track.activeCues ?? [])].map(c => c.text).join("|") }));

try {
  const host = await sit("Host", kinode.url);
  const link = invitation(await host.evaluate(() => kinode.me.invite));
  const ada = await sit("Ada", link);
  check("a friend sees that the host is choosing", (await ada.$eval("#soon", e => e.textContent)) === "Host is choosing a film.");
  await shot(ada, "waiting");
  await press(host, "Settings");
  await until(host, () => document.querySelector(".add input"));
  await host.type(".add input", `stremio://127.0.0.1:${PORT + 5}/${KEY}/manifest.json`);
  await host.evaluate(() => { const i = document.querySelector(".add input"); i.value = i.value.replace("stremio:", "http:"); });
  await press(host, "Add", ".add");
  await until(host, () => document.querySelector(".addons b")?.textContent === "Lantern");
  await wait(300);
  const file = own + "/config/kinode/settings.json";
  // On Windows it is the folder of the user's settings that keeps others out.
  check("the addon is kept, for nobody else to read", readFileSync(file, "utf8").includes(KEY) && (WINDOWS || (statSync(file).mode & 0o77) === 0));
  await shot(host, "settings");
  // The shelves, all the way down and back.
  const titles = () => host.evaluate(() => document.querySelectorAll("#shelf .film").length), down = () => host.evaluate(() => { const l = document.querySelector("#library"); l.scrollTop = l.scrollHeight; });
  await tap(host, "#mark");
  await until(host, () => document.querySelectorAll("#shelf section").length === 3 && [...document.querySelectorAll("#shelf .film")].some(f => f.title === "2020 1"));
  check("a shelf that wants a year shows its first", true);
  check("the border of the first film is not cut off", await host.evaluate(() => { const [l, f] = [".line", ".film .poster-box"].map(s => document.querySelector(s).getBoundingClientRect()); return f.left - l.left >= 5 && f.top - l.top >= 5; }));
  await host.evaluate(() => document.querySelector("[aria-label^='See all: Reels']").click());
  await until(host, () => document.querySelectorAll(".wall .film").length >= 50);
  for (let i = 0; i < 20 && await titles() < 120; i++) { await down(); await wait(100); }
  check("a shelf goes on to its end", await titles() === 120, await titles());
  await down();
  const deep = await host.$eval("#library", l => l.scrollTop);
  await press(host, "Reel 118"); await until(host, () => document.querySelector(".leads"));
  check("a film leads to its genres and people, if there is a shelf for them", await host.evaluate(() => [...document.querySelectorAll(".leads button")].map(b => b.textContent).join() === "Noir,Ida Night"));
  await until(host, () => document.querySelectorAll(".line .film").length > 30);
  await press(host, "← Back");
  check("and back is where one was", await titles() === 120 && Math.abs(await host.$eval("#library", l => l.scrollTop) - deep) < 5, [await titles(), deep]);
  await press(host, "Farce"); await until(host, () => document.querySelector(".wall .film")?.title === "Farce 1");
  check("a shelf by genre", true);
  await host.type("#search", "night"); await host.keyboard.press("Enter");
  await press(host, "Night Trains"); await press(host, "The Lantern");
  await until(host, () => document.querySelector(".stream"));
  await shot(host, "streams");
  check("only what can be played is offered", await host.evaluate(() => document.querySelectorAll(".stream").length === 2 && document.querySelector(".streams").textContent.includes("1 more is left out")));

  await press(host, "Broken");
  await until(host, () => !document.querySelector("#trouble").hidden);
  check("a dead link is explained, without its key", await host.evaluate(k => { const t = document.querySelector("#trouble").textContent; return t.includes("404") && !t.includes(k); }, KEY), await host.$eval("#trouble", e => e.textContent));
  await tap(host, "#shelves");
  await press(host, "Lantern\n720p", ".streams");
  note("opened after", await timed(() => until(ada, () => kinode.film.show > 0)));
  await until(ada, () => kinode.film.subs.length === 3);
  check("tracks are known to all", await ada.evaluate(() => kinode.film.audio.length === 2 && kinode.film.title === "Night Trains · S1 E1 · The Lantern" && kinode.film.subs.map(s => s.lang).join() === "eng,sqi,deu"));
  await shot(ada, "title");
  await tap(host, "#play");
  note("began after", await timed(() => Promise.all([running(host), running(ada)])));

  await tap(ada, "#tracks-open"); await press(ada, "Albanian", "#subs"); await shot(ada, "tracks"); await press(ada, "Close", "#tracks");
  await until(ada, () => kinode.subs.track.activeCues?.length); let c = await cue(ada);
  check("subtitles inside the film show at their time", c.text === `rreshti ${Math.floor(c.at / 5) * 5}`, c);
  check("and only for who wants them", (await cue(host)).text === "");
  await tap(ada, "#tracks-open"); await press(ada, "German", "#subs"); await press(ada, "Close", "#tracks");
  await until(ada, () => kinode.subs.track.activeCues?.[0]?.text.startsWith("Zeile")); c = await cue(ada);
  check("subtitles from an addon too, whatever their encoding", c.text === `Zeile für ${Math.floor(c.at / 5) * 5}`, c);

  let took = await timed(async () => { await seek(host, 543); await until(host, () => kinode.play.pos > 500000); await Promise.all([running(host), running(ada)]); });
  check("a jump far ahead of the encoder works", await ada.evaluate(() => document.querySelector("video").currentTime > 542)); note(took);
  await tap(ada, "#tracks-open"); await press(ada, "English", "#subs"); await press(ada, "Close", "#tracks");
  await until(ada, () => kinode.subs.track.activeCues?.length); c = await cue(ada);
  check("subtitles are right after the jump", c.text === `line ${Math.floor(c.at / 5) * 5}`, c);
  took = await timed(async () => { await seek(host, 200); await until(host, () => kinode.play.pos < 300000); await Promise.all([running(host), running(ada)]); });
  check("a jump back into a gap works", await ada.evaluate(() => document.querySelector("video").currentTime < 230)); note(took);

  const pitch = page => page.evaluate(async () => { const v = document.querySelector("video"); if (!window.ear) { const x = new AudioContext(); await x.resume(); window.ear = x.createAnalyser(); ear.fftSize = 8192; x.createMediaElementSource(v).connect(ear); ear.connect(x.destination); } await new Promise(r => setTimeout(r, 700)); const f = new Float32Array(ear.frequencyBinCount); ear.getFloatFrequencyData(f); return Math.round(f.indexOf(Math.max(...f)) * ear.context.sampleRate / ear.fftSize); });
  const low = await pitch(ada), at = await ada.evaluate(() => document.querySelector("video").currentTime);
  await tap(host, "#tracks-open"); await press(host, "Albanian", "#audio");
  took = await timed(async () => { await until(ada, () => kinode.film.audio_on === 1); await Promise.all([running(host), running(ada)]); });
  await shot(host, "tracks-host");
  const high = await pitch(ada);
  check("another sound track, from the same place", Math.abs(low - 440) < 15 && Math.abs(high - 1760) < 15 && Math.abs(await ada.evaluate(() => document.querySelector("video").currentTime) - at) < 15, [low, high]); note(took);
  await press(host, "480p", "#quality");
  took = await timed(async () => { await until(ada, () => document.querySelector("video").videoHeight === 480); await Promise.all([running(host), running(ada)]); });
  check("a smaller picture", true); note(took);
  await press(host, "Close", "#tracks");

  await ada.keyboard.press("t"); await ada.keyboard.type("hello <b>you</b>"); await ada.keyboard.press("Enter");
  await until(host, () => document.querySelector("#talk li"));
  check("chat arrives, as plain text", (await host.$eval("#talk li", e => e.textContent)) === "Ada hello <b>you</b>");
  await shot(host, "film");

  const before = await ada.evaluate(() => kinode.me.id), stalled = ada.evaluate(async () => { let n = 0; for (let i = 0; i < 40; i++) { if (document.querySelector("video").paused) n++; await new Promise(r => setTimeout(r, 100)); } return n; });
  await ada.evaluate(() => kinode.ws.close());
  await until(ada, id => kinode.me.id !== id, before);
  check("a broken line mends itself and the film plays on", (await stalled) === 0 && await host.evaluate(() => kinode.seats.length === 2), `${await stalled} of 40 looks found it stopped`);
  // The page thinks its line is gone while the host still sees it.
  const twin = await ada.evaluate(() => new Promise(r => { kinode.ws.onclose(); setTimeout(() => r(kinode.seats.length), 3000); }));
  await until(host, () => kinode.seats.length === 2);
  check("coming back does not take a second seat", twin === 2);

  await seek(host, 596); await until(host, () => document.querySelector("#next").offsetParent); await shot(host, "end");
  await tap(host, "#next");
  note("the next one ran after", await timed(async () => { await until(ada, () => kinode.film.title.includes("The Projector") && kinode.film.show > 0); await Promise.all([running(host), running(ada)]); }));
  await wait(1500); c = await cue(ada);
  check("the usual subtitle language is kept", (c.text || "line 0").startsWith("line"), c);
  check("the friend never learned the addon's key", !(await ada.evaluate(k => heard.includes(k), KEY)));
  check("and cannot put a film on", await ada.evaluate(() => new Promise(r => { const old = kinode.ws; old.addEventListener("close", () => r(true)); old.send('{"t":"open","src":"/etc/passwd"}'); setTimeout(r, 2000, false); })));

  await tap(host, "#shelves");
  await host.evaluate(dir => kinode.ws.send(JSON.stringify({ t: "look", dir })), films);
  await press(host, "one.mkv", ".list");
  await until(ada, () => kinode.film.show > 0 && kinode.film.title === "one");
  check("a film from this computer goes on", true);
  check("no errors in the pages", !errors.length, errors);
} catch (e) { check("the evening went to its end", false, [e.message, ...errors]); }
await browser.close();
check("kinode ends cleanly", await kinode.end());
finish();
