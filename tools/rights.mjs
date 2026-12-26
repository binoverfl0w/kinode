// Who somebody is and what they may do: a page loaded anew, a friend shown out, one who runs the show, and what comes next.
//   node tools/rights.mjs           makes its own short films
import { mkdirSync } from "node:fs";
import { all, allow, browse, check, enter, errors, film, finish, folder, invitation, port, press, seek, shot, sit as seat, start, tap, until, wait } from "./rig.mjs";

const dir = folder("rights"), films = dir + "/films";
mkdirSync(films);
film(films + "/Lantern E9.mkv", 24); film(films + "/Lantern E10.mkv", 30); film(films + "/Alone.mkv", 30);
const server = await start(dir, port(8900), [films + "/Lantern E9.mkv", "--address", "127.0.0.1"]), browser = await browse(), sit = (name, url) => seat(browser, name, url);
const again = async (page, name) => { await page.reload(); await enter(page, name); };
const seated = page => page.evaluate(() => !!window.kinode?.me), told = page => page.evaluate(() => document.querySelector("#line").textContent);
const rights = (page, name) => page.evaluate(n => kinode.seats.find(s => s.name === n)?.rights.join(" "), name);
const shown = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !e.hidden && !e.disabled; }, sel);
const switched = (page, sel) => page.evaluate(s => document.querySelector(s).click(), sel);

