// What clicks, taps and keys do in the player: away with what is open first, and only then pause.
//   node tools/clicks.mjs           makes its own short film
import { all, browse, check, enter, errors, film, finish, folder, invitation, port, shot, sit as seat, start, until, wait } from "./rig.mjs";

const dir = folder("clicks"), clip = dir + "/film.mkv";
film(clip, 120, { picture: "gradients=s=1280x720:r=24" });
const server = await start(dir, port(8884), [clip, "--address", "127.0.0.1"]), browser = await browse();
const count = () => { window.said = []; const send = WebSocket.prototype.send; WebSocket.prototype.send = function (m) { if (typeof m === "string" && /"t":"(play|pause|seek)"/.test(m)) said.push(JSON.parse(m).t); return send.call(this, m); }; };
const sit = (name, url) => seat(browser, name, url, { before: count });

try {
  const host = await sit("Host", server.url), ada = await sit("Ada", invitation(await host.evaluate(() => kinode.me.invite)));
  const mouse = async (sel, page = host) => { await page.mouse.move(500, 300); await page.mouse.move(520, 310); await page.click(sel); };
  const middle = async (page = host, count = 1) => { await page.mouse.click(520, 310, { count }); await wait(450); };
  const said = async (page = host) => page.evaluate(() => said.splice(0).join());
  const open = (page = host) => page.evaluate(() => ["write", "circle", "looks", "library"].filter(id => !document.getElementById(id).hidden).concat(["card", "tracks", "stop"].filter(id => document.getElementById(id).open)).join());
  const runs = () => host.evaluate(() => kinode.play.wanted);
  const shut = async (what, page = host) => { const o = await open(page), s = await said(page); check(what, !o && !s && await runs(), [o, s]); };

  await until(host, () => kinode.film.show);
  await mouse("#play");
  check("the film runs", await all([host, ada], () => kinode.play.running)); await said();

  await host.keyboard.press("t"); await host.keyboard.type("half a li"); await middle();
  await shut("a click on the film closes the chat and does not pause");
  await host.keyboard.press("t");
  check("what was half written is still there", await host.evaluate(() => document.querySelector("#words").value === "half a li" && document.activeElement.id === "words"));
  await host.keyboard.press("Escape"); await shut("Escape closes the chat too");
  await mouse("#talk-open"); await mouse("#mute");
  check("the mouse on another button leaves the writing alone", await host.evaluate(() => document.activeElement.id === "words"));
  await mouse("#mute"); await middle(); await shut("and a click puts it away");
  await middle();
  check("the next click pauses", await said() === "pause" && !(await runs()));
  await until(ada, () => document.querySelector("#note").textContent === "Host paused");
  await middle(); check("and one more goes on", await said() === "play" && await runs());

  await mouse("#circle-open"); check("the room is open", await open() === "circle"); await middle(); await shut("a click on the film closes the room");
  await mouse("#circle-open"); await host.keyboard.press("t"); await middle(); await shut("or the room and the chat at once");
  await mouse("#circle-open"); await mouse("#house-lock"); await host.keyboard.press("Escape"); await wait(100); await host.keyboard.press("Space"); await wait(300);
  check("after Escape the space bar is the film's again", await said() === "pause" && !(await open()));
  await host.keyboard.press("Space"); await wait(300); await said();

  await mouse("#tracks-open"); await host.mouse.click(30, 300); await wait(300); await shut("a click beside the subtitles' menu closes it");
  await mouse("#invite");
  const link = await (await host.$("#link")).boundingBox();
  await host.mouse.move(link.x + 60, link.y + 10); await host.mouse.down(); await host.mouse.move(20, link.y + 10, { steps: 4 }); await host.mouse.up();
  check("marking the link past the card's edge does not close it", await open() === "card");
  await host.mouse.click(30, 300); await wait(300); await shut("a click beside it does");
  await mouse("#tracks-open"); await host.click("#looks-open");
  check("the looks are open", await open() === "looks");
  await host.mouse.move(300, 200); await host.mouse.down(); await host.mouse.move(420, 260, { steps: 4 }); await host.mouse.up();
  check("a drag that missed the lines leaves them open", await open() === "looks");
  await middle(); await shut("a click closes them");
  await mouse("#shelves"); check("the films are open", await open() === "library"); await host.keyboard.press("Escape"); await shut("Escape goes back to the film");

  await mouse("#mute"); await host.keyboard.press("Space"); await wait(300);
  check("after a button by mouse the space bar still pauses", await said() === "pause" && await host.evaluate(() => document.querySelector("video").muted));
  await mouse("#volume"); await host.keyboard.press("Space"); await wait(300); check("after the volume too", await said() === "play");
  await host.focus("#mute"); await host.keyboard.press("Space"); await wait(300);
  check("but a button reached by keys is pressed by them", !(await said()) && await host.evaluate(() => document.activeElement.blur() || document.querySelector("video").muted));

  await middle(host, 2); await wait(300);
  check("two clicks are full screen, without a pause", await host.evaluate(() => !!document.fullscreenElement) && !(await said()));
  await middle(host, 2); await wait(300); check("and back", await host.evaluate(() => !document.fullscreenElement) && !(await said()));
  await host.mouse.click(520, 310); await wait(330); await host.mouse.click(520, 310, { clickCount: 2 }); await wait(300);
  const slow = await said(); check("two slow ones go on again by themselves", slow === "pause,play" && await runs(), slow);
  if (await host.evaluate(() => !!document.fullscreenElement)) { await host.evaluate(() => document.exitFullscreen()); await wait(300); }

  await mouse("#talk-open", ada); await middle(ada); await shut("a friend's chat closes the same way", ada);
  await middle(ada); await shut("and a friend without the right pauses nothing with a click", ada);

  await host.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true }); await enter(host, "Host"); // this loaded the page anew
  await until(host, () => kinode.play?.running && !document.querySelector("video").paused);
  const idle = () => host.evaluate(() => document.body.classList.contains("idle")), tap = async (x, y) => { await host.touchscreen.tap(x, y); await wait(400); };
  await until(host, () => document.body.classList.contains("idle")); await said();
  await tap(200, 300); check("a finger brings the buttons", !(await idle())); await shot(host, "finger");
  await tap(200, 300); check("and sends them away", await idle()); check("without a pause", !(await said()));
  const at = await (await host.$("#play")).boundingBox();
  await tap(at.x + at.width / 2, at.y + at.height / 2); check("on a hidden button it only shows them", !(await idle()) && !(await said()));
  await tap(at.x + at.width / 2, at.y + at.height / 2); check("and then presses it", await said() === "pause");
  await tap(at.x + at.width / 2, at.y + at.height / 2); await said();
  await host.touchscreen.tap(...Object.values(await host.evaluate(() => { const b = document.querySelector("#talk-open").getBoundingClientRect(); return { x: b.x + 9, y: b.y + 9 }; }))); await wait(300);
  check("the chat opens", await open() === "write"); await tap(200, 200); await shut("and a tap on the film closes it");
  check("no errors in the pages", !errors.length, errors);
} catch (e) { check("the script went to its end", false, [e.stack, ...errors]); }
await browser.close(); await server.end(); finish();
