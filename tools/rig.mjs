// What the scripts in here share: a kinode of their own, a browser, and viewers who take their seats in it.
//
// The browser needs puppeteer-core outside this folder, as Blood reads no node_modules in here:
//   npm install --prefix ~/.cache/kinode-tools puppeteer-core
//
// These can be set in the environment:
//   KINODE   another program than build/kinode
//   PORT     where to listen; each script takes the port after it too, and says so if it wants more
//   SHOTS    a folder for pictures of the pages
//   CHROME   a browser other than the installed Chrome
//   FIREFOX  use this Firefox instead, where the script says it can
import { spawn, execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

export const WINDOWS = process.platform === "win32";
export const PROGRAM = process.env.KINODE || fileURLToPath(new URL("../build/kinode" + (WINDOWS ? ".exe" : ""), import.meta.url));
export const port = usual => +(process.env.PORT || usual);
export const wait = ms => new Promise(r => setTimeout(r, ms));

let bad = 0;
export const check = (what, ok, seen) => { if (!ok) bad++; console.log(ok ? "ok   " : "WRONG", what, ok || seen === undefined ? "" : JSON.stringify(seen)); return !!ok; };
export const finish = () => { console.log(bad ? `${bad} went wrong` : "all well"); process.exit(bad ? 1 : 0); };

export const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
// A film of `seconds` with a tone, made of what FFmpeg has by itself.
export const film = (path, seconds, { picture = "testsrc2=s=1280x720:r=24", more = [] } = {}) => ffmpeg("-f", "lavfi", "-i", `${picture}:d=${seconds}`, "-f", "lavfi", "-i", `sine=d=${seconds}`, "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", ...more, path);

// A folder that is gone when the script is, however it ends.
export function folder(name) {
  const dir = mkdtempSync(`${tmpdir()}/kinode-${name}-`);
  process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// On Windows only who shares a program's console can press Ctrl-C there.
const ctrlC = pid => execFileSync("powershell", ["-NoProfile", "-Command", `$k = Add-Type -PassThru -Name K -MemberDefinition '
  [DllImport("kernel32")] public static extern bool FreeConsole();
  [DllImport("kernel32")] public static extern bool AttachConsole(uint pid);
  [DllImport("kernel32")] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
  [DllImport("kernel32")] public static extern bool GenerateConsoleCtrlEvent(uint what, uint group);'
  $null = $k::FreeConsole(); $there = $k::AttachConsole(${pid}); $null = $k::SetConsoleCtrlHandler([IntPtr]::Zero, $true)
  if (-not ($there -and $k::GenerateConsoleCtrlEvent(0, 0))) { exit 1 }`], { windowsHide: true });

// Starts kinode with settings and pieces in `dir`. It knows no STUN servers unless `settings` name some, so nothing leaves this
// computer. `ffmpeg` is a shell script to run in place of FFmpeg, where $D is `dir` and $REAL the real one; not on Windows.
export async function start(dir, on, args = [], { settings = {}, ffmpeg } = {}) {
  mkdirSync(dir + "/config/kinode", { recursive: true });
  const kept = dir + "/config/kinode/settings.json";
  if (!existsSync(kept)) writeFileSync(kept, JSON.stringify({ helpers: [], ...settings }));
  const env = { ...process.env, XDG_CONFIG_HOME: dir + "/config", XDG_CACHE_HOME: dir };
  if (ffmpeg) {
    const real = execFileSync("sh", ["-c", "command -v ffmpeg"], { encoding: "utf8" }).trim();
    mkdirSync(dir + "/bin", { recursive: true });
    writeFileSync(dir + "/bin/ffmpeg", `#!/bin/bash\nD='${dir}'; REAL='${real}'\necho "$*" >> "$D/calls"\n${ffmpeg}\n`, { mode: 0o755 });
    env.PATH = `${dir}/bin:${env.PATH}`;
  }
  const p = spawn(PROGRAM, [...args, "--quiet", "--port", on], { env, windowsHide: true }), k = { process: p, dir, port: on, said: "", complaints: "" };
  p.stdout.on("data", d => (k.said += d));
  p.stderr.on("data", d => { k.complaints += d; console.log("kinode: " + d); });
  process.on("exit", () => p.exitCode === null && p.kill("SIGKILL"));
  for (let i = 0; i < 100 && !/http\S+/.test(k.said) && p.exitCode === null; i++) await wait(50);
  k.url = k.said.match(/http\S+/)?.[0];
  if (!k.url) throw Error("kinode did not start");
  // How FFmpeg was called so far.
  k.calls = () => existsSync(dir + "/calls") ? readFileSync(dir + "/calls", "utf8").trim().split("\n") : [];
  // Ctrl-C. Whether it then ended as it should, with no pieces left behind.
  k.end = async () => {
    if (WINDOWS) ctrlC(p.pid); else p.kill("SIGINT");
    for (let i = 0; i < 100 && p.exitCode === null && p.signalCode === null; i++) await wait(50);
    return p.exitCode === 0 && readdirSync(dir + "/kinode").length === 0;
  };
  return k;
}

// A page without a browser: says what it is told to and keeps what it hears.
export async function line(url, name, key = name) {
  const ws = new WebSocket(url.replace("http", "ws") + "ws", { headers: { Origin: new URL(url).origin } }), got = [];
  ws.onmessage = e => typeof e.data === "string" && got.push(JSON.parse(e.data));
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(Error("no line to " + url)); });
  const say = m => ws.send(JSON.stringify(m));
  say({ t: "hello", name, key });
  // The first message that fits, also one that came before.
  const heard = async (f, ms = 15000) => { for (let i = 0; i <= ms / 25; i++) { const m = got.find(f); if (m) return m; await wait(25); } };
  return { ws, got, say, heard, last: t => got.findLast(m => m.t === t) };
}

