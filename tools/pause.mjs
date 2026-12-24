// Who may pause, and what happens when somebody may not.
//   node tools/pause.mjs            makes its own short film
import { all, allow, browse, check, errors, film, finish, folder, invitation, port, shot, sit as seat, start, until, wait } from "./rig.mjs";

const dir = folder("pause"), clip = dir + "/film.mkv";
film(clip, 90, { picture: "gradients=s=1280x720:r=24" });
const server = await start(dir, port(8880), [clip, "--address", "127.0.0.1"]), browser = await browse(), sit = (name, url) => seat(browser, name, url);
const button = page => page.evaluate(() => ({ hidden: document.querySelector("#play").hidden, label: document.querySelector("#play").getAttribute("aria-label") }));
const press = page => page.evaluate(() => document.querySelector("#play").click());
const note = text => [t => document.querySelector("#note").textContent === t && !document.querySelector("#note").hidden, text];

try {
  const host = await sit("Host", server.url);
  const link = invitation(await host.evaluate(() => kinode.me.invite));
  const ada = await sit("Ada", link), bo = await sit("Bo", link), everyone = [host, ada, bo];
  await until(ada, () => kinode.film.show);
  check("before the film a friend has no play button", (await button(ada)).hidden);
  await ada.keyboard.press("Space"); await wait(300);
  check("nor does a key begin it", !(await host.evaluate(() => kinode.play.wanted)));
  await press(host);
  check("the film runs", await all(everyone, () => kinode.play.running));
  check("now the friend has a pause button", await until(ada, () => !document.querySelector("#play").hidden) && (await button(ada)).label === "Pause", await button(ada));
  await wait(1500);
  await ada.mouse.move(600, 300); await ada.mouse.move(620, 300); await wait(400);
  const t = Date.now(); await ada.click("#play");
  check("which stops it for everybody", await all(everyone, () => !kinode.play.wanted && document.querySelector("video").paused));
  console.log(`      within ${Date.now() - t} ms`);
  check("and all see who did", await until(host, ...note("Ada paused")) && await until(bo, ...note("Ada paused")) && await until(ada, ...note("Paused")));
  await shot(host, "paused");
  await bo.keyboard.press("Space");
  check("another friend can go on", await all(everyone, () => kinode.play.running));
  await bo.evaluate(() => document.querySelector("#film").click()); await wait(400);
  check("a friend's click on the picture does nothing", await host.evaluate(() => kinode.play.running));

  await host.evaluate(() => { document.querySelector("#circle-open").click(); });
  await until(host, () => document.querySelectorAll("#friends li").length === 2);
  await allow(host, "Ada", "pause");
  check("switched off for one, the button asks", await until(ada, () => document.querySelector("#play").getAttribute("aria-label") === "Ask for a pause") && (await button(bo)).label === "Pause");
  await ada.mouse.move(600, 300); await press(ada);
  check("the host sees the question", await until(host, () => !document.querySelector("#asks").hidden && document.querySelector("#asks span").textContent === "Ada asks for a pause"));
  check("Ada is told, and the film runs on", await until(ada, () => /has been asked/.test(document.querySelector("#trouble").textContent)) && await host.evaluate(() => kinode.play.running));
  await shot(host, "asks"); await shot(ada, "asking");
  await host.click("#asks button");
  check("one click grants it", await all(everyone, () => !kinode.play.wanted) && await host.evaluate(() => document.querySelector("#asks").hidden));
  check("Ada cannot go on by herself then", await until(ada, () => document.querySelector("#play").hidden));
  await host.evaluate(() => document.querySelector("#house-pause").click());
  await press(host);
  check("switched off for all, everybody asks", await all([ada, bo], () => document.querySelector("#play").getAttribute("aria-label") === "Ask for a pause" && !document.querySelector("#play").hidden));
  await host.evaluate(() => document.querySelector("#house-pause").click());
  check("back on, Bo may again and Ada still not", await until(bo, () => document.querySelector("#play").getAttribute("aria-label") === "Pause") && (await button(ada)).label === "Ask for a pause");

  await bo.mouse.move(500, 300); await bo.mouse.move(520, 300);
  check("the hint for the chat is there", await bo.evaluate(() => { const k = document.querySelector("#talk-open .key"); return k.innerText === "T to chat" && k.getBoundingClientRect().width > 0; }));
  await shot(bo, "hint");
  await bo.keyboard.press("t"); await bo.keyboard.type("hi there"); await bo.keyboard.press("Enter");
  check("and T does write", await until(host, () => document.querySelector("#talk").innerText.includes("hi there")), await host.evaluate(() => document.querySelector("#talk").innerText));
  await bo.setViewport({ width: 390, height: 844 }); await wait(300);
  check("on a phone there is none, and all buttons fit", await bo.evaluate(() => document.querySelector("#talk-open .key").getBoundingClientRect().width === 0 && document.querySelector("#full").getBoundingClientRect().right <= 390));
  await host.evaluate(() => document.querySelector("#circle-close").click()); await host.setViewport({ width: 390, height: 844 }); await wait(300);
  check("nor do the host's stick out", await host.evaluate(() => document.querySelector("#full").getBoundingClientRect().right <= 390));
  await host.mouse.move(100, 200); await host.mouse.move(120, 200); await wait(400); await shot(host, "pause-phone");
  check("no errors in the pages", !errors.length, errors);
} catch (e) { check("the script went to its end", false, [e.message, ...errors]); }
await browser.close(); await server.end(); finish();
