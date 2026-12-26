// How a show ends: by the host's button, not by a closed tab or a friend, and by itself once everybody has left.
//   node tools/ending.mjs           makes its own short film
import { readdirSync } from "node:fs";
import { all, browse, check, errors, film, finish, folder, invitation, port, shot, sit as seat, start, tap, until, wait } from "./rig.mjs";

const PORT = port(8940), dir = folder("ending"), clip = dir + "/film.mkv";
film(clip, 60);
const browser = await browse(), sit = (name, url) => seat(browser, name, url);
const over = async k => { for (let i = 0; i < 60 && k.process.exitCode === null; i++) await wait(50); return k.process.exitCode === 0 && readdirSync(k.dir + "/kinode").length === 0; };
const told = page => page.evaluate(() => document.querySelector("#line").textContent);

try {
  const [k, short, ever] = await Promise.all([start(folder("ending"), PORT, [clip, "--address", "127.0.0.1"]), start(folder("ending"), PORT + 2, [clip, "--address", "127.0.0.1", "--linger", "0.05"]), start(folder("ending"), PORT + 4, [clip, "--linger", "0"])]);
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
  check("nor sees a button for it", !(await ada.evaluate(() => { document.querySelector("#circle-open").click(); return document.querySelector("#house-end").offsetParent; })));
  await shot(ada, "friend");

  await tap(host, "#circle-open"); await tap(host, "#house-end");
  check("the button asks first", await host.evaluate(() => document.querySelector("#house-end").textContent === "Really end it for everybody?") && k.process.exitCode === null);
  await host.evaluate(() => document.querySelector("#house-end").scrollIntoView()); await shot(host, "sure");
  await wait(4200);
  check("and forgets about it", await host.evaluate(() => document.querySelector("#house-end").textContent === "End the show") && k.process.exitCode === null);
  await tap(host, "#house-end"); await tap(host, "#house-end");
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
