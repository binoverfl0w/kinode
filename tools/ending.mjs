// How a film ends early, with the room staying; and how a show ends: by the host's button, not by a closed tab or a friend, and by itself once everybody has left.
//   node tools/ending.mjs           makes its own short film
import { readdirSync } from "node:fs";
import { all, browse, check, errors, film, finish, folder, invitation, port, press, shot, sit as seat, start, tap, until, wait } from "./rig.mjs";

const PORT = port(8940), dir = folder("ending"), clip = dir + "/film.mkv";
film(clip, 60);
const browser = await browse(), sit = (name, url) => seat(browser, name, url);
const over = async k => { for (let i = 0; i < 60 && k.process.exitCode === null; i++) await wait(50); return k.process.exitCode === 0 && readdirSync(k.dir + "/kinode").length === 0; };
const told = page => page.evaluate(() => document.querySelector("#line").textContent);

try {
  const [k, short, ever] = await Promise.all([start(folder("ending"), PORT, [clip, "--address", "127.0.0.1"], { settings: { addons: [] } }), start(folder("ending"), PORT + 2, [clip, "--address", "127.0.0.1", "--linger", "0.05"]), start(folder("ending"), PORT + 4, [clip, "--linger", "0"])]);
  let host = await sit("Host", k.url);
  const link = invitation(await host.evaluate(() => kinode.me.invite)), ada = await sit("Ada", link), bo = await sit("Bo", link);
  await tap(host, "#play"); await all([ada, bo], () => kinode.play.running);

  await host.close();
  check("the host's closed tab leaves the film running for the others", await until(ada, () => kinode.seats.length === 2) && await ada.evaluate(() => kinode.play.running));
  host = await sit("Host", k.url);
  check("and the host gets back in by the same link", await until(ada, () => kinode.seats.length === 3));

  await bo.evaluate(() => { const W = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { W.call(this, d); WebSocket.prototype.send = W; W.call(this, '{"t":"end"}'); }; });
  await until(ada, () => kinode.seats.length === 2);
  check("a friend cannot end it", k.process.exitCode === null && await ada.evaluate(() => kinode.play.running));
  check("nor sees a button to stop the film", !(await ada.evaluate(() => { return document.querySelector("#stop-open").offsetParent; })));
  await shot(ada, "friend");

  const fits = () => host.evaluate(() => { const b = document.querySelector("#stop-open").getBoundingClientRect(), h = document.querySelector("h2").getBoundingClientRect(); const edge = document.querySelector("header.veil").getBoundingClientRect().right; return b.width > 20 && b.right <= edge && document.querySelector("#full").getBoundingClientRect().right <= edge && h.width >= 60; });
  for (const [width, room] of [[1280], [1280, true], [800, true], [390]]) {
    await host.setViewport({ width, height: 800 });
    if (room) await tap(host, "#circle-open");
    await host.mouse.move(200, 200); await host.mouse.move(210, 210); await wait(200);
    check(`all buttons fit at ${width}${room ? " beside the room" : ""}`, await fits());
    await shot(host, `host-${width}${room ? "-room" : ""}`);
    if (room) await tap(host, "#circle-open");
  }
  await tap(host, "#stop-open"); await shot(host, "sure-phone"); await host.setViewport({ width: 1280, height: 800 }); await shot(host, "sure");
  check("stopping the film asks first", await host.evaluate(() => document.querySelector("#stop").open));
  await press(host, "Keep watching", "#stop"); await wait(300);
  check("and takes no for an answer", await host.evaluate(() => !document.querySelector("#stop").open && kinode.play.running));
  await tap(host, "#stop-open"); await press(host, "Stop it", "#stop");
  check("then it is off for everybody", await all([host, ada], () => !kinode.film.show && !kinode.play.wanted && !kinode.player && document.querySelector("video").paused && !document.querySelector("#bill").hidden && document.querySelector("#now").textContent === "0:00" && document.querySelector("#done").offsetWidth === 0));
  const kept = () => readdirSync(k.dir + "/kinode", { recursive: true }).filter(f => /\.ts$/.test(f));
  check("its pieces are gone", !kept().length, kept());
  check("and everybody is still here", await ada.evaluate(() => kinode.seats.length === 3 && kinode.ws.readyState === 1), await ada.evaluate(() => kinode.seats.map(s => s.name)));
  check("the host gets to pick the next, the friend waits", await host.evaluate(() => !document.querySelector("#library").hidden) && await until(ada, () => document.querySelector("#soon").textContent === "Host is choosing a film."), await ada.evaluate(() => document.querySelector("#soon").textContent));
  await shot(ada, "stopped-friend"); await host.evaluate(() => kinode.library.close()); await host.mouse.move(300, 300); await shot(host, "stopped");
  check("there is nothing more to stop", await host.evaluate(() => document.querySelector("#stop-open").hidden));
  await host.evaluate(src => kinode.library.file(src), clip); await until(host, () => kinode.film.show); await wait(200);
  await tap(host, "#stop-open");
  check("a film not begun is stopped at once", await until(ada, () => !kinode.film.show && !kinode.film.title) && !(await host.evaluate(() => document.querySelector("#stop").open)));
  await host.evaluate(src => kinode.library.file(src), clip); await until(host, () => kinode.film.show);
  check("another film does not begin by itself", !(await host.evaluate(() => kinode.play.wanted)));
  await tap(host, "#play");
  check("but plays for the same people", await all([host, ada], () => kinode.play.running && document.querySelector("video").currentTime > 0.5));

  await tap(host, "#shelves"); await tap(host, "#settings"); await press(host, "Close kinode", "#library");
  await host.evaluate(() => { const l = document.querySelector("#library"); l.scrollTop = l.scrollHeight; }); await shot(host, "closing");
  check("closing kinode asks too", await host.evaluate(() => document.querySelector("#end").open) && k.process.exitCode === null);
  await press(host, "Stay", "#end"); await shot(host, "settings");
  await press(host, "Close kinode", "#library"); await press(host, "Close it", "#end");
  check("then everybody is told", await all([host, ada], () => document.body.classList.contains("shut")) && /^The show is over. You can/.test(await told(host)) && /^The show is over. Thank/.test(await told(ada)), [await told(host), await told(ada)]);
  check("and kinode has ended, with nothing left behind", await over(k));

  // Three seconds instead of half an hour. By now both have long been running with nobody there.
  check("kinode waits for the first to come", short.process.exitCode === null);
  const one = await sit("Host", short.url), two = await sit("Ada", invitation(await one.evaluate(() => kinode.me.invite))), three = await sit("Host", ever.url);
  await one.close(); await three.close(); await wait(4500);
  check("as long as a friend is there it stays", short.process.exitCode === null);
  await two.reload(); await two.evaluate(() => { document.querySelector("#name").value = "Ada"; document.querySelector("#door button").click(); });
  check("a page loaded anew is no leaving", await until(two, () => window.kinode?.me) && short.process.exitCode === null);
  await two.close(); await wait(1500);
  check("it does not end at once", short.process.exitCode === null);
  await wait(1500);
  check("but soon after, with nothing left behind", await over(short));
  check("unless told to stay", ever.process.exitCode === null && await ever.end());
  check("no errors in the pages", !errors.filter(e => !/^Bo/.test(e)).length, errors);
} catch (e) { check("the script went to its end", false, [e.message, ...errors]); }
await browser.close();
finish();
