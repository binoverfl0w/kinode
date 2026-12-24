// The sidebar about the room: what each switch does to who sends what to whom.
//   node tools/circle.mjs [traffic | room]          makes its own short film; without a name both, side by side
// Takes PORT + 4 too, for the second.
import { all as every, allow, browse, card, check, errors, film, finish, folder, invitation, port, shot, sit as seat, start, until, wait } from "./rig.mjs";

const dir = folder("circle"), clip = dir + "/film.mkv";
film(clip, 150);
const browser = await browse();
// Counts the lines a page even begins.
const before = way => {
  if (way && !localStorage.getItem("sharing")) localStorage.setItem("sharing", JSON.stringify(way));
  const Real = RTCPeerConnection; window.pcs = 0; window.RTCPeerConnection = function (c) { pcs++; return new Real(c); };
};
const sit = (name, url, given) => seat(browser, name, url, { before, given });
const lines = page => page.evaluate(() => kinode.mesh.open().length);
const count = page => page.evaluate(() => ({ host: kinode.count.host, friends: kinode.count.friends, passed: kinode.mesh?.passed ?? 0, pcs, ready: kinode.player.ready, held: kinode.pieces.whole().length, at: performance.now() }));
// What each page got and sent within `ms`.
async function during(pages, ms) { const a = await Promise.all(pages.map(count)); await wait(ms); const b = await Promise.all(pages.map(count)); return b.map((x, i) => ({ host: x.host - a[i].host, friends: x.friends - a[i].friends, passed: x.passed - a[i].passed, ready: x.ready, took: x.at - a[i].at })); }

// A film running for the host and four friends, of whom Dov wants no lines.
async function party(on) {
  const server = await start(folder("circle"), on, [clip, "--address", "film.test", "--upload", "40"]);
  const host = await sit("Host", server.url);
  const link = invitation(await host.evaluate(() => kinode.me.invite));
  const ada = await sit("Ada", link), bo = await sit("Bo", link), cleo = await sit("Cleo", link), dov = await sit("Dov", link, { way: "alone", limit: 0 });
  const all = [ada, bo, cleo, dov];
  const linked = await every([ada, bo, cleo], () => kinode.mesh.open().length === 2);
  for (const p of [host, ada]) await p.click("#circle-open");
  await host.evaluate(() => document.querySelector("#play").click());
  check("the film runs", await every(all, () => kinode.play.running && kinode.player.ready));
  return { server, host, link, ada, bo, cleo, dov, all, linked };
}

async function traffic() {
  const { server, host, ada, bo, cleo, dov, all, linked } = await party(port(8840));
  check("those who want lines have them", linked, await Promise.all(all.map(lines)));
  check("who wants none never even began one", (await count(dov)).pcs === 0 && await lines(dov) === 0, await count(dov));
  await wait(5000);
  let d = await during(all, 8000);
  check("three pass on, one gets all from the host", d[0].passed > 0 && d[1].passed > 0 && d[2].passed > 0 && d[3].passed === 0 && d[3].friends === 0 && d[3].host > 0, d);
  check("the host sees numbers for everybody", await until(host, () => { const l = [...document.querySelectorAll("#friends li")]; return l.length === 4 && l.every(x => /↓ [\d.]+ from you/.test(x.textContent) && /\d+ s ahead/.test(x.textContent)); }), await host.evaluate(() => document.querySelector("#friends").innerText));
  check("and what it costs", await host.evaluate(() => /you send 2 copies/.test(document.querySelector("#house-load").textContent)), await host.evaluate(() => document.querySelector("#house-load").textContent));
  check("a friend sees how each line runs", await until(ada, () => [...document.querySelectorAll("#friends li")].filter(l => /same network, \d+ ms\n↑ [\d.]+ {2}↓/.test(l.querySelector(".numbers").textContent)).length === 2), await ada.evaluate(() => document.querySelector("#friends").innerText));
  await shot(host, "circle-host"); await shot(ada, "circle-friend");

  await ada.evaluate(() => document.querySelector('[value="take"]').click());
  await wait(1500);
  d = await during(all, 7000);
  check("only receiving sends nothing, and still gets the film from friends", d[0].passed === 0 && d[0].friends > 0 && d.every(x => x.ready), d);
  await bo.evaluate(() => { kinode.circle.share({ limit: 500 }); });
  await wait(1500);
  d = await during(all, 7000);
  check("a limit is kept to", d[1].passed > 0 && d[1].passed * 8 / d[1].took < 650 && d.every(x => x.ready), d);
  await allow(host, "Cleo", "pass");
  check("the host's switch reaches the friend", await until(cleo, () => !kinode.mesh.gives));
  await wait(1200);
  d = await during(all, 6000);
  check("who may not pass on does not, and all still watch", d[2].passed === 0 && d.every(x => x.ready), d);
  await allow(host, "Cleo", "pass");
  check("and may again", await until(cleo, () => kinode.mesh.gives));
  await server.end();
}

