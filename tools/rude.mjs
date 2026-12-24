// Rude visitors: whatever they send, kinode answers or hangs up, and goes on showing the film to the others.
//   node tools/rude.mjs CLIP
import { connect } from "node:net";
import { randomBytes } from "node:crypto";
import { check, finish, folder, port, start } from "./rig.mjs";
const PORT = port(8620), kinode = await start(folder("rude"), PORT, [process.argv[2], "--seats", "2"]);
// Sends bytes and gives back what came within `ms`, and whether the line was cut.
const raw = (port, data, ms = 500) => new Promise(done => { const s = connect(port, "127.0.0.1"), got = []; let cut = false; s.on("data", d => got.push(d)); s.on("error", () => (cut = true)); s.on("close", () => (cut = true)); s.write(data); setTimeout(() => { s.destroy(); done({ text: Buffer.concat(got).toString("latin1"), cut }); }, ms); });
const get = (port, path, host = `127.0.0.1:${port}`, more = "") => raw(port, `GET ${path} HTTP/1.1\r\nHost: ${host}\r\n${more}\r\n`);
const upgrade = (origin, v = 13) => `Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: ${v}\r\nSec-WebSocket-Key: ${randomBytes(16).toString("base64")}\r\n${origin ? `Origin: ${origin}\r\n` : ""}`;
const status = r => r.text.slice(9, 12);
const mine = new URL(kinode.url), HOST = PORT + 1;
function frame(op, data, { mask = true, fin = true, length } = {}) {
  data = Buffer.from(data); const n = length ?? data.length;
  const head = n < 126 ? Buffer.from([0, n]) : n < 65536 ? Buffer.from([0, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  head[0] = (fin ? 128 : 0) | op; if (mask) head[1] |= 128;
  const key = randomBytes(4); return Buffer.concat(mask ? [head, key, data.map((b, i) => b ^ key[i % 4])] : [head, data]);
}
// A WebSocket on the friends' or the host's door, that sends `frames` and reports what came back.
const socket = (port, path, frames, ms) => raw(port, Buffer.concat([Buffer.from(`GET ${path}ws HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n${upgrade(`http://127.0.0.1:${port}`)}\r\n`), ...frames]), ms);
const hello = frame(1, '{"t":"hello","name":"x"}');

const first = await socket(HOST, mine.pathname, [hello]);
const path = first.text.match(/"path":"([^"]+)"/)?.[1];
check("the host gets the friends' link", !!path);
check("a friend does not", !(await socket(PORT, path, [hello])).text.includes('"path"'));
check("the page needs the secret", status(await get(PORT, "/")) === "404" && status(await get(PORT, path)) === "200" && status(await get(PORT, path.slice(0, -2) + "/")) === "404");
check("the host's page is not on the friends' door", status(await get(PORT, mine.pathname)) === "404" && status(await get(HOST, path)) === "404");
check("the host's page is not shown under another name", status(await get(HOST, mine.pathname, "evil.test")) === "404");
check("no files but the page's", (await Promise.all(["../kinode", "../../package.blood", "%2e%2e/kinode", "/etc/passwd", "ffmpeg.txt", "0.ts"].map(f => get(PORT, path + f)))).every(r => status(r) === "404"));
check("another site cannot open a line", status(await get(PORT, path + "ws", undefined, upgrade("http://evil.test"))) === "404" && status(await get(PORT, path + "ws", undefined, upgrade(""))) === "404" && status(await get(PORT, path + "ws", undefined, upgrade(`http://127.0.0.1:${PORT}`, 8))) === "404");
for (const [what, frames] of Object.entries({
  "a friend may not put a film on": [hello, frame(1, '{"t":"open","src":"/etc/passwd"}')], "nor look at folders": [hello, frame(1, '{"t":"look","dir":"/"}')], "nor change settings": [hello, frame(1, '{"t":"settings","settings":{}}')], "nor add subtitles": [hello, frame(1, '{"t":"links","links":[]}')], "nor decide about others": [hello, frame(1, '{"t":"grant","id":1,"right":"run","on":true}')], "nor suggest a look": [hello, frame(1, '{"t":"dress","look":""}')], "nor say what comes next": [hello, frame(1, '{"t":"queue","names":["x"]}')], "nor lock the room": [hello, frame(1, '{"t":"house","mesh":false,"locked":true}')], "nor show anybody out": [hello, frame(1, '{"t":"remove","id":1}')], "nor say anything without a name": [frame(1, '{"t":"ping","c":1}')],
  "bytes that are no text": [hello, frame(1, [0xff, 0xfe, 0x80])], "text that is no JSON": [hello, frame(1, "{{{{")], "very deep JSON": [hello, frame(1, "[".repeat(30000))],
  "numbers out of range": [hello, frame(1, '{"t":"need","n":99999999999999999999999,"parts":[]}')], "negative numbers": [hello, frame(1, '{"t":"need","n":-1,"parts":[-5]}')],
  "a message far too long": [hello, frame(1, "x", { length: 2 ** 40 })], "the longest length there is": [hello, frame(1, "x", { length: Number.MAX_SAFE_INTEGER })], "an unmasked message": [hello, frame(1, "{}", { mask: false })], "half a message": [hello, frame(1, "{", { fin: false })], "a binary message": [hello, frame(2, "abc")],
  "too many at once": [hello, ...Array(400).fill(frame(1, '{"t":"ping","c":1}'))],
})) check("cut off: " + what, (await socket(PORT, path, frames, 300)).cut);
const odd = await socket(PORT, path, [hello, ...['{"t":"state","epoch":0,"have":[18446744073709551615],"links":[1,1,99,18446744073709551615],"ready":true,"behind":18446744073709551615}', '{"t":"need","n":18446744073709551615,"parts":[18446744073709551615]}', '{"t":"need","n":0,"parts":[18446744073709551615,0,0]}', '{"t":"signal","to":18446744073709551615,"data":"x"}', '{"t":"sharing","gives":true,"lines":false,"limit":18446744073709551615}', '{"t":"watch","on":true}', '{"t":"state","epoch":0,"gauge":{"id":9,"ahead":18446744073709551615,"trip":18446744073709551615}}', '{"t":"ping","c":1e308}', '{"t":"subs","n":18446744073709551615}', '{"t":"chat","text":"\\u0000\\u202e \\ud83d\\ude00"}', '{"t":"chat","text":"' + "é".repeat(9000) + '"}', '{"t":"ping","c":7}'].map(m => frame(1, m))]);
const begin = await socket(PORT, path, [hello, ...["play", "pause", "play"].map(t => frame(1, `{"t":"${t}"}`))]);
check("a friend cannot begin the film", !begin.cut && !begin.text.includes('"wanted":true'));
const presses = await socket(PORT, path, [hello, ...['{"t":"seek","pos":1000}', '{"t":"stop"}', '{"t":"audio","n":0}', '{"t":"quality","kbits":1200}', '{"t":"next"}'].map(m => frame(1, m)), frame(1, '{"t":"ping","c":8}')]);
check("buttons a friend has no right to do nothing", !presses.cut && presses.text.includes('"c":8') && !/"t":"next"|"pos":1000|"t":"picture","kbits":1200/.test(presses.text));
check("odd but well-formed numbers do no harm", !odd.cut && odd.text.includes('"c":7'));
const hostSays = async (what, ...m) => { const r = await socket(HOST, mine.pathname, [hello, ...m.map(x => frame(1, JSON.stringify(x)))], 900); check(what, !r.cut && kinode.process.exitCode === null); return r.text; };
check("a film may not be a trick for FFmpeg", /did not open/.test(await hostSays("odd films are survived", { t: "open", src: "concat:/etc/passwd" }, { t: "open", src: "http://127.0.0.1:1/x\r\nA: b" }, { t: "stop" }, { t: "play" }, { t: "seek", pos: 5 }, { t: "audio", n: 9 }, { t: "quality", kbits: 1e15 }, { t: "quality", kbits: 0 }, { t: "queue", names: Array(500).fill("x".repeat(5000).slice(0, 20)) }, { t: "next" }, { t: "grant", id: 1e15, right: "run", on: true }, { t: "links", links: [{ lang: "en", url: "file:///etc/passwd" }] })));
await hostSays("odd settings are survived", { t: "settings", settings: { addons: ["file:///etc", "https://ok.test/manifest.json"], upload: 0, quality: 1e15, helpers: ["nonsense", "turn:", "stun:a b", ""], address: "\u202e" } }, { t: "look", dir: "/root" }, { t: "look", dir: "../.." });
check("jumps beyond the end stay in the film", !(await socket(HOST, mine.pathname, [hello, frame(1, '{"t":"seek","pos":18446744073709551615}'), frame(1, '{"t":"play"}'), frame(1, '{"t":"seek","pos":0}')])).cut);
await Promise.all(Array.from({ length: 300 }, (_, i) => raw(i % 2 ? PORT : HOST, randomBytes(1 + (i * 97) % 30000), 400)));
await Promise.all(Array.from({ length: 200 }, () => raw(PORT, "GET / HT", 600)));
check("noise and a crowd at the door are survived", status(await get(PORT, path)) === "200" && kinode.process.exitCode === null);
check("Ctrl-C ends it cleanly and takes the pieces away", await kinode.end());
finish();
