// The film on the landing page. Five shots, drawn anew for every frame, each by `u`, the seconds since it began. That may be a
// little less than 0, as a shot is on its way before it is on.
const WIDE = 640, HIGH = 360, SHOT = 6;

const film = (() => {
  const TAU = Math.PI * 2, wave = (x, ...parts) => parts.reduce((y, [size, long, at]) => y + size * Math.sin(x / long + at), 0);
  const mod = (a, b) => ((a % b) + b) % b, noise = n => mod(Math.sin(n * 127.1) * 43758.5453, 1);
  const sky = (c, ...stops) => { const g = c.createLinearGradient(0, 0, 0, HIGH); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); c.fillStyle = g; c.fillRect(0, 0, WIDE, HIGH); };
  const disc = (c, x, y, r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const glow = (c, x, y, r, colour) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, colour); g.addColorStop(1, colour.slice(0, 7) + "00"); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // Land up to a skyline that `f` gives.
  const land = (c, f, colour) => { c.fillStyle = colour; c.beginPath(); c.moveTo(0, HIGH); for (let x = 0; x <= WIDE; x += 8) c.lineTo(x, f(x)); c.lineTo(WIDE, HIGH); c.fill(); };

  // An engine and its carriages, seen from the side, its front at `x` and its wheels on `y`.
  function train(c, x, y, k, colour, lit) {
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = colour;
    c.fillRect(-34, -30, 34, 24); c.fillRect(-92, -26, 60, 18); c.fillRect(-86, -44, 26, 20); c.fillRect(-90, -48, 34, 5); c.fillRect(-20, -42, 9, 14); c.fillRect(-23, -45, 15, 4);
    c.beginPath(); c.moveTo(0, -8); c.lineTo(12, 0); c.lineTo(-10, 0); c.fill();
    for (const w of [-14, -34, -54, -78]) disc(c, w, -5, 6.500, colour);
    if (lit) { c.fillStyle = lit; c.fillRect(-79, -40, 12, 9); }
    for (let i = 0; i < 6; i++) {
      const at = -190 - i * 96;
      c.fillStyle = colour; c.fillRect(at, -36, 90, 29); c.fillRect(at + 3, -40, 84, 5); c.fillRect(at + 88, -13, 10, 4);
      for (const w of [14, 28, 62, 76]) disc(c, at + w, -5, 5, colour);
      if (lit) { c.fillStyle = lit; for (let n = 0; n < 6; n++) if (noise(i * 7 + n) > 0.180) c.fillRect(at + 7 + n * 13.500, -29, 9, 10); }
    }
    c.restore();
  }

  // A night train over a viaduct, under the moon.
  function viaduct(c, u) {
    sky(c, [0, "#0a1622"], [0.550, "#1d4354"], [0.800, "#2c5f68"]);
    for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(243,227,192,${0.250 + 0.500 * noise(i + 9)})`; c.fillRect(noise(i) * WIDE, noise(i + 50) * 170, 2, 2); }
    glow(c, 462, 98, 190, "#f3e3c066"); disc(c, 462, 98, 47, "#f3e3c0");
    land(c, x => 205 + wave(x + u * 5, [26, 90, 0], [12, 37, 2]), "#173644");
    land(c, x => 250 + wave(x + u * 9, [20, 70, 1], [7, 23, 4]), "#10262f");
    const x = 250 + u * 74;
    for (let i = 0; i < 15; i++) { const age = i * 0.330 + mod(u, 0.330); disc(c, x - 18 + 6 * noise(i) - age * 96, 164 - age * 17 - 8 * Math.sin(i), 9 + age * 8, `rgba(214,214,200,${Math.max(0, 0.300 - age * 0.060)})`); }
    train(c, x, 226, 1.150, "#070d12", "#f7b04a");
    c.fillStyle = "#070d12"; c.fillRect(0, 226, WIDE, 15);
    c.beginPath(); c.rect(0, 240, WIDE, 120);
    for (let i = 0; i < 7; i++) { const a = -8 + i * 98; c.moveTo(a, 360); c.lineTo(a, 290); c.arc(a + 40, 290, 40, Math.PI, 0); c.lineTo(a + 80, 360); c.closePath(); }
    c.fill("evenodd");
  }

  // A lantern, swinging in the snow.
  function lantern(c, u) {
    sky(c, [0, "#0b0a0c"], [1, "#1a1412"]);
    const a = 0.260 * Math.sin(u * 1.700), long = 190, x = 320 + Math.sin(a) * long, y = -20 + Math.cos(a) * long, flick = 1 + 0.050 * Math.sin(u * 23) + 0.040 * Math.sin(u * 37);
    glow(c, x, y + 40, 330 * flick, "#f08a24aa"); glow(c, x, y + 40, 130 * flick, "#ffd27acc");
    for (let i = 0; i < 70; i++) {
      const sx = mod(noise(i) * WIDE - u * (16 + 30 * noise(i + 3)), WIDE), sy = mod(noise(i + 20) * HIGH + u * (26 + 40 * noise(i + 7)), HIGH), far = Math.hypot(sx - x, sy - y - 40);
      disc(c, sx, sy, 1.200 + 2 * noise(i + 1), `rgba(255,226,170,${Math.max(0.060, 0.850 - far / 330)})`);
    }
    c.save(); c.translate(320, -20); c.rotate(-a); c.strokeStyle = "#060505"; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, long - 38); c.stroke();
    c.translate(0, long); c.lineWidth = 6; c.beginPath(); c.arc(0, -8, 30, Math.PI, 0); c.stroke();
    c.fillStyle = "#ffcf73"; c.fillRect(-27, 8, 54, 70);
    c.fillStyle = "#fff3cf"; c.beginPath(); c.moveTo(0, 20 - 6 * flick); c.quadraticCurveTo(17, 48, 0, 66); c.quadraticCurveTo(-17, 48, 0, 20 - 6 * flick); c.fill();
    c.fillStyle = "#060505"; c.beginPath(); c.moveTo(-18, -14); c.lineTo(18, -14); c.lineTo(36, 9); c.lineTo(-36, 9); c.fill(); c.fillRect(-36, 76, 72, 13); c.fillRect(-28, 88, 56, 7);
    for (const p of [-31, -2, 27]) c.fillRect(p, 8, p === -2 ? 3 : 5, 70);
    c.restore();
  }

  // From the front of the train.
  function rails(c, u) {
    sky(c, [0, "#16303f"], [0.300, "#7a5a4a"], [0.430, "#f0963a"], [0.440, "#14181a"]);
    const vx = 320 + 34 * Math.sin(u * 0.500), vy = 156, at = (side, z) => [vx + (320 - vx) / (1 + z) + side / z, vy + 190 / z];
    land(c, x => 150 + wave(x + 40 * Math.sin(u * 0.500), [9, 60, 0], [5, 21, 1]) + 6, "#1c2226");
    c.fillStyle = "#12100e"; c.fillRect(0, vy + 6, WIDE, HIGH);
    const go = u * 9;
    for (let i = 26; i >= 0; i--) {
      const z = 0.700 + (i + 1 - mod(go, 1)) * 0.420, z2 = z + 0.140, [l, y] = at(-250, z), [r] = at(250, z), [l2, y2] = at(-250, z2), [r2] = at(250, z2);
      c.fillStyle = `rgba(122,92,70,${Math.min(0.900, 1.900 / z)})`; c.beginPath(); c.moveTo(l, y); c.lineTo(r, y); c.lineTo(r2, y2); c.lineTo(l2, y2); c.fill();
    }
    for (const s of [-160, 160]) { const [x1, y1] = at(s - 13, 0.800), [x2] = at(s + 13, 0.800), [x3, y3] = at(s, 14); c.fillStyle = "#f3c98a"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y1); c.lineTo(x3 + 0.800, y3); c.lineTo(x3 - 0.800, y3); c.fill(); }
    for (let i = 7; i >= 0; i--) for (const side of [-1, 1]) {
      const z = 0.450 + (i + 1 - mod(go / 9, 1)) * 1.300, [x, y] = at(side * 420, z), k = 1 / z;
      c.fillStyle = "#0b0a0a"; c.fillRect(x - 5 * k, y - 330 * k, 10 * k, 330 * k); c.fillRect(x - 46 * k, y - 312 * k, 92 * k, 9 * k);
      if (side > 0 && i % 2) { glow(c, x - 34 * k, y - 210 * k, 70 * k, "#d5251c99"); disc(c, x - 34 * k, y - 210 * k, 13 * k, "#ff4a37"); }
    }
  }

  // Two people at the window, and the night going by.
  function window_(c, u) {
    sky(c, [0, "#12303d"], [0.600, "#2b6470"], [1, "#0d1f27"]);
    land(c, x => 200 + wave(x + u * 60, [22, 80, 0], [9, 31, 2]), "#153843");
    for (let i = 0; i < 9; i++) { const x = mod(noise(i) * 900 - u * (190 + 60 * noise(i + 4)), 900) - 130; glow(c, x, 190 + 50 * noise(i + 11), 40, "#f7b04a88"); c.fillStyle = "#ffd98f"; c.fillRect(x - 22, 188 + 50 * noise(i + 11), 44, 4); }
    land(c, x => 262 + wave(x + u * 210, [10, 40, 0], [6, 13, 2]), "#0b1b22");
    const nod = 2 * Math.sin(u * 1.300);
    // A head and shoulders in profile, looking to the right.
    const person = (x, y, turn, hat) => {
      c.save(); c.translate(x, y); c.scale(turn, 1); c.fillStyle = "#08090a";
      c.beginPath(); c.moveTo(-96, 200); c.quadraticCurveTo(-92, 98, -24, 84); c.lineTo(-20, 52); c.quadraticCurveTo(-56, 30, -48, -14); c.quadraticCurveTo(-38, -60, 8, -56); c.quadraticCurveTo(40, -50, 40, -18);
      c.lineTo(41, -8); c.lineTo(54, 13); c.lineTo(43, 18); c.lineTo(45, 27); c.lineTo(41, 33); c.lineTo(42, 42); c.quadraticCurveTo(38, 56, 14, 53); c.lineTo(16, 80); c.quadraticCurveTo(78, 96, 84, 200); c.fill();
      if (hat) { c.fillRect(-66, -40, 128, 9); c.fillRect(-46, -86, 80, 50); } else disc(c, -48, -26, 23, "#08090a");
      c.restore();
    };
    person(168, 178 + nod, 1, true); person(486, 190 - nod, -1, false);
    c.fillStyle = "#08090a"; c.fillRect(0, 0, WIDE, 26); c.fillRect(0, 328, WIDE, 32); c.fillRect(0, 0, 26, HIGH); c.fillRect(614, 0, 26, HIGH); c.fillRect(26, 74, 588, 6);
  }

  // The sun comes up, and the train goes by in front of it.
  function dawn(c, u) {
    sky(c, [0, "#f0c27a"], [0.660, "#f6dfb0"], [0.670, "#e9b765"]);
    disc(c, 330, 196 - u * 9, 128, "#d5251c");
    c.fillStyle = "#2a5660"; c.fillRect(0, 240, WIDE, 120);
    for (let i = 0; i < 34; i++) { const y = 246 + i * 3.400, w = (150 - i * 2.600) * (0.550 + 0.450 * noise(i)); c.fillStyle = i % 3 ? "#d5251c" : "#f0c27a"; c.globalAlpha = 0.750 - i * 0.018; c.fillRect(330 - w + 14 * Math.sin(u * 1.600 + i * 1.900), y, w * 2, 1.800); } c.globalAlpha = 1;
    c.fillStyle = "#12100e"; c.fillRect(0, 232, WIDE, 7); for (let x = 12; x < WIDE; x += 52) c.fillRect(x, 236, 6, 22);
    train(c, 200 + u * 82, 233, 0.900, "#12100e", "#f6dfb0");
    c.strokeStyle = "#12100e"; c.lineWidth = 3; for (let i = 0; i < 5; i++) { const x = 90 + i * 34 + u * 13, y = 70 + 22 * noise(i) + i * 6, f = 7 * Math.sin(u * 7 + i * 2); c.beginPath(); c.moveTo(x - 11, y - f); c.quadraticCurveTo(x - 4, y - 4, x, y); c.quadraticCurveTo(x + 4, y - 4, x + 11, y - f); c.stroke(); }
  }

  const shots = [viaduct, lantern, rails, window_, dawn];
  // What is said, in the languages of `SEATS` in stage.js.
  const said = [null,
    { en: "Don't let it go out.", de: "Lass sie nicht ausgehen.", fr: "Ne la laisse pas s'éteindre.", el: "Μην την αφήσεις να σβήσει.", es: "No dejes que se apague.", pl: "Nie pozwól jej zgasnąć." },
    { en: "We're nearly there.", de: "Wir sind fast da.", fr: "On y est presque.", el: "Σχεδόν φτάσαμε.", es: "Ya casi llegamos.", pl: "Już prawie jesteśmy." },
    null,
    { en: "Look.", de: "Schau.", fr: "Regarde.", el: "Κοίτα.", es: "Mira.", pl: "Patrz." }];
  return { shots, said };
})();