try {
  const host = await sit("Host", server.url), link = invitation(await host.evaluate(() => kinode.me.invite));
  const ada = await sit("Ada", link), bo = await sit("Bo", link), everyone = [host, ada, bo];
  await tap(host, "#circle-open");
  await until(host, () => document.querySelectorAll("#friends li").length === 2);

  // A page loaded anew is still the same viewer.
  await switched(host, "#house-lock"); await until(ada, () => kinode.house.locked);
  await allow(host, "Ada", "pause"); await until(ada, () => !kinode.may("pause"));
  await again(ada, "Ada");
  check("F5 lets a friend back into a locked room", await seated(ada), await told(ada));
  check("without a second seat", await until(host, () => kinode.seats.length === 3));
  check("and what the host decided still holds", await until(ada, () => kinode.seats.length === 3) && !/pause/.test(await rights(ada, "Ada")), await rights(ada, "Ada"));
  await again(ada, "Adela");
  check("under another name as well", await seated(ada) && !/pause/.test(await rights(ada, "Adela")), await rights(ada, "Adela"));
  await again(ada, "Ada"); await until(host, () => kinode.seats.some(s => s.name === "Ada"));
  await switched(host, "#house-lock"); await until(ada, () => !kinode.house.locked);
  await allow(host, "Ada", "pause"); await until(ada, () => kinode.may("pause"));

  const cleo = await sit("Cleo", link);
  await until(host, () => document.querySelectorAll("#friends li").length === 3);
  await host.evaluate(() => { const b = [...document.querySelectorAll("#friends li")].find(l => l.querySelector("b").textContent === "Cleo").querySelector(".quiet"); b.click(); b.click(); });
  await until(cleo, () => document.querySelector("#line").textContent.includes("removed"));
  await again(cleo, "Cleo");
  check("who was shown out stays out after F5", !(await seated(cleo)), await told(cleo));
  await again(cleo, "Somebody else");
  check("also under another name", !(await seated(cleo)), await told(cleo));
  await cleo.close();

  // Running the show with the host.
  check("a friend cannot begin or jump", !(await shown(ada, "#play")) && !(await shown(ada, "#seek")) && !(await shown(ada, "#sizes")));
  await allow(host, "Ada", "run");
  check("one who runs the show can", await until(ada, () => !document.querySelector("#play").hidden && !document.querySelector("#seek").disabled && !document.querySelector("#sizes").hidden) && !(await shown(bo, "#play")));
  check("but does not get at the films or the room", await ada.evaluate(() => document.querySelector("#shelves").hidden && !document.querySelector("#house-lock")?.offsetParent));
  await shot(host, "rights-host");
  await tap(ada, "#play");
  check("and begins the film", await all(everyone, () => kinode.play.running));
  await seek(ada, 12);
  check("jumps", await all(everyone, () => kinode.play.pos > 11000 && kinode.play.running));
  await tap(ada, "#tracks-open"); await shot(ada, "rights-size"); await press(ada, "480p", "#quality"); await press(ada, "Close", "#tracks");
  check("and picks the size", await until(bo, () => document.querySelector("video").videoHeight === 480) && await until(host, () => kinode.picture.kbits === 1200));

  // Jumping alone.
  check("the others may not jump", !(await shown(bo, "#seek")));
  await switched(host, "#house-jump");
  check("unless the host lets everybody", await until(bo, () => !document.querySelector("#seek").disabled));
  await seek(bo, 2);
  check("which works", await all(everyone, () => kinode.play.pos < 9000 && kinode.play.running));
  await allow(host, "Bo", "jump");
  check("and not for one the host says no to", await until(bo, () => document.querySelector("#seek").disabled));

  // What comes next: the rest of the folder, and what is lined up before that.
  check("the folder's next film is next, in the order of its numbers", await until(ada, () => kinode.queue.join() === "Lantern E10"), await ada.evaluate(() => kinode.queue));
  await tap(host, "#shelves");
  await host.evaluate(dir => kinode.ws.send(JSON.stringify({ t: "look", dir })), films);
  await until(host, () => [...document.querySelectorAll(".list .choice")].some(c => c.textContent.includes("Alone")));
  await shot(host, "rights-files");
  await host.evaluate(() => [...document.querySelectorAll(".list .choice")].find(c => c.textContent.includes("Alone")).querySelector(".quiet").click());
  check("a film put in line comes before that", await until(ada, () => kinode.queue.join() === "Alone,Lantern E10"), await ada.evaluate(() => kinode.queue));
  await tap(host, "#line-up"); await until(host, () => document.querySelector("#shelf").innerText.includes("Alone")); await shot(host, "rights-line");
  await tap(host, "#shelves");
  await seek(ada, 22);
  check("at the end, who runs the show gets the button, the others do not", await until(ada, () => document.querySelector("#next").textContent === "Next: Alone" && !document.querySelector("#next").hidden) && !(await shown(bo, "#next")));
  await shot(ada, "rights-next");
  await tap(ada, "#next");
  check("which puts it on and begins it", await all(everyone, () => kinode.film.title === "Alone" && kinode.play.running), await host.evaluate(() => [kinode.film.title, kinode.play]));
  check("the rest of the folder is still in line", await until(ada, () => kinode.queue.join() === "Lantern E10"), await ada.evaluate(() => kinode.queue));
  await seek(host, 28); await until(host, () => !document.querySelector("#next").hidden); await tap(host, "#next");
  check("and comes after", await all(everyone, () => kinode.film.title === "Lantern E10" && kinode.play.running));
  check("then there is nothing left", await until(ada, () => !kinode.queue.length));

  await allow(host, "Ada", "run");
  check("the right can be taken back", await until(ada, () => !kinode.may("run") && document.querySelector("#seek").disabled === !kinode.may("jump") && document.querySelector("#sizes").hidden));
  await allow(host, "Ada", "run"); await until(ada, () => !document.querySelector("#stop-open").hidden);
  await tap(ada, "#stop-open"); await press(ada, "Stop it", "#stop");
  check("one who runs the show can stop the film", await all(everyone, () => !kinode.film.show && document.querySelector("#stop-open").hidden) && await host.evaluate(() => document.querySelector("#library").hidden));
  check("no errors in the pages", !errors.length, errors);
} catch (e) { check("the script went to its end", false, [e.message, ...errors]); }
await browser.close();
check("kinode ends cleanly", await server.end());
finish();