async function room() {
  const { server, host, link, ada, bo, cleo, dov, all } = await party(port(8840) + 4);
  let d;
  await card(ada, "Bo", ".quiet");
  check("a cut line is gone on both sides", await until(ada, () => kinode.mesh.open().length === 1) && await until(bo, () => kinode.mesh.open().length === 1));
  await wait(2500);
  check("and stays so", await lines(ada) === 1 && await lines(bo) === 1);
  await card(ada, "Bo", ".quiet");
  check("until connected again", await until(ada, () => kinode.mesh.open().length === 2) && await until(bo, () => kinode.mesh.open().length === 2));
  await dov.evaluate(() => kinode.circle.share({ way: "all" }));
  check("a change of mind sets up lines to everybody", await every(all, () => kinode.mesh.open().length === 3), await Promise.all(all.map(lines)));
  await host.click("#house-mesh");
  check("the host ends all lines at once", await every(all, () => kinode.mesh.open().length === 0));
  await wait(1500);
  d = await during(all, 5000);
  check("and then sends to everybody", d.every(x => x.friends === 0 && x.host > 0 && x.ready), d);
  await host.click("#house-mesh");
  check("and brings them back", await every(all, () => kinode.mesh.open().length === 3), await Promise.all(all.map(lines)));

  await host.click("#house-lock");
  await until(host, () => kinode.house.locked);
  const eve = await sit("Eve", link);
  check("a locked room lets nobody new in", /locked/.test(await eve.evaluate(() => document.querySelector("#line").textContent)));
  await bo.evaluate(() => kinode.ws.close());
  await wait(300);
  check("but lets back in whose line broke", await until(bo, () => kinode.ws.readyState === 1 && kinode.mesh.open().length === 3), await lines(bo));
  await host.evaluate(() => { const e = document.querySelector("#house-upload"); e.value = 25; e.dispatchEvent(new Event("change")); });
  check("the upload limit is kept", await until(host, () => kinode.circle.at().settings.upload === 25000));
  await card(host, "Dov", ".quiet"); await wait(200); await card(host, "Dov", ".quiet");
  check("who is shown out hears so", await until(dov, () => document.querySelector("#line").textContent === "The host removed you from the room."));
  check("and is gone for all", await until(ada, () => kinode.seats.length === 4 && kinode.mesh.open().length === 2));
  await wait(2500);
  check("the rest watch on", (await Promise.all([ada, bo, cleo].map(count))).every(x => x.ready));
  await ada.setViewport({ width: 390, height: 844 }); await wait(400); await shot(ada, "circle-phone");
  await server.end();
}

const parts = { traffic, room }, asked = process.argv[2] ? [process.argv[2]] : Object.keys(parts);
await Promise.all(asked.map(n => parts[n]().catch(e => check(n + " went to its end", false, e.message))));
check("no errors in the pages", !errors.length, [...new Set(errors)]);
await browser.close();
finish();