export const invitation = (v, name = v.address) => `http://${name}:${v.port}${v.path}`;

// `film.test` leads to this computer. A page there is no "secure context", just as for friends who come over plain http.
export function browse({ firefox = false } = {}) {
  const puppeteer = createRequire(homedir() + "/.cache/kinode-tools/")("puppeteer-core");
  if (firefox && process.env.FIREFOX) return puppeteer.launch({ browser: "firefox", executablePath: process.env.FIREFOX, extraPrefsFirefox: { "media.autoplay.default": 0, "media.volume_scale": "0" }, headless: true });
  return puppeteer.launch({ executablePath: process.env.CHROME || (WINDOWS ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "/usr/bin/google-chrome-stable"), headless: true, args: ["--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--host-resolver-rules=MAP film.test 127.0.0.1", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=WebRtcHideLocalIpsWithMdns"] });
}

// Errors in any page, for a check at the end.
export const errors = [];
// Fills in the name and goes in, and waits for a seat or a refusal.
export async function enter(page, name) {
  await page.evaluate(n => { document.querySelector("#name").value = n; }, name);
  await page.click("#door button");
  await page.waitForFunction(() => window.kinode?.me || document.body.classList.contains("shut"), { polling: 50 });
}
// A viewer in a browser of their own. `before` runs in the page before kinode's own code, with `given`.
export async function sit(browser, name, url, { width = 1280, height = 800, before, given, minds = m => ["error", "warn"].includes(m.type()) } = {}) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width, height });
  page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
  page.on("console", m => { if (minds(m)) errors.push(`${name}: ${m.text()}`); });
  if (before) await page.evaluateOnNewDocument(before, given);
  await page.goto(url);
  await enter(page, name);
  return page;
}

// Whether `f` comes true in the page in time.
export const until = (page, f, ...a) => page.waitForFunction(f, { timeout: 15000, polling: 50 }, ...a).then(() => true, () => false);
export const all = (pages, f, ...a) => Promise.all(pages.map(p => until(p, f, ...a))).then(r => r.every(Boolean));
// The buttons hide while the film runs, so not with the mouse.
export const tap = (page, sel) => page.evaluate(s => document.querySelector(s).click(), sel);
// The button that says `text`, once there is one to be seen.
export async function press(page, text, within = "body") {
  const there = await until(page, (t, w) => [...document.querySelectorAll(`${w} button`)].some(b => b.textContent.includes(t) && b.offsetParent && !b.disabled), text, within);
  if (!there) throw Error(`no button "${text}" in ${within}`);
  await page.evaluate((t, w) => [...document.querySelectorAll(`${w} button`)].find(b => b.textContent.includes(t) && b.offsetParent && !b.disabled).click(), text, within);
}
export const seek = (page, s) => page.evaluate(s => { const e = document.querySelector("#seek"); e.value = s; e.dispatchEvent(new Event("change")); }, s);
// Something in the card of one friend in the sidebar, and one of the switches there.
export const card = (page, name, sel) => page.evaluate((n, s) => [...document.querySelectorAll("#friends li")].find(l => l.querySelector("b").textContent === n).querySelector(s).click(), name, sel);
export const allow = (page, name, right) => card(page, name, `[data-right=${right}]`);

export async function shot(page, name) {
  if (!process.env.SHOTS) return;
  mkdirSync(process.env.SHOTS, { recursive: true });
  await page.bringToFront(); await wait(350);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

// Serves the file as addons' servers do, with ranges.
export function serve(path, q, r) {
  const size = statSync(path).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ""), from = m ? +m[1] : 0, to = m?.[2] ? +m[2] : size - 1;
  r.writeHead(m ? 206 : 200, { "content-length": to - from + 1, "accept-ranges": "bytes", ...(m && { "content-range": `bytes ${from}-${to}/${size}` }) });
  createReadStream(path, { start: from, end: to }).pipe(r).on("error", () => {});
}
