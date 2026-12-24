// The subtitles' looks, used as a viewer would: fonts by link, moving, colours, and what is kept.
//   node tools/looks.mjs            makes its own short film; asks the real Google Fonts
// FIREFOX (its path) can be set to use that, besides what tools/rig.mjs names.
import { writeFileSync } from "node:fs";
import { browse, check, errors, ffmpeg, finish, folder, invitation, port, shot, sit as seat, start, until, wait } from "./rig.mjs";

const dir = folder("looks"), clip = dir + "/film.mkv";
writeFileSync(dir + "/a.srt", "1\n00:00:00,500 --> 00:00:20,000\nI told you <i>never</i> to come back here,\nand yet here you are.\n\n2\n00:00:20,000 --> 00:00:21,000\nGone soon.\n\n3\n00:00:25,000 --> 00:00:39,000\nأين كنت؟ <b>& more</b>\n");
ffmpeg("-f", "lavfi", "-i", "gradients=s=1920x804:r=24:d=40:c0=0x20485c:c1=0xc98b4a:x0=0:y0=0:x1=1900:y1=800", "-f", "lavfi", "-i", "sine=d=40", "-i", dir + "/a.srt", "-map", "0", "-map", "1", "-map", "2", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-c:s", "srt", "-metadata:s:s:0", "language=eng", clip);
const server = await start(dir, port(8770), [clip, "--address", "127.0.0.1"]), browser = await browse({ firefox: true });
const minds = m => /Content.Security.Policy/.test(m.text()) && !m.text().includes("Nosuchfont");
const sit = async (name, url) => { const page = await seat(browser, name, url, { height: 720, minds }); await until(page, () => kinode.film.subs.length); return page; };
const value = (page, id, v) => page.evaluate((id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event(e.tagName === "SELECT" ? "change" : "input", { bubbles: true })); }, id, v);
const look = page => page.evaluate(() => { const b = document.querySelector("#said"), c = getComputedStyle(b), r = b.getBoundingClientRect(); return { text: b.innerText, html: b.innerHTML, font: c.fontFamily, weight: c.fontWeight, size: parseFloat(c.fontSize), color: c.color, edge: c.textShadow, box: b.firstChild && getComputedStyle(b.firstChild).backgroundColor, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
const hint = page => page.waitForFunction(() => { const t = document.querySelector("#font-hint").textContent; return t && t !== "Fetching…" && t; }, { timeout: 15000 }).then(h => h.jsonValue());
const wears = (page, name) => page.evaluate(n => document.fonts.load(`20px "${n}"`).then(f => f.length > 0 && f.every(x => x.status === "loaded")), name);

try {
  const host = await sit("Host", server.url);
  const friend = await sit("Ada", invitation(await host.evaluate(() => kinode.me.invite)));
  const read = await host.evaluate(async () => {
    const { families } = await import(location.href + "looks.js"), n = t => families(t).map(f => f.name + (f.spec && ":" + f.spec)).join("|");
    return [n("https://fonts.google.com/specimen/Roboto+Slab?query=slab"), n("fonts.google.com/noto/specimen/Noto+Sans+JP/about"), n("https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;1,700&family=Lobster&display=swap"),
      n('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@900&amp;display=swap" rel="stylesheet">'), n("https://fonts.google.com/share?selection.family=Bitter:wght@400|Lora"), n("@import url('https://fonts.googleapis.com/css?family=Oswald:400,700');"), n("Bebas Neue"), n("https://example.com/specimen/Bad"), n('x"; } body { color: red')];
  });
  check("links are read", JSON.stringify(read) === JSON.stringify(["Roboto Slab", "Noto Sans JP", "Open Sans:ital,wght@0,400;1,700|Lobster", "Inter:wght@900", "Bitter:wght@400|Lora", "Oswald", "Bebas Neue", "", ""]), read);

  for (const p of [host, friend]) await p.evaluate(() => { document.querySelector("#tracks-open").click(); document.querySelectorAll("#subs button")[1].click(); });
  await shot(host, "tracks");
  await friend.evaluate(() => document.querySelector("#tracks").close());
  await host.click("#looks-open");
  check("a sample shows before any line", (await look(host)).text.startsWith("This is how"), await look(host));
  await shot(host, "sample");
  await host.evaluate(() => { document.querySelector("#looks-close").click(); document.querySelector("#play").click(); });
  await friend.waitForFunction(() => document.querySelector("#said").innerText.includes("never"), { timeout: 20000 });
  await friend.mouse.move(600, 200); await friend.mouse.move(620, 210); await wait(500);
  let l = await look(friend);
  check("lines and slants are drawn", l.text === "I told you never to come back here,\nand yet here you are." && l.html.includes("<i>never</i>"), l);
  check("they keep off the controls", l.bottom < await friend.evaluate(() => document.querySelector("#play").getBoundingClientRect().top || document.querySelector("#mute").getBoundingClientRect().top), l);
  await shot(friend, "usual");
  const low = l.bottom;
  await friend.waitForFunction(() => document.body.classList.contains("idle"), { timeout: 6000 }); await wait(400);
  check("and sink when those are gone", (await look(friend)).bottom > low + 40, await look(friend));

  await host.evaluate(() => document.querySelector("#play").click());
  await friend.evaluate(() => { document.querySelector("#tracks-open").click(); document.querySelector("#looks-open").click(); });
  await friend.type("#font-link", "https://fonts.google.com/specimen/Lobster"); await friend.click("#font-add button");
  check("a font with one weight comes", await hint(friend) === "Lobster added." && await wears(friend, "Lobster") && (await look(friend)).font.includes("Lobster"), await friend.evaluate(() => document.querySelector("#font-hint").textContent));
  await friend.evaluate(() => { const d = new DataTransfer(); d.setData("text/uri-list", "https://fonts.google.com/specimen/Bitter"); document.querySelector("#film").dispatchEvent(new DragEvent("drop", { dataTransfer: d, bubbles: true, cancelable: true })); });
  await friend.waitForFunction(() => document.querySelector("#font-hint").textContent === "Bitter added.", { timeout: 15000 });
  check("a dropped link too, with weights", await wears(friend, "Bitter") && await friend.evaluate(() => [...document.querySelector("#look-weight").options].map(o => o.text).join()) === "Regular,Bold");
  await friend.type("#font-link", "Nosuchfontatall"); await friend.click("#font-add button");
  check("an unknown one is refused kindly", (await friend.waitForFunction(() => document.querySelector("#font-hint").textContent.startsWith("Google Fonts gave no")).then(() => true, () => false)) && (await look(friend)).font.includes("Bitter"));

  await value(friend, "look-weight", "700"); await value(friend, "look-size", "1.5"); await value(friend, "look-box-opacity", "0");
  await friend.evaluate(() => { document.querySelectorAll("#look-colors button")[1].click(); document.querySelector('#look-edge [value="outline"]').click(); });
  l = await look(friend);
  check("size, weight, colour, edge and box follow", l.weight === "700" && Math.abs(l.size - 1.5 * 0.052 * 720) < 1 && l.color === "rgb(255, 225, 77)" && l.edge.split("rgb").length > 30 && l.box.endsWith(", 0)"), l);
  await shot(friend, "styled");
  const from = await look(friend), at = [(from.left + from.right) / 2, (from.top + from.bottom) / 2];
  await friend.mouse.move(...at); await friend.mouse.down(); await friend.mouse.move(at[0] - 60, at[1] - 300, { steps: 6 }); await friend.mouse.up();
  const to = await look(friend);
  check("dragging moves them with the pointer", Math.abs(to.left - from.left + 60) < 3 && Math.abs(to.top - from.top + 300) < 6, [from, to]);
  await shot(friend, "moved");
  await friend.setViewport({ width: 390, height: 844 }); await wait(300); await shot(friend, "phone");
  await friend.evaluate(() => document.querySelector("#looks-close").click()); await value(friend, "look-y", "100"); await wait(400); l = await look(friend);
  check("on an upright phone they stay near the picture", l.left >= 0 && l.right <= 390 && l.top > 480 && l.bottom < 700, l);
  await shot(friend, "phone-film");
  await friend.setViewport({ width: 1280, height: 720 });
  await friend.reload(); await friend.waitForFunction(() => window.kinode?.looks); await wait(1500);
  l = await friend.evaluate(() => ({ ...kinode.looks.now, sheets: [...document.querySelectorAll("link")].map(x => x.href).filter(h => h.includes("google")).length }));
  check("all is kept for next time, and only the font in use fetched", l.font === "Bitter" && l.weight === 700 && l.color === "#ffe14d" && l.y === 100 && l.sheets === 1, l);
  check("the host's own look is untouched", (await look(host)).font.includes("Kinky"));
  await host.evaluate(() => { const e = document.querySelector("#seek"); e.value = 26; e.dispatchEvent(new Event("change")); });
  check("a jump shows the line that belongs there", await host.waitForFunction(() => document.querySelector("#said").innerText === "أين كنت؟ & more", { timeout: 15000 }).then(() => true, () => false), await host.evaluate(() => ({ at: document.querySelector("video").currentTime, seeking: document.querySelector("video").seeking, ready: document.querySelector("video").readyState, play: kinode.play, cues: [...kinode.subs.track.cues].map(c => [c.startTime, c.endTime, c.text]), active: kinode.subs.track.activeCues.length, said: document.querySelector("#said").innerText })));
  // The host's look for the room.
  const button = (page, sel) => page.evaluate(s => document.querySelector(s).click(), sel), offered = page => page.evaluate(() => !document.querySelector("#offer").hidden && document.querySelector("#offer span").textContent);
  await friend.type("#name", " "); await friend.click("#door button"); await friend.waitForFunction(() => window.kinode?.me && kinode.film.subs.length && kinode.subs.on);
  check("nothing is suggested unasked", !(await offered(friend)));
  await host.evaluate(() => { kinode.looks.show(true); }); await host.type("#font-link", "Lobster"); await host.click("#font-add button"); await hint(host);
  await value(host, "look-color", "#00ff00"); await button(host, "#look-offer");
  check("a friend is asked about the host's look", await until(friend, () => /font Lobster from Google/.test(document.querySelector("#offer span").textContent) && !document.querySelector("#offer").hidden) && (await look(friend)).font.includes("Bitter"), await offered(friend));
  await shot(friend, "offer"); await shot(host, "suggest");
  await button(friend, "#offer button");
  check("and takes it", await until(friend, () => /Lobster/.test(getComputedStyle(document.querySelector("#said")).fontFamily) && getComputedStyle(document.querySelector("#said")).color === "rgb(0, 255, 0)") && await wears(friend, "Lobster") && !(await offered(friend)), await look(friend));
  await value(host, "look-size", "2");
  check("changes follow", await until(friend, () => kinode.looks.now.size === 2));
  await friend.evaluate(() => kinode.looks.show(true)); await shot(friend, "whose");
  await button(friend, '#look-whose [value="own"]');
  check("their own is still there", (await look(friend)).font.includes("Bitter") && await friend.evaluate(() => kinode.looks.now.color === "#ffe14d"), await look(friend));
  await button(friend, '#look-whose [value="room"]'); await value(friend, "look-x", "30");
  l = await friend.evaluate(() => ({ now: kinode.looks.now, follow: kinode.looks.follow }));
  check("changing the host's look makes it their own", l.now.x === 30 && l.now.font === "Lobster" && !l.follow && (await host.evaluate(() => kinode.looks.now.x)) === 50, l);
  await button(friend, '#look-whose [value="room"]'); await button(host, "#look-offer");
  check("taken back, everybody has their own", await until(friend, () => !kinode.looks.room && kinode.looks.now.x === 30));
  await host.evaluate(() => kinode.ws.send(JSON.stringify({ t: "dress", look: JSON.stringify({ look: { font: '"; x', color: "url(x)", size: 1e9, y: "no", edge: 5 }, font: { name: "a{}", spec: "z" } }) })));
  check("nonsense does no harm", await until(friend, () => kinode.looks.room) && await friend.evaluate(() => { const r = kinode.looks.room; return r.look.font === "kinode" && r.look.color === "#ffffff" && r.look.size === 2.5 && r.look.y === 100 && r.look.edge === "none" && r.font === null; }), await friend.evaluate(() => kinode.looks.room));
  check("no errors in the pages", !errors.length, errors);
} catch (e) { check("the script went to its end", false, [e.message, ...errors]); }
await browser.close(); await server.end(); finish();
