// The sidebar about the room: who is here, how the film gets to them, and what each wants or may do.
const $ = id => document.getElementById(id);
const el = (name, attrs = {}, ...inside) => {
  const e = document.createElement(name);
  for (const k in attrs) if (k.startsWith("on")) e[k] = attrs[k]; else if (attrs[k] === true) e.setAttribute(k, ""); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
  e.append(...inside);
  return e;
};
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const flip = (e, on) => { if (e.checked !== on) e.checked = on; };
const rate = k => k >= 9950 ? `${Math.round(k / 1000)}` : (k / 1000).toFixed(1);
const svg = (name, attrs, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", name); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };
// What the host can let everybody or one friend do, as the server names it.
const FOR_ALL = { pause: "house-pause", jump: "house-jump" };
const FOR_ONE = { pass: "May pass the film on", wait: "Film waits for them", pause: "May pause for everyone", jump: "May skip for everyone", run: "May run the show with you" };
const WAYS = { all: { gives: true, lines: true }, take: { gives: false, lines: true }, alone: { gives: false, lines: false } };

export class Circle {
  // `at` gives what the page knows: seats, me, house, mesh, settings, load, film, picture.
  constructor(at, say, store) {
    Object.assign(this, { at, say, store, open: false, cards: new Map(), gauges: new Map(), cut: new Set(), called: new Set(), sharing: { way: "all", limit: 0 } });
    try { const s = JSON.parse(store.get("sharing")); if (WAYS[s?.way]) this.sharing = { way: s.way, limit: Math.max(0, Math.round(+s.limit)) || 0 }; } catch {}
    // Opened by a key, closing gives the keyboard back to the button. Such a click has no count.
    $("circle-open").onclick = e => { this.keys = !e.detail; this.show(!this.open); };
    $("circle-close").onclick = () => this.show(false);
    $("circle").onkeydown = e => { if (e.key === "Escape") { this.show(false); if (this.keys) $("circle-open").focus(); } e.stopPropagation(); };
    for (const r of document.querySelectorAll("[name=way]")) r.onchange = () => this.share({ way: r.value });
    $("give-limit").onchange = e => this.share({ limit: +e.target.value });
    $("house-mesh").onchange = $("house-lock").onchange = () => say({ t: "house", mesh: $("house-mesh").checked, locked: $("house-lock").checked });
    for (const right in FOR_ALL) $(FOR_ALL[right]).onchange = e => say({ t: "grant", id: 0, right, on: e.target.checked });
    $("house-end").onclick = e => {
      if (this.ending) return say({ t: "end" });
      this.ending = setTimeout(() => { this.ending = 0; put(e.target, "End the show"); }, 4000);
      put(e.target, "Really end it for everybody?");
    };
    $("house-upload").onchange = e => {
      const upload = Math.round(+e.target.value * 1000), settings = at().settings;
      if (settings && upload >= 500) say({ t: "settings", settings: { ...settings, upload } }); else this.draw();
    };
  }

  get way() { return WAYS[this.sharing.way]; }

  share(change) {
    Object.assign(this.sharing, change);
    this.store.set("sharing", JSON.stringify(this.sharing));
    this.tell();
    this.connect();
    this.draw();
  }

  // Tells the host, and holds to it here: what is not wanted is not sent, whatever anybody asks for.
  tell() {
    const { me, mesh } = this.at();
    if (!me || me.host) return;
    this.say({ t: "sharing", ...this.way, limit: this.sharing.limit });
    this.hold(mesh);
  }

  hold(mesh) {
    const { me, seats, house } = this.at(), mine = seats.find(s => s.id === me?.id);
    mesh?.allow(this.way.gives && house.mesh && (mine?.rights.includes("pass") ?? true), this.sharing.limit * 125);
  }

  wants(s) { const { me, house } = this.at(); return !!s && !s.host && s.id !== me.id && house.mesh && this.way.lines && s.lines && !this.cut.has(s.who); }

  // Whether to answer somebody's call. The host only lets calls through between those who want lines, and may know
  // of someone before this page does.
  accepts(id) { const s = this.at().seats.find(s => s.id === id); return this.way.lines && !(s && this.cut.has(s.who)); }

  // Sets up the lines there should be, and ends those there should not. Of two, the later one to come calls.
  connect(again) {
    const { me, seats, mesh } = this.at();
    if (!mesh) return;
    this.hold(mesh);
    for (const s of seats) {
      if (this.wants(s)) {
        if (mesh.lines.has(s.id) || (again !== s.id && (s.id > me.id || this.called.has(s.id)))) continue;
        this.called.add(s.id);
        mesh.call(s.id);
      } else { mesh.drop(s.id); this.called.delete(s.id); }
    }
  }

  // A new mesh, after coming in or coming back.
  fresh() { this.called.clear(); this.tell(); this.connect(); if (this.open) this.say({ t: "watch", on: true }); }

  show(on) {
    this.open = on;
    $("circle").hidden = !on;
    document.body.classList.toggle("roomy", on);
    $("circle-open").setAttribute("aria-expanded", on);
    this.say({ t: "watch", on });
    dispatchEvent(new Event("resize"));
    this.draw();
  }

  gauge(all) { this.gauges = new Map(all.map(g => [g.id, g])); this.draw(); }

  // Copies of the film the host has to send, by who passes on what: 1 at best, one for each friend at worst.
  copies() {
    const { seats, house } = this.at(), friends = seats.filter(s => !s.host), ids = new Set(friends.map(s => s.id));
    if (!friends.length) return 0;
    const give = friends.filter(s => house.mesh && s.gives && s.rights.includes("pass") && s.links.some(l => ids.has(l)));
    if (!give.length) return friends.length;
    return give.reduce((a, s) => a + friends.length - s.links.filter(l => ids.has(l)).length, 0) / give.length;
  }

  draw() {
    const { me, seats, house, mesh, settings, load, picture } = this.at();
    if (!me) return;
    const friends = seats.filter(s => !s.host), late = seats.some(s => !s.ready);
    put($("circle-count"), String(seats.length));
    $("circle-open").setAttribute("aria-label", `The room: ${seats.length} here`);
    $("circle-open").classList.toggle("late", late && !!this.at().film.show);
    if (!this.open) return;
    this.net(seats, me);
    const mine = seats.find(s => s.id === me.id), g = this.gauges.get(me.id);
    $("mine").hidden = me.host;
    $("house").hidden = !me.host;
    if (!me.host) {
      for (const r of document.querySelectorAll("[name=way]")) flip(r, r.value === this.sharing.way);
      const limit = String(this.sharing.limit), pick = $("give-limit");
      if (![...pick.options].some(o => o.value === limit)) pick.add(new Option(`${this.sharing.limit / 1000} Mbit/s`, limit));
      if (pick.value !== limit) pick.value = limit;
      $("give-limit-row").hidden = this.sharing.way !== "all";
      const no = !house.mesh ? "The host sends the film to everybody directly right now." : mine && !mine.rights.includes("pass") && this.way.gives ? "The host has switched off passing on for you." : "";
      $("give-no").hidden = !no;
      put($("give-no"), no);
      put($("my-numbers"), g ? `↓ ${rate(g.host)} from the host, ${rate(g.friends)} from friends\n↑ ${rate(g.passed)} Mbit/s to friends\n${g.trip} ms to the host and back` : "");
    } else {
      flip($("house-mesh"), house.mesh);
      flip($("house-lock"), house.locked);
      for (const right in FOR_ALL) flip($(FOR_ALL[right]), house.rights.includes(right));
      if (settings && document.activeElement !== $("house-upload")) $("house-upload").value = settings.upload / 1000;
      const copies = this.copies(), need = copies * picture.kbits * 1.05, tight = settings && need > settings.upload;
      put($("house-load"), !friends.length ? "Nobody but you is here yet." : `Sending ${rate(load)} Mbit/s now. As things are, you send ${copies < 1.05 ? "one copy" : `${copies.toFixed(copies % 1 > 0.05 && copies % 1 < 0.95 ? 1 : 0)} copies`} of the film, about ${rate(need)} Mbit/s.`);
      $("house-tight").hidden = !tight;
    }
    $("nobody").hidden = friends.some(s => s.id !== me.id);
    for (const [id, c] of this.cards) if (!friends.some(s => s.id === id)) { c.box.remove(); this.cards.delete(id); }
    for (const s of friends) if (s.id !== me.id) this.card(s, me, mesh);
  }

  card(s, me, mesh) {
    let c = this.cards.get(s.id);
    if (!c) {
      c = { name: el("b"), state: el("span", { class: "state" }), numbers: el("p", { class: "numbers" }) };
      c.box = el("li", {}, el("div", { class: "top" }, c.name, c.state), c.numbers);
      if (me.host) {
        c.rights = {};
        for (const right in FOR_ONE) {
          const text = el("span", {}, FOR_ONE[right]), box = el("input", { type: "checkbox", role: "switch", "data-right": right, onchange: e => this.say({ t: "grant", id: s.id, right, on: e.target.checked }) });
          c.rights[right] = { text, box };
          c.box.append(el("label", { class: "switch" }, text, box));
        }
        c.box.append(el("p", { class: "hush" }, "Running the show: begin, pause, skip, sound, size, and what is next in line."));
        c.out = el("button", { class: "quiet", type: "button", onclick: () => {
          if (c.sure) return this.say({ t: "remove", id: s.id });
          c.sure = setTimeout(() => { c.sure = 0; put(c.out, "Remove"); }, 4000);
          put(c.out, `Really remove ${c.name.textContent}?`);
        } }, "Remove");
        c.box.append(c.out);
      } else {
        c.line = el("button", { class: "quiet", type: "button", onclick: () => {
          if (this.cut.has(s.who)) this.cut.delete(s.who);
          else if (this.at().mesh.lines.has(s.id)) this.cut.add(s.who);
          this.connect(s.id);
          this.draw();
        } });
        c.box.append(c.line);
      }
      $("friends").append(c.box);
      this.cards.set(s.id, c);
    }
    const g = this.gauges.get(s.id), on = this.at().film.show;
    put(c.name, s.name);
    put(c.state, !on ? "" : !s.ready ? "no picture yet" : g ? `${Math.round(g.ahead / 1000)} s ahead` : "");
    c.state.classList.toggle("late", !!on && !s.ready);
    const wish = !s.lines ? "Wants no direct lines." : !s.gives ? "Only receives." : s.limit ? `Passes on ${s.limit / 1000} Mbit/s at most.` : "";
    if (me.host) {
      const lines = s.links.length;
      put(c.numbers, [wish, g && `↓ ${rate(g.host)} from you, ${rate(g.friends)} from friends`, g && `↑ ${rate(g.passed)} Mbit/s to ${lines} ${lines === 1 ? "friend" : "friends"}`, g && `${g.trip} ms away`].filter(Boolean).join("\n"));
      for (const right in c.rights) flip(c.rights[right].box, s.rights.includes(right));
      // Who passes nothing on by choice shows as off, which is not the host's doing.
      const { pass, pause, jump } = c.rights;
      if (!s.gives) flip(pass.box, false);
      pass.box.disabled = !s.gives;
      put(pass.text, s.gives ? FOR_ONE.pass : "Passes nothing on, by choice");
      // These come with running the show.
      pause.box.disabled = jump.box.disabled = s.rights.includes("run");
      return;
    }
    const l = mesh?.lines.get(s.id), up = l?.chan?.readyState === "open", cut = this.cut.has(s.who);
    const how = { near: "Direct line, same network", direct: "Direct line", relay: "Line through the relay" }[l?.how] ?? "Direct line";
    put(c.numbers, [wish, !this.at().house.mesh || !this.way.lines || !s.lines ? "" : cut ? "You cut the line. The film comes from others." : up ? `${how}${l.trip == null ? "" : `, ${l.trip} ms`}\n↑ ${rate(l.up ?? 0)}  ↓ ${rate(l.down ?? 0)} Mbit/s` : l ? "Setting up a line…" : "No line. The host sends what they would have."].filter(Boolean).join("\n"));
    c.line.hidden = !this.at().house.mesh || !this.way.lines || !s.lines;
    put(c.line, cut ? "Connect again" : l ? "Cut the line" : "Try to connect");
  }

  // Everyone round the host's computer; red lines are friends passing the film to each other, hollow ones only receive.
  net(seats, me) {
    const spot = new Map(seats.map((s, i) => { const a = 2 * Math.PI * i / seats.length - Math.PI / 2; return [s.id, [86 * Math.cos(a), 86 * Math.sin(a)]]; }));
    const out = [], mesh = this.at().house.mesh;
    for (const s of seats) { const [x, y] = spot.get(s.id); out.push(svg("line", { class: "wire", x1: 0, y1: 0, x2: x, y2: y })); }
    if (mesh) for (const s of seats) for (const l of s.links) if (l < s.id && spot.has(l)) { const [a, b] = [spot.get(s.id), spot.get(l)]; out.push(svg("line", { class: "link", x1: a[0], y1: a[1], x2: b[0], y2: b[1] })); }
    out.push(svg("circle", { class: "hub", r: 17 }), svg("circle", { class: "hub-eye", r: 6 }));
    for (const s of seats) {
      const [x, y] = spot.get(s.id), g = svg("g", { class: `${s.ready ? "" : "wait"} ${s.host || (mesh && s.gives && s.rights.includes("pass")) ? "" : "takes"}` });
      g.append(svg("title", {}, s.name + (s.id === me.id ? " (you)" : "")), svg("circle", { cx: x, cy: y, r: 19 }), svg("text", { x, y }, [...s.name][0].toUpperCase()));
      out.push(g);
    }
    $("net").replaceChildren(...out);
    $("net").setAttribute("aria-label", `${seats.length} in the room`);
  }
}
