// Animated festival stories, loaded by index.html when a story button is used.
// Scenes are drawn in stage units: x runs from about -430 to 430 around the
// middle, y from 0 to 900, and people stand on the ground near y = 720.
(() => {
  const TAU = Math.PI * 2;
  let ctx;
  let T = 0; // Seconds since the story opened, for looping motion.
  let L, R, TOP, BOT; // Visible edges in stage units.

  // ---------- Small helpers ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  // Eased progress of `t` between two moments.
  const span = (t, a, b) => {
    const k = clamp((t - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const sway = (speed, phase = 0) => Math.sin(T * speed + phase);
  const rad = (degrees) => (degrees * Math.PI) / 180;
  // A fixed "random" number for each index, so every frame can be redrawn.
  const rnd = (i) => {
    const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const wrap = (v, size) => ((v % size) + size) % size;
  // Lightens (k > 0) or darkens (k < 0) a hex color.
  const shades = new Map();
  function shade(color, k) {
    const key = color + k;
    if (!shades.has(key)) {
      const target = k > 0 ? 255 : 0;
      const parts = [1, 3, 5].map((i) =>
        Math.round(
          mix(parseInt(color.slice(i, i + 2), 16), target, Math.abs(k)),
        )
          .toString(16)
          .padStart(2, "0"),
      );
      shades.set(key, "#" + parts.join(""));
    }
    return shades.get(key);
  }

  function at(x, y, draw, { s = 1, flip = 1, turn = 0, alpha = 1 } = {}) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(rad(turn));
    ctx.scale(s * flip, s);
    ctx.globalAlpha *= clamp(alpha);
    draw();
    ctx.restore();
  }
  const paths = new Map();
  const path = (d) => {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  };
  function shape(color, d) {
    ctx.fillStyle = color;
    ctx.fill(typeof d === "string" ? path(d) : d);
  }
  function line(color, width, d) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(typeof d === "string" ? path(d) : d);
  }
  function rope(color, width, points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
  }
  function poly(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
  }
  function oval(color, x, y, rx, ry = rx, turn = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU);
    ctx.fill();
  }
  function box(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function blend(y1, y2, ...colors) {
    const g = ctx.createLinearGradient(0, y1, 0, y2);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  function glow(x, y, r, color, alpha = 1) {
    if (r <= 0 || alpha <= 0.01) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    ctx.save();
    ctx.globalAlpha *= clamp(alpha);
    oval(g, x, y, r);
    ctx.restore();
  }
  function words(text, x, y, size, color, edge = "#00000088", max = 820) {
    ctx.save();
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    const wide = ctx.measureText(text).width;
    ctx.translate(x, y);
    if (wide > max) ctx.scale(max / wide, max / wide);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.16;
    ctx.strokeStyle = edge;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  // Something said by a character.
  function speech(x, y, text, k = 1, tail = 1) {
    if (k <= 0) return;
    at(
      x,
      y,
      () => {
        ctx.font = "700 27px system-ui, sans-serif";
        const w = ctx.measureText(text).width + 44;
        ctx.fillStyle = "#fffdf5";
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 20, -28);
        ctx.arcTo(w / 2, -28, w / 2, 28, 24);
        ctx.arcTo(w / 2, 28, -w / 2, 28, 24);
        ctx.lineTo(tail * 30 + 14, 28);
        ctx.lineTo(tail * 44, 52);
        ctx.lineTo(tail * 30 - 14, 28);
        ctx.arcTo(-w / 2, 28, -w / 2, -28, 24);
        ctx.arcTo(-w / 2, -28, w / 2, -28, 24);
        ctx.fill();
        ctx.fillStyle = "#2a1a33";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 0, 1);
      },
      { s: k, alpha: k },
    );
  }

  // ---------- Sky, land and weather ----------
  const sky = (...colors) =>
    box(blend(TOP, 740, ...colors), L, TOP, R - L, BOT - TOP);
  function stars(alpha = 1) {
    ctx.fillStyle = "#ffffff";
    ctx.save();
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = alpha * (0.35 + 0.6 * Math.abs(sway(0.7 + rnd(i), i)));
      const r = 1 + rnd(i + 300) * 1.8;
      ctx.fillRect(mix(L, R, rnd(i)), mix(TOP, 520, rnd(i + 100)), r, r);
    }
    ctx.restore();
  }
  function moon(x, y, r, color = "#fff2c4") {
    glow(x, y, r * 3, "#ffe9a8", 0.45);
    oval(color, x, y, r);
    oval("#e9d59a77", x - r * 0.3, y - r * 0.25, r * 0.2);
    oval("#e9d59a77", x + r * 0.3, y + r * 0.2, r * 0.28);
    oval("#e9d59a77", x - r * 0.2, y + r * 0.45, r * 0.14);
  }
  function crescent(x, y, r) {
    glow(x, y, r * 3.4, "#ffe9a8", 0.5);
    at(
      x,
      y,
      () => shape("#ffe9a8", "M30 -95A100 100 0 1 0 30 95A78 78 0 1 1 30 -95Z"),
      {
        s: r / 100,
        turn: -20,
      },
    );
  }
  function sun(x, y, r, rays = true) {
    glow(x, y, r * 4, "#ffcf5a", 0.6);
    if (rays)
      for (let i = 0; i < 16; i++)
        at(
          x,
          y,
          () =>
            poly("#ffcf5a", [
              [-r * 0.12, -r * 1.2],
              [0, -r * (i % 2 ? 1.6 : 1.85)],
              [r * 0.12, -r * 1.2],
            ]),
          { turn: i * 22.5 + T * 8 },
        );
    oval(blend(y - r, y + r, "#fff0a8", "#ffb52e"), x, y, r);
  }
  function cloud(x, y, s, color) {
    at(
      x,
      y,
      () =>
        shape(
          color,
          "M-90 30A34 34 0 0 1 -84 -36A58 58 0 0 1 20 -58A46 46 0 0 1 92 -26A30 30 0 0 1 92 30Z",
        ),
      { s },
    );
  }
  function clouds(y, color, count = 5, speed = 12, size = 1) {
    const wide = R - L + 500;
    for (let i = 0; i < count; i++)
      cloud(
        L - 250 + wrap((i + rnd(i) * 0.6) * (wide / count) + T * speed, wide),
        y + (rnd(i + 40) - 0.5) * 110,
        size * (0.7 + rnd(i + 80) * 0.8),
        color,
      );
  }
  function hills(y, height, color, seed = 0, detail = 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(L, BOT);
    for (let x = L; x <= R + 20; x += 20)
      ctx.lineTo(
        x,
        y -
          height *
            (0.5 +
              0.3 * Math.sin(x * 0.006 * detail + seed) +
              0.2 * Math.sin(x * 0.017 * detail + seed * 2.3)),
      );
    ctx.lineTo(R + 20, BOT);
    ctx.fill();
  }
  function peaks(y, height, color, snow, seed = 0) {
    for (let i = -4; i <= 4; i++) {
      const x = i * 230 + rnd(seed + i) * 90;
      const h = height * (0.65 + rnd(seed + i + 50) * 0.5);
      poly(color, [
        [x - 240, y],
        [x, y - h],
        [x + 240, y],
      ]);
      if (snow)
        poly(snow, [
          [x - 74, y - h * 0.69],
          [x, y - h],
          [x + 74, y - h * 0.69],
          [x + 36, y - h * 0.75],
          [x + 8, y - h * 0.64],
          [x - 30, y - h * 0.76],
        ]);
    }
  }
  const ground = (color, y = 690) =>
    box(blend(y, BOT, color, shade(color, -0.35)), L, y, R - L, BOT - y);
  function water(y, color, rough = 8) {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = shade(color, 0.12 - k * 0.1);
      ctx.beginPath();
      ctx.moveTo(L, BOT);
      for (let x = L; x <= R + 20; x += 20)
        ctx.lineTo(
          x,
          y +
            k * 46 +
            Math.sin(x * 0.018 + T * (1.6 - k * 0.2) + k * 2) * rough,
        );
      ctx.lineTo(R + 20, BOT);
      ctx.fill();
    }
  }
  function rain(amount = 1, slant = 0.22) {
    ctx.save();
    ctx.globalAlpha *= 0.5;
    ctx.strokeStyle = "#bfe0ff";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const tall = BOT - TOP + 100;
    const wide = R - L + 400;
    for (let i = 0; i < 190 * amount; i++) {
      const y =
        TOP - 50 + wrap(rnd(i) * tall + T * (1100 + rnd(i + 9) * 500), tall);
      const x = L - 200 + wrap(rnd(i + 500) * wide + y * slant, wide);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 34 * slant, y - 34);
    }
    ctx.stroke();
    ctx.restore();
  }
  // One soft flash per strike, a few seconds apart.
  function lightning(every = 3.1, seed = 0) {
    const n = Math.floor(T / every);
    const age = T - n * every;
    if (age > 0.6) return;
    const fade = 1 - age / 0.6;
    ctx.save();
    ctx.globalAlpha *= fade * 0.22;
    box("#dfe8ff", L, TOP, R - L, BOT - TOP);
    ctx.globalAlpha = fade;
    let x = mix(L * 0.8, R * 0.8, rnd(n + seed));
    let y = TOP;
    const points = [[x, y]];
    while (y < 420) {
      x += (rnd(n * 31 + y) - 0.5) * 90;
      y += 44;
      points.push([x, y]);
    }
    rope("#9db4ff66", 16, points);
    rope("#ffffff", 4.5, points);
    ctx.restore();
  }
  function flame(
    x,
    y,
    size,
    seed = 0,
    colors = ["#ff5a1f", "#ff9d1c", "#ffe27a"],
  ) {
    if (size <= 0.02) return;
    glow(x, y - 40 * size, 150 * size, "#ff8a1f", 0.45 + 0.08 * sway(9, seed));
    colors.forEach((color, k) => {
      const s = size * (1 - k * 0.27);
      const lean = sway(6 + k, seed + k) * 9;
      const tall = 118 + sway(8.3 + k * 2, seed * 1.7) * 16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - 34 * s, y);
      ctx.bezierCurveTo(
        x - 52 * s,
        y - 46 * s,
        x + (lean - 16) * s,
        y - 58 * s,
        x + lean * s,
        y - tall * s,
      );
      ctx.bezierCurveTo(
        x + (lean + 12) * s,
        y - 66 * s,
        x + 52 * s,
        y - 46 * s,
        x + 34 * s,
        y,
      );
      ctx.quadraticCurveTo(x, y + 16 * s, x - 34 * s, y);
      ctx.fill();
    });
    ctx.fillStyle = "#ffd76a";
    for (let i = 0; i < 6; i++) {
      const age = wrap(T * 0.7 + rnd(seed + i), 1);
      ctx.save();
      ctx.globalAlpha *= 1 - age;
      ctx.fillRect(
        x + (rnd(seed + i + 7) - 0.5) * 80 * size + Math.sin(age * 9 + i) * 8,
        y - (50 + age * 190) * size,
        4 * size + 1,
        4 * size + 1,
      );
      ctx.restore();
    }
  }
  // A camp fire or pyre on crossed logs.
  function bonfire(x, y, size, seed = 0) {
    at(
      x,
      y,
      () => {
        for (const [a, b] of [
          [-70, 60],
          [70, -60],
          [-40, 74],
        ])
          rope("#5b3418", 15, [
            [a, 4],
            [b, -26],
          ]);
      },
      { s: size },
    );
    flame(x - 26 * size, y - 10 * size, size * 0.8, seed + 3);
    flame(x + 28 * size, y - 10 * size, size * 0.75, seed + 8);
    flame(x, y - 10 * size, size * 1.15, seed);
  }
  const PARTY = [
    "#ffd23f",
    "#ff4f8b",
    "#3dbbff",
    "#8f6bff",
    "#2fd180",
    "#ff8a1f",
  ];
  function fireworks(count = 4, top = 90, colors = PARTY) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const life = 2.3;
      const time = T + i * (life / count) + rnd(i);
      const n = Math.floor(time / life);
      const age = time - n * life;
      const id = n * 17 + i * 5;
      const x = mix(L * 0.85, R * 0.85, rnd(id));
      const y = top + rnd(id + 1) * 190;
      if (age < 0.5) {
        const k = age / 0.5;
        ctx.globalAlpha = k;
        oval("#ffe9a8", x, mix(560, y, 1 - (1 - k) ** 2), 4);
        continue;
      }
      const k = (age - 0.5) / (life - 0.5);
      const reach = (150 + rnd(id + 2) * 70) * (1 - (1 - k) ** 3);
      ctx.globalAlpha = 1 - k * k;
      ctx.strokeStyle = colors[Math.floor(rnd(id + 3) * colors.length)];
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let j = 0; j < 26; j++) {
        const a = (j / 26) * TAU;
        const far = reach * (j % 2 ? 1 : 0.62);
        const drop = k * k * 50;
        ctx.moveTo(x + Math.cos(a) * far, y + Math.sin(a) * far + drop);
        ctx.lineTo(
          x + Math.cos(a) * far * 0.86,
          y + Math.sin(a) * far * 0.86 + drop,
        );
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function petals(
    count = 40,
    colors = ["#ff9d1c", "#ff6f91", "#ffd23f"],
    alpha = 1,
  ) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const tall = BOT - TOP + 60;
    for (let i = 0; i < count; i++) {
      const y =
        TOP - 30 + wrap(rnd(i) * tall + T * (70 + rnd(i + 3) * 70), tall);
      const x = mix(L, R, rnd(i + 200)) + sway(1.2, i) * 30;
      oval(colors[i % colors.length], x, y, 9, 5, T * 1.5 + i);
    }
    ctx.restore();
  }
  function snow(count = 70) {
    const tall = BOT - TOP + 40;
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < count; i++)
      oval(
        "#ffffffcc",
        mix(L, R, rnd(i)) + sway(0.8, i) * 24,
        TOP - 20 + wrap(rnd(i + 90) * tall + T * (45 + rnd(i + 5) * 45), tall),
        2 + rnd(i + 8) * 3,
      );
  }
  function sparkles(x, y, spread, count = 14, color = "#fff3b0") {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const a = rnd(i) * TAU + T * 0.25;
      const far = spread * (0.35 + rnd(i + 20) * 0.75);
      ctx.globalAlpha = Math.abs(sway(2 + rnd(i) * 2, i * 2));
      const [px, py, r] = [x + Math.cos(a) * far, y + Math.sin(a) * far, 9];
      poly(color, [
        [px, py - r],
        [px + 2.4, py - 2.4],
        [px + r, py],
        [px + 2.4, py + 2.4],
        [px, py + r],
        [px - 2.4, py + 2.4],
        [px - r, py],
        [px - 2.4, py - 2.4],
      ]);
    }
    ctx.restore();
  }

  // ---------- Buildings and things ----------
  function tree(x, y, s = 1, leaf = "#2f7d43", trunk = "#6b4423") {
    at(
      x,
      y,
      () => {
        shape(trunk, "M-13 0Q-7 -60 -11 -110H11Q7 -60 15 0Z");
        for (const [a, b, r, k] of [
          [-42, -128, 46, -0.12],
          [44, -132, 44, -0.12],
          [0, -178, 56, 0],
          [-24, -142, 42, 0.08],
          [28, -150, 38, 0.08],
        ])
          oval(shade(leaf, k), a + sway(0.9, x) * 3, b, r, r * 0.9);
      },
      { s },
    );
  }
  function palm(x, y, s = 1) {
    at(
      x,
      y,
      () => {
        line("#8a5a30", 16, "M0 0Q14 -90 -4 -190");
        for (const a of [-155, -120, -70, -25, 5, 185])
          at(-4, -190, () => shape("#2f8a4a", "M0 0Q50 -34 104 6Q50 -6 0 8Z"), {
            turn: a + sway(1, x + a) * 3,
          });
      },
      { s },
    );
  }
  function pine(x, y, s = 1, color = "#1f5a3d") {
    at(
      x,
      y,
      () => {
        box("#5b3a1e", -8, -26, 16, 26);
        for (let i = 0; i < 3; i++)
          poly(shade(color, i * 0.07), [
            [-58 + i * 13, -22 - i * 44],
            [0, -108 - i * 44],
            [58 - i * 13, -22 - i * 44],
          ]);
      },
      { s },
    );
  }
  function hut(x, y, s = 1, wall = "#c98f56", roof = "#8a5a2b", lit = false) {
    at(
      x,
      y,
      () => {
        box(wall, -70, -88, 140, 88);
        shape(roof, "M-98 -80Q-50 -150 0 -166Q50 -150 98 -80Z");
        line(
          shade(roof, -0.25),
          3,
          "M-60 -84L-20 -146M-20 -84L-6 -150M20 -84L6 -150M60 -84L20 -146",
        );
        shape("#4a2a14", "M-20 0V-46A20 20 0 0 1 20 -46V0Z");
        if (lit) {
          shape("#ffcf5a", "M-20 0V-46A20 20 0 0 1 20 -46V0Z");
          glow(0, -30, 90, "#ffb52e", 0.5);
        }
      },
      { s },
    );
  }
  // An Indian palace or temple front with domes.
  function palace(
    x,
    y,
    s = 1,
    wall = "#e8b878",
    dome = "#d98a3a",
    lit = false,
  ) {
    at(
      x,
      y,
      () => {
        const pane = lit ? "#ffd76a" : shade(wall, -0.45);
        const top = (cx, cy, r) => {
          shape(
            dome,
            new Path2D(
              `M${cx - r} ${cy}C${cx - r * 1.25} ${cy - r * 0.9} ${cx - r * 0.3} ${cy - r * 1.2} ${cx} ${cy - r * 1.8}C${cx + r * 0.3} ${cy - r * 1.2} ${cx + r * 1.25} ${cy - r * 0.9} ${cx + r} ${cy}Z`,
            ),
          );
          rope("#ffd23f", 4, [
            [cx, cy - r * 1.7],
            [cx, cy - r * 2.2],
          ]);
          oval("#ffd23f", cx, cy - r * 2.2, 5);
        };
        const arch = (cx, cy, w, h) => {
          ctx.fillStyle = pane;
          ctx.beginPath();
          ctx.moveTo(cx - w, cy);
          ctx.lineTo(cx - w, cy - h);
          ctx.quadraticCurveTo(cx - w, cy - h - w, cx, cy - h - w * 1.6);
          ctx.quadraticCurveTo(cx + w, cy - h - w, cx + w, cy - h);
          ctx.lineTo(cx + w, cy);
          ctx.fill();
        };
        for (const side of [-1, 1]) {
          box(shade(wall, -0.1), side * 210 - 38, -250, 76, 250);
          top(side * 210, -250, 38);
          arch(side * 210, -150, 15, 40);
          arch(side * 210, -30, 15, 40);
          box(wall, side < 0 ? -174 : 74, -170, 100, 170);
          top(side * 124, -170, 26);
          arch(side * 124, -20, 24, 70);
        }
        box(shade(wall, 0.06), -78, -230, 156, 230);
        top(0, -230, 74);
        box(shade(wall, -0.18), -86, -236, 172, 12);
        arch(0, 0, 40, 96);
        arch(-48, -150, 12, 26);
        arch(48, -150, 12, 26);
        if (lit) glow(0, -80, 260, "#ffb52e", 0.35);
      },
      { s },
    );
  }
  function diya(x, y, s = 1) {
    glow(x, y - 14 * s, 44 * s, "#ffb52e", 0.55 + 0.12 * sway(8, x));
    at(
      x,
      y,
      () => {
        shape("#b5531c", "M-20 -9Q0 -3 24 -13Q16 9 0 9Q-15 9 -20 -9Z");
        const lean = sway(7, x) * 2;
        shape(
          "#ffd23f",
          new Path2D(`M10 -12Q3 -22 ${12 + lean} -38Q23 -20 16 -12Z`),
        );
      },
      { s },
    );
  }
  // Marigolds on a thread between two points.
  function toran(x1, y1, x2, y2, sag = 40, colors = ["#ff8a00", "#ffc21c"]) {
    const n = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 24));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const x = mix(x1, x2, k);
      const y = mix(y1, y2, k) + Math.sin(k * Math.PI) * sag;
      oval(colors[i % 2], x, y, 13);
      oval(shade(colors[i % 2], 0.35), x, y, 6);
    }
  }
  function bunting(y, colors = PARTY, sag = 34) {
    const step = 46;
    for (let i = 0, x = L; x < R; i++, x += step) {
      const dip = (v) => y + Math.abs(Math.sin((v * Math.PI) / 460)) * sag;
      poly(colors[i % colors.length], [
        [x + 4, dip(x)],
        [x + step - 4, dip(x + step)],
        [x + step / 2 + sway(2, i) * 4, dip(x + step / 2) + 44],
      ]);
    }
  }
  function kite(x, y, s, a, b, turn = 0, tail = 1) {
    at(
      x,
      y,
      () => {
        poly(a, [
          [0, -60],
          [50, 0],
          [0, 60],
          [-50, 0],
        ]);
        poly(b, [
          [0, -60],
          [50, 0],
          [0, 0],
        ]);
        poly(b, [
          [0, 60],
          [-50, 0],
          [0, 0],
        ]);
        line("#5b3a1e", 3, "M0 -60V60M-50 0Q0 -36 50 0");
        const points = [];
        for (let i = 0; i <= 12; i++)
          points.push([Math.sin(T * 5 - i * 0.6) * i * 1.3 * tail, 60 + i * 7]);
        rope(a, 7, points);
      },
      { s, turn },
    );
  }

  // ---------- People ----------
  const GOLD = "#f2b431";
  const SKIN = ["#c98a5b", "#b5764a", "#dba274", "#a4663d", "#e3b088"];
  // Everyday arm poses as [shoulder, elbow] in degrees: 0 hangs down, 90 points
  // outwards and 180 up; the elbow bends further out, or inwards if negative.
  const NAMASTE = [
    [26, -132],
    [26, -132],
  ];
  const CHEER = [
    [150, 12],
    [150, 12],
  ];
  const REST = [
    [14, -8],
    [14, -8],
  ];

  function person(x, y, o = {}) {
    const {
      s = 1,
      flip = 1,
      turn = 0,
      alpha = 1,
      skin = SKIN[0],
      hair = "#1d1420",
      top = null,
      bottom = "#f08a24",
      trim = GOLD,
      style = "dhoti",
      legs = "stand",
      step = 0,
      arms = REST,
      more = [],
      hold = [],
      halo,
      child = false,
      mood = "smile",
      look = 0,
      behind,
      over,
      garland,
      scarf,
      jewels = false,
      lift = 0,
    } = o;
    const sit = legs === "sit" ? 96 : legs === "kneel" ? 62 : 0;
    const dark = shade(bottom, -0.22);
    const hands = [];

    const limb = (side, [a, b], prop, color) => {
      const sx = side * 35;
      const sy = -203;
      const ex = sx + side * Math.sin(rad(a)) * 54;
      const ey = sy + Math.cos(rad(a)) * 54;
      const hx = ex + side * Math.sin(rad(a + b)) * 52;
      const hy = ey + Math.cos(rad(a + b)) * 52;
      const sleeve = color || top;
      rope(shade(skin, -0.08), 17, [
        [sx, sy],
        [ex, ey],
      ]);
      rope(shade(skin, -0.03), 14, [
        [ex, ey],
        [hx, hy],
      ]);
      if (sleeve) {
        const far = style === "robe" || style === "suit" ? 0.86 : 0;
        rope(sleeve, 21, [
          [sx, sy],
          [mix(sx, ex, far ? 1 : 0.62), mix(sy, ey, far ? 1 : 0.62)],
          ...(far ? [[mix(ex, hx, far), mix(ey, hy, far)]] : []),
        ]);
      } else if (jewels) {
        rope(trim, 19, [
          [mix(sx, ex, 0.55), mix(sy, ey, 0.55)],
          [mix(sx, ex, 0.66), mix(sy, ey, 0.66)],
        ]);
      }
      if (jewels || style === "sari" || style === "lehenga")
        rope(trim, 16, [
          [mix(ex, hx, 0.78), mix(ey, hy, 0.78)],
          [mix(ex, hx, 0.86), mix(ey, hy, 0.86)],
        ]);
      oval(skin, hx, hy, 9.5);
      if (prop) at(hx, hy, () => prop(rad(a + b) * side), {});
      return [hx, hy];
    };

    const leg = (side) => {
      // `step` swings the feet for walking and dancing.
      const swing = Math.sin(step + (side > 0 ? Math.PI : 0));
      const up = Math.max(0, swing) * (legs === "dance" ? 46 : 14);
      const fx =
        side * 17 +
        (legs === "walk"
          ? Math.cos(step + (side > 0 ? Math.PI : 0)) * 24
          : side * up * 0.3);
      const fy = -6 - up;
      const kx =
        mix(side * 13, fx, 0.5) +
        (legs === "dance" ? side * up * 0.55 : up * 0.7);
      const ky = -68 - up * 0.4;
      if (style === "suit") {
        rope(bottom, 23, [
          [side * 13, -128],
          [kx, ky],
          [fx, fy - 8],
        ]);
        oval("#2b1c17", fx + 5, fy + 1, 15, 8);
        return;
      }
      rope(shade(skin, -0.1), 14, [
        [kx, ky],
        [fx, fy - 4],
      ]);
      oval(skin, fx + 4, fy, 13, 6.5);
      if (jewels)
        rope(trim, 15, [
          [mix(kx, fx, 0.8), mix(ky, fy, 0.8)],
          [mix(kx, fx, 0.84), mix(ky, fy, 0.84)],
        ]);
      rope(side < 0 ? dark : bottom, 37, [
        [side * 13, -122],
        [kx, ky + 4],
      ]);
    };

    const skirt = () => {
      const w =
        style === "lehenga"
          ? 78 + Math.abs(sway(3, x)) * 14
          : style === "robe"
            ? 44
            : 50;
      const shift = Math.sin(step) * (style === "lehenga" ? 14 : 6);
      for (const side of [-1, 1])
        oval(skin, side * 14 + shift * 0.4, -4, 11, 6);
      const hem = new Path2D(
        `M-25 -134C-32 -90 ${-w + shift} -50 ${-w + shift} -10Q${shift} 8 ${w + shift} -10C${w + shift} -50 32 -90 25 -134Z`,
      );
      shape(blend(-134, 0, bottom, dark), hem);
      line(
        shade(bottom, -0.32),
        2.5,
        new Path2D(
          `M-8 -128Q-14 -70 ${-w * 0.42 + shift} -6M0 -128Q0 -70 ${shift} -2M8 -128Q14 -70 ${w * 0.42 + shift} -6`,
        ),
      );
      line(
        trim,
        7,
        new Path2D(`M${-w + shift + 2} -14Q${shift} 3 ${w + shift - 2} -14`),
      );
      if (style === "lehenga")
        line(
          shade(trim, 0.35),
          4,
          new Path2D(
            `M${-w * 0.86 + shift} -36Q${shift} -20 ${w * 0.86 + shift} -36`,
          ),
        );
    };

    const lower = () => {
      if (legs === "none") return;
      if (sit) {
        shape(
          dark,
          "M-28 -134Q-34 -108 -74 -98Q-92 -84 -66 -76L60 -88L28 -134Z",
        );
        shape(
          bottom,
          "M28 -134Q34 -108 74 -98Q92 -84 66 -76Q0 -64 -58 -84Q-20 -116 -26 -134Z",
        );
        line(trim, 5, "M-58 -82Q0 -66 68 -79");
        oval(skin, -60, -79, 14, 7);
        oval(skin, 62, -76, 14, 7);
        return;
      }
      if (style === "sari" || style === "lehenga" || style === "robe")
        return skirt();
      leg(-1);
      leg(1);
      if (style === "dhoti") {
        shape(bottom, "M-27 -136H27L16 -92Q12 -50 2 -44Q-10 -50 -16 -92Z");
        line(trim, 5, "M0 -128Q5 -80 1 -46");
      }
    };

    const torso = () => {
      const bare = !top;
      const body =
        style === "robe" || style === "suit"
          ? "M-39 -212Q0 -222 39 -212Q38 -166 29 -126H-29Q-38 -166 -39 -212Z"
          : "M-39 -212Q0 -222 39 -212Q38 -172 25 -130H-25Q-38 -172 -39 -212Z";
      shape(
        blend(-216, -126, bare ? skin : top, shade(bare ? skin : top, -0.14)),
        body,
      );
      if (bare) {
        line(
          shade(skin, -0.2),
          2,
          "M0 -192V-146M-20 -180Q-10 -173 -3 -181M20 -180Q10 -173 3 -181",
        );
      } else if (style === "sari" || style === "lehenga") {
        // Midriff, then the end of the sari over one shoulder.
        if (o.plain) {
          line(shade(top, 0.45), 4, "M-20 -213Q0 -186 20 -213M0 -196V-140");
          line(
            shade(top, -0.3),
            2.5,
            "M-7 -188L7 -178M7 -188L-7 -178M-7 -168L7 -158M7 -168L-7 -158",
          );
        } else {
          shape(skin, "M-30 -160H30L26 -136H-26Z");
          shape(
            scarf || bottom,
            "M-25 -132L-29 -152Q6 -172 22 -217L41 -212Q38 -166 25 -132Z",
          );
          line(trim, 4, "M-27 -150Q8 -170 23 -216");
        }
      } else if (style === "suit") {
        line(shade(top, -0.3), 3, "M0 -214V-128");
      }
      box(trim, -27, -138, 54, 10);
      if (scarf && style !== "sari" && style !== "lehenga") {
        line(scarf, 12, "M-37 -208Q-20 -160 24 -140");
        line(shade(scarf, 0.3), 3, "M-34 -200Q-16 -156 26 -136");
      }
      if (jewels) {
        line(trim, 6, "M-24 -210Q0 -176 24 -210");
        line(shade(trim, 0.3), 4, "M-18 -211Q0 -192 18 -211");
        oval("#d81f4a", 0, -189, 5);
      }
      if (garland)
        for (let i = 0; i <= 12; i++) {
          const k = i / 12;
          oval(
            i % 2 ? garland : shade(garland, 0.35),
            mix(-29, 29, k),
            -208 + Math.sin(k * Math.PI) * 74,
            7,
          );
        }
    };

    at(
      x,
      y + sit * s,
      () => {
        if (halo) glow(0, -240, 150, halo, 0.85);
        if (behind) behind();
        if (lift) ctx.translate(0, -lift);
        for (const [side, a, b, prop] of more) limb(side, [a, b], prop);
        at(0, 0, () => face(o, true), {});
        if (!sit) lower();
        torso();
        if (sit) lower();
        box(shade(skin, -0.12), -10, -228, 20, 20);
        at(
          0,
          child ? -214 : -222,
          () => {
            ctx.translate(0, child ? 214 : 222);
            face(o, false);
          },
          { s: child ? 1.32 : 1.08 },
        );
        hands.push(limb(-1, arms[0], hold[0]), limb(1, arms[1], hold[1]));
        if (over) over(hands);
      },
      { s, flip, turn, alpha },
    );
  }

  // Head, hair, crown and expression. The back layer goes behind the body.
  function face(o, back) {
    const {
      skin = SKIN[0],
      hair = "#1d1420",
      crown,
      cut = "short",
      beard,
      moustache,
      mark,
      mood = "smile",
      look = 0,
      head,
      veil,
      heads = 1,
      earrings = o.jewels,
      hat = "#c4202f",
      horns = "#f3e3c0",
    } = o;
    if (back) {
      if (cut === "long")
        shape(
          hair,
          "M-33 -262Q-44 -200 -34 -158Q0 -146 34 -158Q44 -200 33 -262Z",
        );
      if (cut === "matted")
        for (const [a, b] of [
          [-34, -170],
          [-24, -156],
          [24, -156],
          [34, -170],
        ])
          rope(hair, 13, [
            [a * 0.7, -262],
            [a * 1.15, -210],
            [a, b],
          ]);
      if (veil)
        shape(
          veil,
          "M-36 -262Q-54 -190 -46 -130H46Q54 -190 36 -262Q0 -316 -36 -262Z",
        );
      return;
    }
    if (head) return HEADS[head](o);
    // Ravana's other heads stand beside the middle one.
    if (heads > 1)
      for (let i = heads > 4 ? 4 : 1; i >= 1; i--)
        for (const side of [-1, 1])
          at(
            side * i * 45,
            i * 3,
            () => face({ ...o, heads: 1, crown: "small" }, false),
            {
              s: 1 - i * 0.05,
            },
          );

    const eye = look * 5;
    for (const side of [-1, 1]) {
      oval(shade(skin, -0.06), side * 30, -254, 6, 9);
      if (earrings) oval(GOLD, side * 32, -241, 5, 7);
    }
    if (cut === "bun") oval(hair, 0, -301, 17, 14);
    oval(hair, 0, -266, 33, 33);
    shape(
      blend(-290, -216, skin, shade(skin, -0.08)),
      "M-29 -268Q-30 -290 0 -290Q30 -290 29 -268Q31 -238 14 -223Q0 -214 -14 -223Q-31 -238 -29 -268Z",
    );
    if (beard)
      shape(
        beard,
        "M-29 -252Q-22 -238 -11 -240Q0 -246 11 -240Q22 -238 29 -252Q31 -224 12 -204Q0 -192 -12 -204Q-31 -224 -29 -252Z",
      );
    // Hairline.
    if (cut !== "none")
      shape(
        hair,
        "M-31 -262Q-34 -300 0 -300Q34 -300 31 -262Q24 -282 2 -284Q-22 -282 -31 -262Z",
      );

    const angry = mood === "angry";
    for (const side of [-1, 1]) {
      const ex = side * 11.5 + eye;
      if (mood === "sleep" || mood === "calm")
        line(
          "#2a1710",
          2.6,
          new Path2D(`M${ex - 6} -257Q${ex} -252 ${ex + 6} -257`),
        );
      else {
        oval("#ffffff", ex, -257, 6.6, 4.8);
        oval("#2a1710", ex + look * 2, -257, 3.5, 4);
        line(
          "#2a1710",
          2.2,
          new Path2D(`M${ex - 7} -258Q${ex} -264 ${ex + 7} -258`),
        );
      }
      line(
        beard || (hair === "#1d1420" ? "#2a1710" : hair),
        3,
        angry
          ? new Path2D(`M${side * 19 + eye} -272L${side * 5 + eye} -265`)
          : mood === "sad"
            ? new Path2D(`M${side * 18 + eye} -266L${side * 6 + eye} -272`)
            : new Path2D(
                `M${side * 18 + eye} -268Q${side * 12 + eye} -273 ${side * 5 + eye} -269`,
              ),
      );
    }
    line(
      shade(skin, -0.25),
      2.2,
      new Path2D(`M${eye} -254L${eye + 3} -245L${eye - 1} -244`),
    );
    const mx = eye * 0.8;
    if (mood === "open" || (angry && !o.closed)) {
      oval("#5a1420", mx, -232, 7.5, mood === "open" ? 6.5 : 5);
      box("#ffffff", mx - 5, -237, 10, 2.6);
    } else
      line(
        "#8f2f2a",
        2.8,
        mood === "sad"
          ? new Path2D(`M${mx - 7} -230Q${mx} -236 ${mx + 7} -230`)
          : new Path2D(`M${mx - 8} -235Q${mx} -227 ${mx + 8} -235`),
      );
    if (moustache)
      line(
        moustache,
        5,
        new Path2D(
          `M${mx - 17} -243Q${mx - 9} -236 ${mx} -240Q${mx + 9} -236 ${mx + 17} -243`,
        ),
      );

    if (mark === "dot") oval("#d81f2f", eye, -273, 3.2);
    if (mark === "vishnu") {
      line(
        "#fff3d0",
        2.6,
        new Path2D(`M${eye - 4} -282V-270Q${eye} -265 ${eye + 4} -270V-282`),
      );
      line("#d81f2f", 2.4, new Path2D(`M${eye} -281V-270`));
    }
    if (mark === "shiva") {
      line(
        "#f3efe6",
        2.2,
        new Path2D(
          `M${eye - 11} -281H${eye + 11}M${eye - 11} -276H${eye + 11}M${eye - 11} -271H${eye + 11}`,
        ),
      );
      oval("#d81f2f", eye, -276, 2.8, 5);
    }

    if (crown) CROWNS[crown](o, hat, horns);
  }

  const CROWNS = {
    // Tall jewelled crown of gods and kings.
    mukut() {
      shape(
        blend(-352, -276, "#ffe58a", "#e39a1c"),
        "M-33 -276Q-37 -296 -31 -308L-20 -298L-14 -326L0 -356L14 -326L20 -298L31 -308Q37 -296 33 -276Q0 -290 -33 -276Z",
      );
      line("#b8720f", 2.6, "M-32 -282Q0 -296 32 -282");
      oval("#d81f4a", 0, -306, 6, 8);
      oval("#1c9c5b", -18, -291, 3.6);
      oval("#1c9c5b", 18, -291, 3.6);
      oval("#fff3b0", 0, -354, 4.5);
    },
    small() {
      shape(
        "#f2b431",
        "M-29 -278L-32 -300L-14 -292L0 -314L14 -292L32 -300L29 -278Q0 -290 -29 -278Z",
      );
      oval("#d81f4a", 0, -293, 4);
    },
    tiara(o) {
      line(GOLD, 5, "M-30 -276Q0 -298 30 -276");
      oval("#d81f4a", 0, -287, 4.5);
      oval(GOLD, 0, -276, 3.4);
    },
    peacock() {
      line(GOLD, 9, "M-31 -278Q0 -296 31 -278");
      oval("#d81f4a", 0, -289, 4.5);
      at(10, -292, () => plume(), { s: 0.62, turn: 16 });
    },
    turban(o, hat) {
      shape(hat, "M-37 -272Q-44 -312 0 -318Q44 -312 37 -272Q0 -292 -37 -272Z");
      line(
        shade(hat, -0.25),
        3,
        "M-35 -282Q0 -300 32 -306M-30 -300Q4 -312 36 -286",
      );
      oval(GOLD, 0, -298, 6);
      shape(shade(hat, 0.3), "M0 -304Q8 -330 -4 -344Q-14 -322 0 -304Z");
    },
    jata(o) {
      const hair = o.hair || "#1d1420";
      oval(hair, 0, -306, 25, 19);
      oval(shade(hair, 0.12), 0, -326, 16, 14);
      line("#8a5a30", 5, "M-26 -295Q0 -305 26 -295");
      at(
        27,
        -312,
        () => shape("#fff2c4", "M8 -17A18 18 0 1 0 8 17A14 14 0 1 1 8 -17Z"),
        {
          turn: -25,
        },
      );
      line("#9fd8ff", 4, "M-2 -338Q-14 -356 -24 -344");
    },
    horns(o, hat, horns) {
      for (const flip of [-1, 1])
        at(
          0,
          0,
          () => shape(horns, "M16 -290Q50 -296 52 -340Q70 -296 30 -274Z"),
          { flip },
        );
    },
    buffalo(o, hat, horns) {
      for (const flip of [-1, 1])
        at(
          0,
          0,
          () => {
            shape(horns, "M14 -288Q76 -286 84 -350Q102 -280 28 -266Z");
            line("#0006", 2.5, "M44 -290L48 -274M62 -300L68 -282");
          },
          { flip },
        );
    },
    wreath(o, hat) {
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        oval(
          ["#ff6f91", "#ffd23f", "#ffffff"][i % 3],
          Math.cos(a) * 32,
          -276 + Math.sin(a) * 16,
          8,
        );
      }
    },
    hat(o, hat) {
      shape(hat, "M-24 -284Q-22 -322 0 -322Q22 -322 24 -284Z");
      oval(hat, 0, -283, 44, 9);
      line(GOLD, 5, "M-24 -291Q0 -284 24 -291");
    },
    cone(o, hat) {
      shape(hat, "M-52 -276Q0 -328 52 -276Q0 -266 -52 -276Z");
      line(
        shade(hat, -0.25),
        2.5,
        "M0 -304L-28 -275M0 -304L28 -275M0 -304V-271",
      );
    },
    witch(o, hat) {
      shape(hat, "M-26 -284Q-6 -330 16 -366Q14 -322 26 -284Z");
      oval(hat, 0, -283, 50, 9);
      line("#ff8a1f", 6, "M-25 -291Q0 -284 25 -291");
    },
    inca() {
      line("#c4202f", 12, "M-31 -282Q0 -296 31 -282");
      for (let i = -4; i <= 4; i++)
        at(
          i * 7,
          -290,
          () =>
            shape(
              ["#ffd23f", "#e4312b", "#1c9c5b"][(i + 9) % 3],
              "M-6 0Q-10 -36 0 -62Q10 -36 6 0Z",
            ),
          {
            turn: i * 13,
          },
        );
      oval("#ffd23f", 0, -287, 9);
    },
    hood(o, hat) {
      ctx.strokeStyle = hat;
      line(hat, 16, "M-31 -226Q-44 -300 0 -302Q44 -300 31 -226");
    },
    cap(o, hat) {
      shape(hat, "M-27 -282Q-26 -308 0 -309Q26 -308 27 -282Q0 -292 -27 -282Z");
    },
  };

  function plume() {
    line("#7a8f3a", 5, "M0 0Q-4 -40 0 -80");
    shape("#2f8f4e", "M0 -120Q34 -92 24 -58Q0 -34 -24 -58Q-34 -92 0 -120Z");
    oval("#c98a1b", 0, -78, 18, 21);
    oval("#18b7bd", 0, -76, 13, 15);
    oval("#17329b", 0, -73, 8, 9.5);
  }

  // Heads that are not human.
  const HEADS = {
    elephant(o) {
      const skin = o.skin || "#e8a07c";
      for (const flip of [-1, 1])
        at(
          0,
          0,
          () => {
            shape(
              shade(skin, -0.1),
              "M20 -286Q84 -300 80 -248Q74 -206 34 -222Q18 -240 20 -286Z",
            );
            shape(
              shade(skin, 0.25),
              "M32 -276Q68 -284 66 -248Q62 -222 38 -232Z",
            );
          },
          { flip },
        );
      oval(skin, 0, -262, 36, 38);
      const swing = sway(1.4) * 5;
      line(skin, 23, new Path2D(`M0 -248Q${-4} -206 ${16 + swing} -190`));
      line(
        skin,
        16,
        new Path2D(`M${14 + swing} -190Q${36 + swing} -178 ${40 + swing} -198`),
      );
      line(
        shade(skin, -0.18),
        2.4,
        "M-9 -230Q0 -226 10 -230M-8 -218Q2 -214 12 -219",
      );
      shape("#fff8e6", "M-14 -238Q-30 -226 -32 -214Q-18 -220 -8 -232Z");
      shape("#fff8e6", "M14 -238Q24 -232 25 -226Q16 -228 8 -232Z");
      for (const side of [-1, 1]) {
        oval("#ffffff", side * 16, -264, 6.5, 5);
        oval("#2a1710", side * 16, -264, 3.4, 4);
        line(
          "#2a1710",
          2.4,
          new Path2D(
            `M${side * 16 - 8} -266Q${side * 16} -273 ${side * 16 + 8} -266`,
          ),
        );
      }
      line("#d81f2f", 3, "M-9 -286V-274Q0 -266 9 -274V-286");
      if (o.crown) at(0, -8, () => CROWNS[o.crown](o), {});
    },
    lion(o) {
      for (let i = 0; i < 18; i++)
        at(
          0,
          -258,
          () => shape(i % 2 ? "#c9691a" : "#e08a24", "M-13 -26Q0 -78 13 -26Z"),
          {
            turn: i * 20 + sway(2, i) * 3,
          },
        );
      oval("#f2b45a", 0, -258, 35, 36);
      oval("#ffe3b0", 0, -240, 20, 15);
      shape("#5a2a12", "M-8 -251H8L0 -242Z");
      for (const side of [-1, 1]) {
        oval("#fff3b0", side * 14, -265, 8, 6);
        oval("#b3130b", side * 14, -265, 3.6, 4.6);
        line("#5a2a12", 4.5, new Path2D(`M${side * 25} -280L${side * 7} -272`));
      }
      oval("#5a1420", 0, -230, 13, 6 + Math.abs(sway(3)) * 5);
      poly("#ffffff", [
        [-11, -235],
        [-7, -225],
        [-3, -235],
      ]);
      poly("#ffffff", [
        [11, -235],
        [7, -225],
        [3, -235],
      ]);
      if (o.crown) at(0, -14, () => CROWNS[o.crown](o), {});
    },
    skull(o) {
      oval("#f6f1e6", 0, -262, 31, 32);
      box("#f6f1e6", -16, -238, 32, 18);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 8; i++)
          oval(
            o.accent || "#ff4f8b",
            side * 12 + Math.cos((i / 8) * TAU) * 10,
            -260 + Math.sin((i / 8) * TAU) * 11,
            3.6,
          );
        oval("#1d1420", side * 12, -260, 8.5, 9.5);
      }
      shape("#1d1420", "M0 -250L-5 -241H5Z");
      line(
        "#1d1420",
        2.4,
        "M-15 -230H15M-9 -235V-225M-3 -235V-225M3 -235V-225M9 -235V-225",
      );
      oval("#3dbbff", 0, -281, 4);
      if (o.crown) CROWNS[o.crown](o, o.hat || "#c4202f", "#fff");
    },
    pumpkin() {
      glow(0, -260, 80, "#ff9d1c", 0.6);
      for (const [x, r] of [
        [-20, 24],
        [20, 24],
        [0, 26],
      ])
        oval(x ? "#e86a10" : "#ff8a1f", x, -258, r, 33);
      box("#3f7d14", -5, -302, 10, 14);
      poly("#ffe27a", [
        [-22, -258],
        [-13, -274],
        [-5, -258],
      ]);
      poly("#ffe27a", [
        [22, -258],
        [13, -274],
        [5, -258],
      ]);
      shape(
        "#ffe27a",
        "M-22 -246Q0 -238 22 -246Q12 -226 0 -228Q-12 -226 -22 -246Z",
      );
    },
  };

  // ---------- Animals (facing right, feet at the origin) ----------
  function beast(x, y, kind, o = {}) {
    const { s = 1, flip = 1, turn = 0, alpha = 1, step = 0, deco, rider } = o;
    const look = {
      cow: { color: "#f6ede0", leg: 15 },
      nandi: { color: "#fbf6ea", leg: 19, hump: 1 },
      buffalo: { color: "#3b3340", leg: 20, hump: 1 },
      horse: { color: "#8a5230", leg: 14 },
      donkey: { color: "#9a8f8a", leg: 13 },
      llama: { color: "#f3e6cf", leg: 13 },
      sheep: { color: "#f8f4ea", leg: 11 },
      lion: { color: "#e9a13c", leg: 17 },
      elephant: { color: "#e9e6ee", leg: 30 },
      nian: { color: "#c4202f", leg: 21 },
    }[kind];
    const color = o.color || look.color;
    const big = kind === "elephant";
    at(
      x,
      y,
      () => {
        const far = shade(color, -0.16);
        [
          [-66, 0, far],
          [48, 2.6, far],
          [-50, 3.2, color],
          [64, 0.6, color],
        ].forEach(([lx, phase, tone]) => {
          const swing = step ? Math.sin(step + phase) * 17 : 0;
          const up = step ? Math.max(0, Math.cos(step + phase)) * 12 : 0;
          rope(tone, look.leg, [
            [lx, -84],
            [lx + swing * 0.4, -44],
            [lx + swing, -8 - up],
          ]);
          if (kind !== "lion" && kind !== "nian" && !big)
            rope("#3a2a22", look.leg, [
              [lx + swing, -7 - up],
              [lx + swing, -4 - up],
            ]);
        });
        const tail = sway(2.4, x) * 10;
        line(
          kind === "horse" ? "#3a2014" : far,
          kind === "horse" ? 14 : 6,
          new Path2D(`M-88 -122Q${-122 + tail} -112 ${-112 + tail} -52`),
        );
        if (kind !== "horse")
          oval(
            kind === "lion" || kind === "nian" ? "#8a3f12" : "#3a2a22",
            -112 + tail,
            -48,
            9,
            13,
          );
        if (kind === "sheep") {
          for (let i = 0; i < 14; i++)
            oval(
              i % 2 ? color : shade(color, -0.05),
              Math.cos((i / 14) * TAU) * 70,
              -104 + Math.sin((i / 14) * TAU) * 30,
              27,
            );
          oval(color, 0, -106, 72, 38);
        } else
          shape(
            blend(-170, -60, shade(color, 0.1), far),
            big
              ? "M-104 -90Q-112 -186 -20 -190Q70 -194 100 -140Q104 -70 60 -66H-70Q-100 -66 -104 -90Z"
              : "M-94 -96Q-102 -150 -46 -152Q10 -140 54 -156Q100 -152 96 -104Q88 -68 40 -70Q-20 -64 -70 -70Q-90 -74 -94 -96Z",
          );
        if (look.hump) oval(shade(color, 0.05), 50, -156, 34, 24);
        if (kind === "cow" && o.spots)
          for (const [a, b, r] of [
            [-40, -120, 22],
            [14, -106, 16],
          ])
            oval(o.spots, a, b, r, r * 0.8);
        if (deco) {
          shape(deco, "M-46 -156Q0 -138 40 -156L48 -92Q0 -78 -52 -92Z");
          line(GOLD, 6, "M-52 -92Q0 -78 48 -92M-46 -154Q0 -136 40 -154");
          for (let i = 0; i < 6; i++)
            oval(GOLD, -44 + i * 18, -84 + (i === 0 || i === 5 ? -6 : 0), 5);
        }
        BEAST[kind](color, o);
        if (rider) rider();
      },
      { s, flip, turn, alpha },
    );
  }
  function cattle(color, horn, o) {
    const nod = sway(1.6, 1) * 4;
    shape(color, "M66 -150Q104 -176 122 -166L128 -118Q96 -96 78 -92Z");
    at(128, -158 + nod, () => {
      shape(shade(color, -0.12), "M-18 -14Q-50 -24 -52 -8Q-34 4 -14 0Z");
      line(
        horn,
        9,
        o.wide
          ? "M-10 -24Q-44 -44 -30 -78M8 -26Q44 -44 34 -80"
          : "M-8 -24Q-24 -42 -10 -58M10 -26Q28 -40 18 -58",
      );
      shape(
        color,
        "M-20 -26Q2 -36 20 -24Q32 10 40 26Q36 42 18 38Q-8 26 -20 -26Z",
      );
      oval(shade(color, -0.25), 28, 28, 13, 9, 0.5);
      oval("#2a1710", 8, -6, 4.4, 5);
      if (o.mark) line("#d81f2f", 4, "M0 -24L6 -12");
      if (o.angry) line("#ff3b30", 4, "M-2 -16L14 -10");
    });
    if (o.bell) {
      line("#d81f4a", 7, "M84 -164Q104 -126 124 -122");
      oval(GOLD, 108, -120, 11);
    }
  }
  const BEAST = {
    cow: (color, o) => cattle(color, "#cbb48c", o),
    nandi: (color, o) => cattle(color, GOLD, { ...o, bell: true, mark: true }),
    buffalo: (color, o) =>
      cattle(color, "#d9c9a8", { ...o, wide: true, angry: true }),
    horse(color, o) {
      shape(color, "M58 -146Q84 -214 122 -218L146 -190Q112 -160 98 -98Z");
      shape("#3a2014", "M56 -144Q78 -224 118 -230Q104 -186 78 -132Z");
      shape(
        color,
        "M108 -228Q128 -232 138 -208L172 -180Q174 -164 156 -164L118 -184Z",
      );
      poly(color, [
        [112, -222],
        [116, -244],
        [126, -224],
      ]);
      oval("#1d1420", 136, -202, 4);
      if (o.rein) line(o.rein, 4, "M160 -172L132 -180L84 -160");
    },
    donkey(color) {
      shape(color, "M58 -146Q80 -196 112 -202L136 -176Q108 -150 96 -98Z");
      shape(
        color,
        "M102 -212Q122 -214 132 -192L160 -168Q160 -152 144 -152L108 -172Z",
      );
      for (const a of [-14, 8])
        at(
          112,
          -206,
          () => shape(shade(color, -0.12), "M-6 0Q-12 -40 2 -54Q12 -34 7 0Z"),
          { turn: a },
        );
      oval("#f1e9e2", 150, -160, 12, 9);
      oval("#1d1420", 126, -186, 4);
    },
    llama(color, o) {
      shape(color, "M60 -140Q74 -206 82 -250H112Q114 -180 98 -104Z");
      oval(color, 104, -256, 29, 20);
      oval(shade(color, -0.12), 126, -250, 13, 10);
      poly(color, [
        [86, -268],
        [84, -296],
        [98, -272],
      ]);
      poly(color, [
        [102, -272],
        [106, -298],
        [114, -270],
      ]);
      oval("#1d1420", 110, -260, 4);
      line(o.scarf || "#e4312b", 10, "M76 -206Q92 -196 110 -206");
    },
    sheep() {
      oval("#4a3b36", 92, -118, 21, 26, -0.5);
      oval("#f8f4ea", 80, -140, 20, 15);
      oval("#4a3b36", 72, -124, 13, 7, 0.5);
      oval("#ffffff", 98, -124, 4);
      oval("#1d1420", 99, -124, 2.2);
    },
    lion(color, o) {
      for (let i = 0; i < 16; i++)
        at(
          100,
          -150,
          () => shape(i % 2 ? "#a8551a" : "#c46d1e", "M-17 -30Q0 -88 17 -30Z"),
          {
            turn: i * 22.5 + sway(2, i) * 3,
          },
        );
      oval(shade(color, 0.12), 108, -150, 40, 40);
      oval("#ffe3b0", 124, -134, 24, 17);
      oval("#5a2a12", 136, -146, 9, 6);
      const roar = o.roar ? 6 + Math.abs(sway(3)) * 9 : 3;
      oval("#5a1420", 126, -122, 14, roar);
      if (o.roar)
        poly("#ffffff", [
          [114, -128],
          [118, -118],
          [122, -128],
        ]);
      oval("#ffffff", 104, -162, 7, 6);
      oval("#2a1710", 106, -162, 3.6);
      oval("#ffffff", 128, -164, 6, 5);
      oval("#2a1710", 130, -164, 3.3);
      line("#5a2a12", 4, "M94 -174L110 -170M136 -174L122 -171");
    },
    elephant(color) {
      oval(color, 112, -156, 50, 50);
      line(
        color,
        30,
        new Path2D(
          `M140 -146Q${166 + sway(1.2) * 5} -110 ${152 + sway(1.2) * 9} -60`,
        ),
      );
      line(
        color,
        19,
        new Path2D(
          `M${152 + sway(1.2) * 9} -60Q${150 + sway(1.2) * 9} -36 ${172 + sway(1.2) * 9} -40`,
        ),
      );
      shape(
        shade(color, -0.12),
        "M96 -196Q40 -206 40 -150Q46 -104 92 -120Q112 -150 96 -196Z",
      );
      line("#fffaf0", 11, "M140 -124Q168 -100 188 -114");
      oval("#1d1420", 130, -166, 5);
      line(GOLD, 6, "M104 -202Q130 -190 150 -172");
    },
    nian(color, o) {
      for (let i = 0; i < 14; i++)
        at(
          104,
          -156,
          () => shape(i % 2 ? "#ffb52e" : "#ff7a1a", "M-20 -34Q0 -96 20 -34Z"),
          {
            turn: i * 25.7 + sway(3, i) * 5,
          },
        );
      shape("#fff3c4", "M92 -196Q84 -250 112 -268Q110 -236 122 -198Z");
      oval(color, 112, -152, 52, 47);
      oval("#ffffff", 100, -166, 14, 13);
      oval("#1d1420", 104, -165, 6);
      oval("#ffffff", 136, -166, 13, 12);
      oval("#1d1420", 140, -165, 6);
      line("#ffd23f", 7, "M84 -186L110 -180M152 -186L130 -181");
      const jaw = o.roar ? 15 + Math.abs(sway(3)) * 9 : 6;
      oval("#4a0d12", 124, -122, 28, jaw);
      for (const a of [102, 116, 130, 144])
        poly("#ffffff", [
          [a - 6, -132],
          [a, -118],
          [a + 6, -132],
        ]);
      oval("#8f1420", 136, -146, 12, 7);
    },
  };
  // A great serpent hood; Sheshnag spreads seven of these.
  function serpent(x, y, s = 1) {
    at(
      x,
      y,
      () => {
        const body = "#2c8f79";
        rope(body, 74, [
          [0, 330],
          [26, 190],
          [6, 60],
        ]);
        rope("#ffe6a0", 30, [
          [-4, 330],
          [18, 190],
          [2, 70],
        ]);
        for (const i of [-3, 3, -2, 2, -1, 1, 0])
          at(
            i * 34,
            Math.abs(i) * 20 + sway(1.4, i) * 5,
            () => {
              shape(
                i % 2 ? shade(body, -0.12) : body,
                "M-20 96Q-66 30 -44 -20Q-24 -62 0 -66Q24 -62 44 -20Q66 30 20 96Z",
              );
              shape(
                "#ffe6a0",
                "M-11 88Q-38 30 -26 -8Q-14 -30 0 -32Q14 -30 26 -8Q38 30 11 88Z",
              );
              line("#c98a1b", 3, "M-24 14H24M-23 34H23M-18 54H18");
              oval(shade(body, 0.1), 0, -46, 21, 17);
              for (const side of [-1, 1]) {
                oval("#fff3b0", side * 9, -48, 5.5, 5);
                oval("#1d1420", side * 9, -48, 2.8, 4);
              }
              oval("#ff3b6b", 0, -63, 6);
              glow(0, -63, 24, "#ff8aa8", 0.6);
            },
            { turn: i * 13 },
          );
      },
      { s },
    );
  }

  // ---------- Things to hold: drawn at the hand ----------
  const stick =
    (long = 60, colors = ["#e4312b", "#ffc93d", "#1c9c5b"], turn = 0) =>
    () =>
      at(
        0,
        0,
        () => {
          const part = long / colors.length;
          colors.forEach((color, i) =>
            box(color, -4, 14 - (i + 1) * part, 8, part + 0.5),
          );
        },
        { turn },
      );
  const staff =
    (color = "#8a5a30", up = 190, down = 110) =>
    () =>
      rope(color, 8, [
        [0, -up],
        [0, down],
      ]);
  const trident =
    (turn = 0) =>
    () =>
      at(
        0,
        0,
        () => {
          rope("#c98a1b", 7, [
            [0, -130],
            [0, 120],
          ]);
          line(
            "#ffe27a",
            7,
            "M-26 -176Q-28 -132 0 -130Q28 -132 26 -176M0 -130V-190",
          );
        },
        { turn },
      );
  const sword =
    (turn = 0) =>
    () =>
      at(
        0,
        0,
        () => {
          shape("#e6edf5", "M-6 -14L-7 -112Q0 -132 9 -140Q10 -70 6 -14Z");
          line("#c98a1b", 7, "M-17 -12H17M0 -12V16");
        },
        { turn },
      );
  const mace =
    (turn = 0) =>
    () =>
      at(
        0,
        0,
        () => {
          rope("#c98a1b", 9, [
            [0, 24],
            [0, -56],
          ]);
          oval("#f2b431", 0, -80, 27, 30);
          line("#b8720f", 3, "M-26 -80H26M-20 -96H20M-20 -64H20");
        },
        { turn },
      );
  const chakra = () => {
    glow(0, -30, 60, "#ffe27a", 0.7);
    at(
      0,
      -30,
      () => {
        ctx.strokeStyle = "#f2b431";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, TAU);
        ctx.stroke();
        line("#fff3b0", 3, "M-22 0H22M0 -22V22M-15 -15L15 15M15 -15L-15 15");
      },
      { turn: T * 300 },
    );
  };
  const conch = () => {
    shape("#fffaf0", "M-12 -6Q-20 -34 4 -46Q26 -36 16 -8Q4 12 -12 -6Z");
    line("#e8b8a0", 2.5, "M-10 -14Q6 -10 17 -20M-9 -26Q6 -22 18 -30");
  };
  const lotus = () => {
    line("#3f7d14", 4, "M0 10V-14");
    for (const a of [-60, 60, -30, 30, 0])
      at(
        0,
        -12,
        () =>
          shape(a ? "#ff8fb8" : "#ffb8d2", "M-9 0Q-13 -24 0 -36Q13 -24 9 0Z"),
        { turn: a },
      );
  };
  const thali = () => {
    oval("#c98a1b", 0, -4, 34, 8);
    oval("#ffe27a", 0, -7, 30, 5);
    diya(0, -12, 0.8);
  };
  const lamp = () => diya(0, -8, 1);
  const pot =
    (color = "#b85a2b") =>
    () => {
      shape(color, "M-16 -34H16L14 -26Q36 -8 20 12H-20Q-36 -8 -14 -26Z");
      line(shade(color, 0.4), 3, "M-26 -8Q0 4 26 -8");
    };
  const flute = (hands) => {
    rope("#d99a3d", 8, [
      [-20, -236],
      [78, -222],
    ]);
    line("#7a4a14", 3, "M10 -232V-231M24 -230V-229M38 -228V-227M52 -226V-225");
    at(74, -222, plume, { s: 0.3, turn: 120 });
  };
  function bow([[px, py], [bx, by]], arrow = true) {
    line(
      "#a8641c",
      10,
      new Path2D(
        `M${bx - 30} ${by - 124}Q${bx + 38} ${by - 62} ${bx + 7} ${by}Q${bx + 38} ${by + 62} ${bx - 30} ${by + 124}`,
      ),
    );
    line(
      GOLD,
      4,
      new Path2D(
        `M${bx - 30} ${by - 124}Q${bx + 38} ${by - 62} ${bx + 7} ${by}Q${bx + 38} ${by + 62} ${bx - 30} ${by + 124}`,
      ),
    );
    rope("#fff6dc", 2.6, [
      [bx - 30, by - 124],
      arrow ? [px, py] : [bx - 30 + sway(60) * 3, by],
      [bx - 30, by + 124],
    ]);
    if (arrow)
      dart((px + bx) / 2 + 24, (py + by) / 2, Math.atan2(by - py, bx - px), 1);
  }
  function dart(x, y, angle, s = 1, fire = 0) {
    at(
      x,
      y,
      () => {
        if (fire) {
          glow(80, 0, 120, "#ffcf5a", 0.9);
          for (let i = 0; i < 12; i++)
            oval(
              i % 2 ? "#ff8a1f" : "#ffe27a",
              -90 - i * 13,
              sway(16, i) * (3 + i * 0.7),
              12 - i * 0.8,
            );
        }
        rope("#c98a1b", 5, [
          [-92, 0],
          [84, 0],
        ]);
        poly("#ffe9a8", [
          [104, 0],
          [76, -12],
          [82, 0],
          [76, 12],
        ]);
        poly("#d81f4a", [
          [-94, 0],
          [-108, -12],
          [-82, -10],
          [-70, 0],
          [-82, 10],
          [-108, 12],
        ]);
      },
      { s, turn: (angle * 180) / Math.PI },
    );
  }
  // Drawing a bow towards the right of the stage.
  const aim = (k) => [
    [mix(40, 96, k), mix(-90, -181, k)],
    [mix(60, 90, k), 0],
  ];

  // ---------- Cast ----------
  const CAST = {
    ram: {
      skin: "#6fa3dc",
      crown: "mukut",
      cut: "long",
      mark: "vishnu",
      jewels: true,
      bottom: "#f2b431",
      trim: "#d81f4a",
      scarf: "#e0522e",
      halo: "#ffe9a8",
    },
    lakshman: {
      skin: "#dba274",
      crown: "mukut",
      cut: "long",
      mark: "vishnu",
      jewels: true,
      bottom: "#e4572e",
      scarf: "#2f8a4a",
    },
    sita: {
      skin: "#e3b088",
      style: "sari",
      top: "#a3186f",
      bottom: "#e0356f",
      crown: "tiara",
      cut: "long",
      mark: "dot",
      jewels: true,
      veil: "#e0356f",
    },
    krishna: {
      skin: "#5f97d8",
      crown: "peacock",
      cut: "long",
      mark: "vishnu",
      jewels: true,
      bottom: "#f2b431",
      trim: "#d81f4a",
      scarf: "#ff8a1f",
      halo: "#ffe9a8",
    },
    vishnu: {
      skin: "#5f97d8",
      crown: "mukut",
      cut: "long",
      mark: "vishnu",
      jewels: true,
      bottom: "#f2b431",
      trim: "#d81f4a",
      garland: "#ff8a00",
      halo: "#ffe9a8",
      hold: [lotus, mace(20)],
      arms: [
        [40, 60],
        [40, 40],
      ],
      more: [
        [-1, 110, 50, conch],
        [1, 110, 50, chakra],
      ],
    },
    shiva: {
      skin: "#9fb8d6",
      crown: "jata",
      cut: "matted",
      mark: "shiva",
      bottom: "#c98f3a",
      trim: "#8a4a1c",
      garland: "#8a5a30",
      scarf: "#2c6f5f",
      halo: "#cfe4ff",
    },
    parvati: {
      skin: "#e3b088",
      style: "sari",
      top: "#1c8f5b",
      bottom: "#d81f4a",
      crown: "mukut",
      cut: "long",
      mark: "dot",
      jewels: true,
      halo: "#ffe9a8",
    },
    ganesh: {
      skin: "#eba27c",
      head: "elephant",
      crown: "mukut",
      bottom: "#f2b431",
      trim: "#d81f4a",
      jewels: true,
      scarf: "#d81f4a",
      halo: "#ffe9a8",
    },
    ravana: {
      skin: "#8a5a3a",
      crown: "mukut",
      heads: 10,
      moustache: "#1d1420",
      mood: "angry",
      jewels: true,
      bottom: "#7a1420",
      scarf: "#f2b431",
      cut: "long",
    },
    king: {
      skin: "#dba274",
      crown: "mukut",
      moustache: "#5a4a44",
      jewels: true,
      bottom: "#a3186f",
      top: "#7a2a9c",
      style: "robe",
      cut: "long",
      scarf: "#f2b431",
    },
    queen: {
      skin: "#e3b088",
      style: "sari",
      top: "#1c6fae",
      bottom: "#8f43c4",
      crown: "tiara",
      cut: "long",
      mark: "dot",
      jewels: true,
      veil: "#8f43c4",
    },
    demon: {
      skin: "#7a4a5e",
      crown: "horns",
      cut: "matted",
      mood: "angry",
      moustache: "#1d1420",
      jewels: true,
      bottom: "#3a1f4a",
      scarf: "#c4202f",
    },
  };
  const who = (name, x, y, o = {}) => person(x, y, { ...CAST[name], ...o });

  // Townsfolk in varied clothes; `dance` keeps them moving to a beat.
  const CLOTH = [
    "#e0356f",
    "#ff8a1f",
    "#1c9c5b",
    "#2456d6",
    "#8f43c4",
    "#d8a016",
    "#0f8f8f",
    "#c4202f",
  ];
  function folk(i, x, y, o = {}) {
    const { dance, pace = 5, west, sticks, ...rest } = o;
    const woman = i % 2 === 0;
    const color = CLOTH[(i * 3 + 1) % CLOTH.length];
    const beat = T * pace + i * 1.7;
    const swing = Math.sin(beat);
    person(x, y, {
      skin: west
        ? ["#f0c8a4", "#e8b48c", "#dba274", "#b5764a"][i % 4]
        : SKIN[(i * 7) % SKIN.length],
      hair: west
        ? ["#8a5230", "#d9a441", "#3a2014", "#b5531c"][(i + 1) % 4]
        : "#1d1420",
      ...(woman
        ? {
            style: dance || west ? "lehenga" : "sari",
            top: CLOTH[(i * 5 + 4) % CLOTH.length],
            bottom: color,
            cut: west ? "long" : "bun",
            plain: west,
            mark: west ? null : "dot",
          }
        : west
          ? { style: "suit", top: color, bottom: "#4a3a34" }
          : {
              style: "suit",
              top: "#f7f0e0",
              bottom: "#f7f0e0",
              crown: "turban",
              hat: color,
              moustache: i % 4 === 1 ? "#1d1420" : null,
            }),
      step: dance ? beat : 0,
      legs: dance && !woman ? "dance" : "stand",
      lift: dance ? Math.abs(swing) * 10 : 0,
      turn: dance ? swing * 4 : 0,
      arms: dance
        ? [
            [118 + swing * 34, 38],
            [118 - swing * 34, 38],
          ]
        : REST,
      hold: sticks ? [stick(70, undefined, 24), stick(70, undefined, -24)] : [],
      ...rest,
    });
  }
  function crowd(count, y, s, o = {}, reach = 0.94) {
    const half = Math.min(R, 760) * reach;
    for (let i = 0; i < count; i++)
      folk(
        i + (o.from || 0),
        mix(-half, half, count > 1 ? i / (count - 1) : 0.5),
        y + (i % 2) * 14 * s,
        { s, ...o },
      );
  }
  // A swaddled newborn.
  function baby(
    x,
    y,
    s = 1,
    skin = SKIN[2],
    wrapColor = "#ffd23f",
    feather = false,
  ) {
    at(
      x,
      y,
      () => {
        shape(
          wrapColor,
          "M-52 8Q-46 -22 0 -20Q48 -20 56 4Q40 26 0 26Q-40 26 -52 8Z",
        );
        line(shade(wrapColor, -0.2), 3, "M-24 -16Q0 8 26 22M8 -18Q24 0 48 10");
        oval(skin, -44, -10, 21, 20);
        line("#2a1710", 2.4, "M-55 -10Q-51 -6 -47 -10M-40 -10Q-36 -6 -32 -10");
        line("#8f2f2a", 2.2, "M-48 -1Q-43 3 -38 -1");
        if (feather) {
          line(GOLD, 5, "M-62 -20Q-44 -34 -27 -22");
          at(-46, -28, plume, { s: 0.28, turn: -10 });
        }
      },
      { s },
    );
  }
  function cradle(x, y, s, child) {
    at(
      x,
      y,
      () => {
        line("#a8641c", 8, "M-80 0L-60 -150H60L80 0");
        at(
          0,
          -150,
          () => {
            line("#ffd23f", 4, "M-50 0L-58 84M50 0L58 84");
            shape("#d98a1c", "M-70 78H70Q62 128 0 128Q-62 128 -70 78Z");
            line("#ffe27a", 5, "M-68 82H68");
            child();
            shape("#d98a1c", "M-70 92H70Q62 128 0 128Q-62 128 -70 92Z");
          },
          { turn: sway(1.6, x) * 7 },
        );
      },
      { s },
    );
  }
  // The final greeting of a story.
  const wish = (text, t, y = 90, color = "#ffe27a") => {
    const k = span(t, 0.8, 1.8);
    if (k > 0)
      at(0, y, () => words(text, 0, 0, 74, color, "#3a0f2acc"), {
        s: mix(0.6, 1, k),
        alpha: k,
      });
  };

  // ---------- Stories: [seconds, caption, draw] for every scene ----------
  const STORIES = {};

  STORIES.sankranti = {
    title: "The kite battle of Makar Sankranti",
    scenes: [
      [
        7,
        "The Sun turns north and the harvest is home. On Makar Sankranti, families climb to their rooftops to fly kites.",
        (t) => {
          sky("#5fb4ee", "#bfe6ff", "#fff0c9");
          sun(260, mix(420, 190, span(t, 0, 5)), 62);
          clouds(190, "#ffffffdd", 6, 14);
          for (let i = 0; i < 9; i++)
            kite(
              mix(L, R, (i + 0.5) / 9) + sway(0.6, i) * 26,
              120 + rnd(i) * 270 + sway(0.9, i * 2) * 22,
              0.42,
              PARTY[i % 6],
              PARTY[(i + 2) % 6],
              sway(1, i) * 16 + 12,
            );
          rooftops();
          flier(-270, 1, [-150 + sway(0.8) * 20, 250]);
          flier(270, 0, [150 + sway(0.7, 2) * 20, 210]);
          for (const [i, x] of [-75, 70].entries())
            folk(i + 4, x, 726, {
              s: 0.68,
              child: true,
              arms: CHEER,
              mood: "open",
            });
        },
      ],
      [
        7,
        "High in the clouds, two kites meet. Their strings cross, and each flier pulls hard to cut the other’s thread.",
        (t) => {
          duel(t, 0);
        },
      ],
      [
        9,
        "“Kai Po Che!” One thread snaps, and the beaten kite swings slowly down to the ground.",
        (t) => {
          duel(t, 1);
        },
      ],
      [
        7,
        "Then everyone shares sesame sweets and Pongal rice, and thanks the Sun for a good harvest.",
        (t) => {
          sky("#3a4fae", "#f08a5a", "#ffd9a0");
          sun(0, 470, 90);
          for (let i = 0; i < 5; i++)
            kite(
              mix(L, R, (i + 0.5) / 5) + sway(0.6, i) * 24,
              170 + rnd(i + 4) * 130,
              0.4,
              PARTY[i % 6],
              PARTY[(i + 3) % 6],
              sway(1, i) * 14,
            );
          hills(690, 90, "#8a6a2a", 2);
          ground("#a87f34");
          for (let i = 0; i < 30; i++)
            wheat(mix(L, R, i / 29), 720 + (i % 3) * 14);
          bonfire(0, 740, 0.7);
          at(0, 690, pot("#c4622b"), { s: 2.2 });
          oval("#fffaf0", 0, 618, 32, 14);
          crowd(6, 750, 0.82, { dance: true, pace: 4 });
          wish("Happy Makar Sankranti!", t);
        },
      ],
    ],
  };
  function wheat(x, y) {
    const lean = sway(1.2, x) * 8;
    line(
      "#d8a83a",
      4,
      new Path2D(`M${x} ${y}Q${x} ${y - 50} ${x + lean} ${y - 84}`),
    );
    for (let i = 0; i < 4; i++)
      oval(
        "#f2c84a",
        x + lean + (i % 2 ? 6 : -6),
        y - 84 - i * 9,
        4,
        8,
        i % 2 ? 0.4 : -0.4,
      );
  }
  function rooftops() {
    for (let i = -4; i <= 4; i++) {
      const y = 560 + (Math.abs(i * 37) % 60);
      box(
        ["#d98a5a", "#c9705a", "#e0a86a", "#b5764a"][(i + 8) % 4],
        i * 210 - 100,
        y,
        196,
        BOT - y,
      );
      for (const k of [-50, 20]) box("#5a2f2a", i * 210 + k, y + 50, 32, 44);
    }
    box("#e8b07a", L, 716, R - L, BOT);
    box("#c98a5a", L, 700, R - L, 18);
  }
  function flier(x, i, [kx, ky], cheer) {
    rope("#ffffffaa", 1.8, [
      [x + (x < 0 ? 42 : -42), 520],
      [kx, ky],
    ]);
    folk(i + 1, x, 722, {
      arms: cheer
        ? CHEER
        : x < 0
          ? [
              [60, 40],
              [140, 20],
            ]
          : [
              [140, 20],
              [60, 40],
            ],
      mood: "open",
    });
  }
  function duel(t, cut) {
    sky("#3f9be0", "#9fd8ff", "#eaf7ff");
    clouds(150, "#ffffff", 5, 26, 1.5);
    const push = sway(2.2) * 26;
    const snap = cut ? span(t, 0.2, 0.5) : 0;
    // The winner climbs; the loser swings down like a falling leaf.
    const wx = -120 + push + snap * 60;
    const wy = 210 + sway(1.7) * 24 + snap * 30;
    const fall = cut ? Math.max(0, t - 0.4) : 0;
    const swing = Math.sin(fall * 2.1);
    const lx = 130 + push * 0.7 + (cut ? swing * 120 + fall * 14 : 0);
    const ly = 230 + sway(2, 1) * 22 + fall * 52;
    if (cut) at(0, (1 - span(t, 2.5, 6)) * 420, rooftops);
    rope("#ffffff", 2.4, [
      [wx, wy],
      [210, BOT],
    ]);
    if (!cut) {
      rope("#ffef9a", 2.4, [
        [lx, ly],
        [-210, BOT],
      ]);
      const k = 0.55 + sway(2.2) * 0.04;
      at(mix(wx, 210, k), mix(wy, BOT, k) - 40, () => {
        glow(0, 0, 60, "#ffe27a", 0.8);
        sparkles(0, 0, 40, 10, "#ffffff");
      });
    } else {
      const loose = [];
      for (let i = 0; i <= 10; i++)
        loose.push([
          lx + Math.sin(fall * 3 - i * 0.5) * i * 5,
          ly + 50 + i * 17,
        ]);
      rope("#ffef9a", 2.4, loose);
      if (t > 2.5)
        at(0, (1 - span(t, 2.5, 6)) * 420, () =>
          crowd(6, 750, 0.72, { dance: true, arms: CHEER, mood: "open" }),
        );
      words(
        "Kai Po Che!",
        0,
        62,
        84 * span(t, 0.5, 1.2) + 1,
        "#ff4f2e",
        "#ffffff",
      );
    }
    kite(wx, wy, 1.05, "#e4312b", "#ffd23f", 18 + sway(2) * 12);
    kite(
      lx,
      ly,
      1.05,
      "#8f43c4",
      "#2fd180",
      cut ? swing * 42 : -16 + sway(2.4, 1) * 12,
    );
    clouds(500, "#ffffffcc", 4, 40, 1.6);
  }

  // ---- Holi: the pichkari sprays the page itself ----
  STORIES.holi = {
    title: "Happy Holi",
    overlay: true,
    scenes: [
      [
        8.5,
        "Happy Holi!",
        (t) => {
          const COLORS = [
            "#ff2e88",
            "#ff8a00",
            "#ffd000",
            "#1fc96b",
            "#16b4f2",
            "#8f43ff",
          ];
          const out = 1 - span(t, 7.2, 8.4);
          ctx.globalAlpha = out;
          const [px, py] = [L + 60, BOT - 60];
          // Splats land one after another, then drip.
          for (let i = 0; i < 26; i++) {
            const land = 0.7 + i * 0.13;
            if (t < land) continue;
            const k = 1 - (1 - clamp((t - land) / 0.28)) ** 3;
            const x = mix(L, R, rnd(i * 3 + 1));
            const y = mix(TOP, BOT, rnd(i * 3 + 2));
            const r = (90 + rnd(i) * 130) * k;
            ctx.fillStyle = COLORS[i % 6];
            ctx.globalAlpha = 0.86 * out;
            // A blob of paint: a smooth line through points at uneven distances.
            const edge = [];
            for (let j = 0; j < 26; j++) {
              const a = ((j + rnd(i * 26 + j) * 0.5) / 26) * TAU;
              const far =
                r *
                (j % 2
                  ? 0.62 + rnd(i * 7 + j) * 0.75
                  : 0.55 + rnd(i + j) * 0.12);
              edge.push([x + Math.cos(a) * far, y + Math.sin(a) * far]);
            }
            ctx.beginPath();
            for (let j = 0; j <= 26; j++) {
              const [ax, ay] = edge[j % 26];
              const [bx, by] = edge[(j + 1) % 26];
              ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
            }
            ctx.fill();
            for (let j = 0; j < 9; j++) {
              const a = rnd(i * 9 + j) * TAU;
              const far = r * (1.05 + rnd(i + j * 5) * 0.7);
              ctx.beginPath();
              ctx.arc(
                x + Math.cos(a) * far,
                y + Math.sin(a) * far,
                3 + rnd(j + i) ** 2 * 15 * k,
                0,
                TAU,
              );
              ctx.fill();
            }
            for (let j = -1; j <= 1; j++)
              rope(COLORS[i % 6], 11, [
                [x + j * r * 0.4, y + r * 0.4],
                [
                  x + j * r * 0.4,
                  y +
                    r * 0.6 +
                    Math.min(180, (t - land) * (26 + rnd(i + j + 4) * 40)),
                ],
              ]);
          }
          ctx.globalAlpha = out;
          // The jet arcs from the nozzle to wherever it is spraying.
          if (t > 0.45 && t < 4.4) {
            const [tx, ty] = [
              mix(L * 0.4, R * 0.95, 0.5 + 0.5 * Math.sin(t * 2.6)),
              mix(TOP + 100, 520, 0.5 + 0.5 * Math.sin(t * 3.7)),
            ];
            for (let i = 0; i < 70; i++) {
              const k = wrap(i / 70 + t * 1.7, 1);
              oval(
                COLORS[i % 6],
                mix(px + 190, tx, k) + (rnd(i) - 0.5) * 90 * k,
                mix(py - 190, ty, k) -
                  Math.sin(k * Math.PI) * 170 +
                  (rnd(i + 70) - 0.5) * 90 * k,
                5 + k * 13,
              );
            }
          }
          at(
            px,
            py + (1 - span(t, 0, 0.4)) * 300 + span(t, 4.6, 5.2) * 500,
            () => pichkari(clamp((t - 0.45) / 3.9)),
            { s: 1.5, turn: 45 + Math.sin(t * 2.6) * 5 },
          );
          // The greeting, one letter at a time.
          const lines = R - L < 1300 ? ["HAPPY", "HOLI"] : ["HAPPY HOLI"];
          lines.forEach((text, row) => {
            [...text].forEach((letter, i) => {
              const start = 1.6 + (row * 5 + i) * 0.13;
              const k = clamp((t - start) / 0.35);
              if (!k || letter === " ") return;
              const step = lines.length > 1 ? 158 : 122;
              // A narrow letter takes less room.
              const place = (n) => (n >= 0 && text[n] === "I" ? n - 0.18 : n);
              const bounce = 1 + Math.sin(k * Math.PI) * 0.5;
              at(
                (place(i) - (text.length - 1) / 2) * step,
                330 + row * 230 + sway(3, i) * 7,
                () =>
                  words(
                    letter,
                    0,
                    0,
                    lines.length > 1 ? 210 : 170,
                    COLORS[(i + row * 2) % 6],
                    "#ffffff",
                  ),
                {
                  s: k * bounce,
                  turn: (rnd(i + row * 7) - 0.5) * 16,
                },
              );
            });
          });
          ctx.globalAlpha = 1;
        },
      ],
    ],
  };
  function pichkari(push = 0) {
    box("#ffd23f", -9, 20 - push * 0, 18, 110 * (1 - push * 0.7) + 40);
    box("#e4312b", -34, 60 + 110 * (1 - push * 0.7), 68, 18);
    ctx.fillStyle = "#1f8fe0";
    ctx.fillRect(-30, -120, 60, 160);
    box("#8fd6ff", -20, -112, 12, 144);
    for (let i = 0; i < 3; i++)
      box(["#ff2e88", "#ffd000", "#1fc96b"][i], -32, -100 + i * 52, 64, 14);
    poly("#ff8a00", [
      [-30, -120],
      [-11, -170],
      [11, -170],
      [30, -120],
    ]);
    box("#ffd23f", -11, -190, 22, 24);
  }

  STORIES.holika = {
    title: "Prahlad and Holika",
    scenes: [
      [
        8,
        "King Hiranyakashipu ordered everyone to worship only him. His own son Prahlad kept praying to Lord Vishnu.",
        (t) => {
          hall("#5a1f2e", "#8f3a2a");
          throne(210, 730);
          who("demon", 210, 720, {
            s: 1.12,
            crown: "mukut",
            bottom: "#7a1420",
            arms: [
              [100 + sway(3) * 8, 20],
              [50, -90],
            ],
            hold: [null, mace(-10)],
          });
          speech(130, 270, "Worship only me!", span(t, 1, 1.5));
          who("vishnu", -270, 450, { s: 0.6, alpha: span(t, 3, 4.5) * 0.85 });
          glow(-190, 600, 210, "#ffe9a8", 0.5);
          prahlad(-190, 730, { legs: "sit", s: 0.92 });
        },
      ],
      [
        8,
        "The king’s sister Holika had a magic shawl that fire could not burn. She sat in a great pyre with Prahlad on her lap.",
        (t) => {
          sky("#1a1030", "#5a2440", "#a8482e");
          stars(0.8);
          ground("#4a2a22");
          pyre(0, 740);
          holika(0, 660, 1);
          for (const side of [-1, 1]) {
            person(side * 330, 740, {
              ...CAST.demon,
              s: 0.85,
              flip: side,
              crown: "horns",
              arms: [[70, 60], REST[1]],
              hold: [torch],
            });
          }
          flame(-120, 740, span(t, 3, 6) * 0.8, 1);
          flame(120, 740, span(t, 4, 7) * 0.8, 4);
        },
      ],
      [
        8,
        "Prahlad prayed without fear. A wind lifted the shawl off Holika and wrapped it around him.",
        (t) => {
          sky("#1a1030", "#6a2440", "#d8582e");
          stars(0.6);
          ground("#4a2a22");
          pyre(0, 740);
          const k = span(t, 1.5, 4.5);
          holika(0, 660, 1 - k, span(t, 4, 7));
          at(
            mix(-10, 0, k),
            mix(500, 640, k) - Math.sin(k * Math.PI) * 190,
            () =>
              shape(
                "#ffb52e",
                "M-90 10Q-60 -60 0 -50Q70 -70 96 0Q50 -10 0 16Q-50 -2 -90 10Z",
              ),
            { turn: sway(4) * 14 * (1 - k), alpha: k > 0 && k < 1 ? 1 : 0 },
          );
          if (k === 1) glow(0, 610, 170, "#fff3b0", 0.8);
          for (let i = 0; i < 7; i++)
            flame(-240 + i * 80, 752, 0.95 + rnd(i) * 0.4, i);
          if (k === 1)
            at(0, 0, () =>
              prahlad(0, 690, {
                legs: "sit",
                s: 0.9,
                veil: "#ffb52e",
                scarf: "#ffb52e",
              }),
            );
        },
      ],
      [
        8,
        "Later, Vishnu burst from a pillar as Narasimha, half man and half lion, and ended the cruel king’s rule.",
        (t) => {
          hall("#4a1a3a", "#a8482e");
          const k = span(t, 1, 2.6);
          glow(-60, 480, 420 * k, "#ffcf5a", 0.8);
          for (const side of [-1, 1])
            at(
              -60 + side * mix(34, 130, k),
              740,
              () => {
                box("#c98a5a", -34, -560, 68, 560);
                box("#e8b07a", side < 0 ? -44 : -34, -580, 78, 26);
              },
              { turn: side * k * 13 },
            );
          person(-60, 740, {
            s: 1.35 * mix(0.6, 1, k),
            alpha: k,
            skin: "#e0a35a",
            head: "lion",
            crown: "mukut",
            jewels: true,
            bottom: "#f2b431",
            trim: "#d81f4a",
            garland: "#ff8a00",
            halo: "#ffe27a",
            arms: [
              [120, 30],
              [118 + sway(4) * 6, 24],
            ],
            more: [
              [-1, 70, 60, null],
              [1, 70, 60, null],
            ],
          });
          who("demon", 270, 745, {
            s: 0.95,
            crown: "mukut",
            bottom: "#7a1420",
            mood: k > 0.5 ? "sad" : "angry",
            legs: k > 0.6 ? "kneel" : "stand",
            arms:
              k > 0.6
                ? NAMASTE
                : [
                    [60, 40],
                    [60, 40],
                  ],
            cut: "long",
          });
          prahlad(-320, 740, { s: 0.75, alpha: span(t, 3, 4) });
        },
      ],
      [
        8,
        "So bonfires are lit on Holika Dahan, and colours fly the next day: goodness and faith always win.",
        (t) => {
          sky("#1a1440", "#6a2a5a", "#e8703a");
          stars(1);
          moon(300, 130, 46);
          ground("#5a3428");
          bonfire(0, 730, 2, 2);
          crowd(6, 758, 0.8, { dance: true });
          for (let i = 0; i < 12; i++)
            glow(
              mix(L, R, rnd(i)),
              420 + rnd(i + 5) * 230,
              70 + 30 * sway(1.3, i),
              PARTY[i % 6],
              0.35,
            );
          wish("Happy Holika Dahan!", t);
        },
      ],
    ],
  };
  const torch = () => {
    rope("#6b4423", 9, [
      [0, 30],
      [0, -46],
    ]);
    flame(0, -44, 0.42, 5);
  };
  const prahlad = (x, y, o) =>
    person(x, y, {
      child: true,
      s: 0.7,
      skin: "#dba274",
      bottom: "#ff8a1f",
      mark: "vishnu",
      jewels: true,
      arms: NAMASTE,
      mood: "calm",
      garland: "#ffd23f",
      cut: "bun",
      ...o,
    });
  function holika(x, y, shawl, burn = 0) {
    person(x, y, {
      s: 1.05,
      skin: "#a86a5a",
      style: "sari",
      top: "#3a1f4a",
      bottom: "#5a1f5a",
      crown: "tiara",
      cut: "long",
      jewels: true,
      legs: "sit",
      mood: burn ? "sad" : "angry",
      arms: burn
        ? CHEER
        : [
            [34, -50],
            [34, -50],
          ],
      alpha: 1 - burn,
      behind:
        shawl > 0.9
          ? () =>
              shape(
                "#ffb52e",
                "M-44 -300Q0 -330 44 -300Q80 -200 84 -110H-84Q-80 -200 -44 -300Z",
              )
          : null,
    });
    if (shawl > 0.05) prahlad(x, y + 6, { s: 0.6, legs: "sit" });
  }
  function pyre(x, y) {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 7 - row; i++)
        rope(["#6b4423", "#5b3418", "#7a5230"][(i + row) % 3], 26, [
          [x - 190 + i * 62 + row * 30, y + 8 - row * 26],
          [x - 140 + i * 62 + row * 30, y + 2 - row * 26],
        ]);
  }
  function hall(top, low, lamps) {
    sky(top, low);
    for (const x of [-560, -390, 390, 560]) {
      box(shade(low, 0.18), x - 26, TOP, 52, 730 - TOP);
      box(shade(low, 0.32), x - 38, 690, 76, 34);
    }
    if (lamps) for (const x of [-290, 0, 290]) lantern(x, 150, 0.9);
    else {
      toran(-400, 60, 0, 60, 60);
      toran(0, 60, 400, 60, 60);
    }
    ground(shade(low, -0.35), 700);
  }
  function throne(x, y) {
    shape(
      "#b8720f",
      new Path2D(
        `M${x - 96} ${y}V${y - 300}Q${x} ${y - 430} ${x + 96} ${y - 300}V${y}Z`,
      ),
    );
    shape(
      "#8f1420",
      new Path2D(
        `M${x - 74} ${y}V${y - 290}Q${x} ${y - 396} ${x + 74} ${y - 290}V${y}Z`,
      ),
    );
  }

  STORIES.janmashtami = {
    title: "The birth of Lord Krishna",
    scenes: [
      [
        9,
        "At midnight in Mathura’s prison, Krishna was born to Devaki and Vasudev, whom cruel King Kansa had locked away.",
        (t) => {
          jail();
          const k = span(t, 1, 3);
          glow(0, 620, 330 * k, "#ffe9a8", 0.85);
          who("sita", -110, 740, {
            bottom: "#3f8f7a",
            top: "#7a4a9c",
            veil: "#3f8f7a",
            crown: null,
            legs: "sit",
            s: 0.95,
            arms: [
              [40, -70],
              [50, -40],
            ],
            look: 1,
          });
          person(150, 740, {
            ...VASUDEV,
            legs: "kneel",
            arms: NAMASTE,
            look: -1,
          });
          baby(20, 690, 1.15 * k, "#5f97d8", "#ffd23f", true);
          sparkles(10, 660, 170 * k, 18);
          for (const side of [-1, 1])
            person(side * 365, 750, {
              s: 0.8,
              style: "suit",
              top: "#6a4a3a",
              bottom: "#4a3a34",
              crown: "turban",
              hat: "#7a1420",
              mood: "sleep",
              moustache: "#1d1420",
              legs: "sit",
              turn: side * 7,
              hold: [null, null],
            });
          words("Zzz", -365, 440 + sway(2) * 8, 34, "#ffffffbb", "#0000");
        },
      ],
      [
        6,
        "The guards fell asleep, the chains dropped away and the prison doors opened by themselves.",
        (t) => {
          jail(span(t, 0.8, 3.4));
          glow(0, 560, 260, "#ffe9a8", 0.6);
          person(0, 745, {
            ...VASUDEV,
            legs: "walk",
            step: t * 5,
            s: mix(1, 1.12, t / 6),
            ...carry(),
          });
          for (const side of [-1, 1])
            person(side * 390, 750, {
              s: 0.8,
              style: "suit",
              top: "#6a4a3a",
              bottom: "#4a3a34",
              crown: "turban",
              hat: "#7a1420",
              mood: "sleep",
              legs: "sit",
              turn: side * 7,
            });
        },
      ],
      [
        11,
        "Vasudev carried him over his head through the stormy Yamuna. The serpent Sheshnag spread his hoods to keep off the rain.",
        (t) => {
          sky("#0b1030", "#1f2f5a", "#3a4f7a");
          clouds(90, "#2a3556", 7, 30, 1.7);
          lightning(3.4);
          hills(600, 90, "#152238", 3);
          const x = mix(-210, 130, t / 11);
          water(640, "#1f4f7a", 16);
          serpent(x - 14, 300 + sway(1.3) * 8, 1.24);
          glow(x, 330, 180, "#ffe9a8", 0.55);
          person(x, 800 + sway(2) * 5, {
            ...VASUDEV,
            s: 1.05,
            legs: "walk",
            step: t * 3,
            ...carry(),
          });
          at(0, 0, () => water(716, "#2a628f", 16), { alpha: 0.86 });
          rain(1.2);
        },
      ],
      [
        9,
        "He left the baby safe in Gokul with Yashoda and Nanda. Joyful villagers danced all night.",
        (t) => {
          sky("#1f2f6a", "#7a5a9c", "#ffb87a");
          moon(280, 130, 52);
          stars(0.7);
          hills(680, 90, "#2f5a3a", 1);
          ground("#4a7a3a");
          hut(-310, 706, 1.25, undefined, undefined, true);
          hut(320, 706, 1.15, undefined, undefined, true);
          cradle(0, 750, 1.45, () =>
            baby(8, 82, 1.05, "#5f97d8", "#ffd23f", true),
          );
          who("sita", -165, 755, {
            bottom: "#ff8a1f",
            top: "#c4202f",
            veil: "#ff8a1f",
            crown: null,
            s: 0.95,
            arms: [
              [30, 20],
              [70, 10],
            ],
            look: 1,
          });
          person(175, 755, {
            s: 0.98,
            style: "suit",
            top: "#fff3d6",
            bottom: "#fff3d6",
            crown: "turban",
            hat: "#d81f4a",
            moustache: "#1d1420",
            arms: NAMASTE,
          });
          crowd(2, 760, 0.8, { dance: true, from: 4 }, 0.56);
          petals(30);
        },
      ],
      [
        9,
        "He grew up as the flute-playing cowherd everyone loved. On Janmashtami we welcome little Krishna again.",
        (t) => {
          sky("#6fc3f2", "#cdeeff", "#fff3cf");
          sun(300, 150, 48);
          clouds(140, "#ffffffdd", 5, 10);
          hills(660, 120, "#6fae5a", 4);
          ground("#5a9a48");
          tree(-300, 720, 1.9);
          at(-300, 420, () => toran(-90, 0, 90, 0, 30));
          beast(-250, 770, "cow", { spots: "#a4663d", s: 0.9 });
          beast(270, 770, "cow", { flip: -1, s: 0.95, bell: true });
          at(330, 700, matki, { s: 0.9 });
          who("krishna", 0, 760, {
            s: 1.3,
            arms: [
              [60, -140],
              [58, -96],
            ],
            over: flute,
            turn: sway(1.5) * 2,
            garland: "#ff8a00",
          });
          petals(26, ["#2f8f4e", "#ffd23f", "#ff8fb8"]);
          wish("Happy Janmashtami!", t);
        },
      ],
    ],
  };
  const VASUDEV = {
    skin: "#dba274",
    cut: "long",
    beard: null,
    moustache: "#1d1420",
    mark: "vishnu",
    bottom: "#f3ead2",
    scarf: "#ff8a1f",
    crown: "turban",
    hat: "#c98a1b",
  };
  const carry = () => ({
    arms: [
      [158, 14],
      [158, 14],
    ],
    over: () => {
      baby(8, -352, 1.02, "#5f97d8", "#ffd23f", true);
      shape("#a8641c", "M-74 -350H74Q64 -302 0 -302Q-64 -302 -74 -350Z");
      line("#e0a85a", 4, "M-70 -340H70M-64 -326H64M-52 -312H52");
    },
  });
  function matki() {
    shape("#b85a2b", "M-24 -82C-56 -68 -58 -14 -20 0H20C58 -14 56 -68 24 -82Z");
    shape(
      "#fff8e6",
      "M-28 -86C-30 -108 -12 -102 -4 -112C8 -104 30 -110 28 -86Z",
    );
    line("#ffd23f", 4, "M-46 -48L-30 -36L-14 -48L2 -36L18 -48L34 -36L46 -46");
  }
  function jail(open = 0) {
    sky("#1a1a2e", "#34344e", "#4a4a62");
    for (let row = 0; row < 14; row++)
      for (let i = -9; i <= 9; i++) {
        ctx.strokeStyle = "#0000002e";
        ctx.lineWidth = 3;
        ctx.strokeRect(
          i * 120 + (row % 2) * 60,
          TOP + row * 74 - wrap(TOP, 74),
          120,
          74,
        );
      }
    box("#0f1f4a", -80, 130, 160, 130);
    at(18, 190, () => crescent(0, 0, 26));
    for (let i = 0; i < 4; i++) box("#8a8a9c", -62 + i * 41, 130, 7, 130);
    ground("#2e2e40", 700);
    for (const side of [-1, 1]) {
      const x = side * (230 + open * 120);
      for (let i = 0; i < 3; i++)
        box("#77778c", x + side * i * 34 - 5, 300, 10, 420);
      box("#66667a", Math.min(x, x + side * 70) - 8, 330, 86, 12);
    }
  }

  STORIES.dussehra = {
    title: "Ram defeats Ravana",
    scenes: [
      [
        8,
        "Ravana, the ten-headed king of Lanka, carried Sita away. Lord Ram crossed the sea with Lakshman, Hanuman and an army to free her.",
        (t) => {
          sky("#3a4a8f", "#f08a5a", "#ffd9a0");
          sun(-240, 330, 60);
          palace(300, 560, 0.85, "#d8a83a", "#b5531c");
          water(560, "#2f7fae", 7);
          for (let row = 0; row < 2; row++)
            for (let i = 0, x = L - 30; x < R + 40; i++, x += 62)
              oval(
                ["#9a8a78", "#85755f", "#ab9b88"][(i + row) % 3],
                x + row * 30,
                752 + row * 20,
                40,
                17,
              );
          for (let i = 0; i < 6; i++) {
            const x = -430 + i * 88 + t * 13;
            if (i === 5)
              who("ram", x, 728, {
                s: 0.84,
                legs: "walk",
                step: T * 5,
                hold: [null, bowProp],
              });
            else if (i === 4)
              who("lakshman", x, 736, {
                s: 0.8,
                legs: "walk",
                step: T * 5 + 1,
                hold: [null, bowProp],
              });
            else vanar(x, 748, 0.74, i);
          }
        },
      ],
      [
        9,
        "Ram drew his great bow, aimed at Ravana and let the divine arrow fly.",
        (t) => {
          battle();
          const shot = span(t, 4.6, 6.6);
          const pull = span(t, 0.8, 3) * (t < 4.6 ? 1 : 0.35);
          who("ram", -230, 750, {
            s: 1.28,
            arms: aim(pull),
            look: 1,
            over: (hands) => bow(hands, t < 4.6),
          });
          who("ravana", 262, 750, {
            s: 0.98,
            arms: [
              [70, 60],
              [70, 60],
            ],
            hold: [sword(-14), mace(14)],
          });
          if (t > 3 && t < 4.6) glow(-60, 490, 90, "#ffe27a", 0.9);
          if (t >= 4.6)
            dart(mix(-60, 240, shot), 490 + shot * 60, 0.2, 1.25, 1);
          if (shot > 0.96) glow(255, 550, 300, "#ffcf5a", 1);
        },
      ],
      [
        9,
        "Ravana went up in roaring flames. That is why his giant effigy is burned every Dussehra.",
        (t) => {
          sky("#160a24", "#5a1a2a", "#c4481e");
          stars(0.6);
          fireworks(4, 60);
          ground("#3a1c1c");
          const burn = span(t, 0.5, 7);
          glow(0, 480, 520, "#ff6a1f", 0.75);
          for (let i = 0; i < 5; i++)
            flame(
              -200 + i * 100,
              748,
              1.6 * span(t, 0, 1.5) + rnd(i) * 0.4,
              i + 20,
            );
          who("ravana", sway(17) * 4 * burn, 745, {
            s: 1.5,
            skin: "#6a3a2a",
            arms: [
              [96, 40],
              [96, 40],
            ],
            alpha: 1 - span(t, 5, 8.6) * 0.85,
            turn: burn * sway(9) * 2,
          });
          for (let i = 0; i < 9; i++)
            flame(
              -270 + i * 68,
              752 - (i % 3) * 92 * burn,
              mix(0.4, 1.75, burn) * (0.75 + rnd(i + 3) * 0.5),
              i,
            );
          for (let i = 0; i < 40; i++) {
            const k = wrap(T * 0.4 + rnd(i), 1);
            oval(
              i % 2 ? "#ffcf5a" : "#ff7a1a",
              (rnd(i + 60) - 0.5) * 700 + sway(2, i) * 20,
              700 - k * 720,
              4 * (1 - k) + 1,
            );
          }
        },
      ],
      [
        8,
        "Good wins over evil. Ram and Sita are together again.",
        (t) => {
          sky("#2a1f5a", "#a8486a", "#ffb86a");
          fireworks(4, 60);
          hills(690, 80, "#4a2a4a", 2);
          ground("#7a4a3a");
          who("ram", -80, 750, {
            s: 1.2,
            arms: [
              [34, 20],
              [20, -20],
            ],
            hold: [bowProp],
            look: 0.5,
          });
          who("sita", 100, 750, { s: 1.12, arms: NAMASTE, look: -0.5 });
          who("lakshman", -290, 755, { s: 1, arms: NAMASTE });
          vanar(290, 757, 1.02, 0, {
            legs: "kneel",
            arms: NAMASTE,
            crown: "mukut",
            hold: [],
          });
          petals(46);
          wish("Happy Dussehra!", t);
        },
      ],
    ],
  };
  const bowProp = () => {
    line("#a8641c", 8, "M-24 -112Q34 -56 4 0Q34 56 -24 112");
    rope("#fff6dc", 2.4, [
      [-24, -112],
      [-24, 112],
    ]);
  };
  // Monkey warriors; the first is Hanuman.
  function vanar(x, y, s, i, o = {}) {
    person(x, y, {
      s,
      skin: "#d98a4a",
      hair: "#b5642a",
      bottom: i ? "#c4202f" : "#ff8a1f",
      jewels: true,
      mark: "vishnu",
      crown: "small",
      legs: "walk",
      step: T * 5 + i,
      arms: [
        [30, 30],
        [50, 60],
      ],
      hold: [null, mace(0)],
      behind: () =>
        line(
          "#b5642a",
          11,
          new Path2D(
            `M-10 -128Q-96 -120 -88 ${-220 + sway(2, i) * 12}Q-84 -262 -58 -250`,
          ),
        ),
      over: () => {
        oval("#f0c090", 0, -233, 15, 9);
        line("#8f2f2a", 3, "M-8 -235Q0 -227 8 -235");
        oval("#8a4a2a", 0, -241, 4, 3);
      },
      ...o,
    });
  }
  function battle() {
    sky("#3a1440", "#a8362a", "#ffb04a");
    clouds(120, "#5a1f3a", 6, 24, 1.6);
    lightning(4.2, 4);
    palace(330, 640, 0.7, "#7a3a2a", "#5a1a1a");
    hills(690, 90, "#4a1a22", 5);
    ground("#6a2f24");
  }

  STORIES.navratri = {
    title: "Maa Durga and the nights of garba",
    scenes: [
      [
        8,
        "The buffalo demon Mahishasura could not be beaten by any god or man, and he spread terror everywhere.",
        (t) => {
          sky("#1f0a2a", "#6a1a2a", "#c4481e");
          clouds(110, "#3a1030", 6, 24, 1.6);
          lightning(3);
          hills(690, 100, "#3a0f1f", 1);
          ground("#4a1a1c");
          hut(-330, 706, 0.9);
          flame(-330, 640, 0.9, 3);
          hut(340, 706, 0.8);
          flame(340, 640, 0.8, 7);
          mahish(20, 752, 1.5, {
            arms: [
              [110 + sway(3) * 10, 40],
              [70, 60],
            ],
            hold: [mace(-20), sword(14)],
          });
          folk(0, -190 - t * 12, 760, {
            s: 0.62,
            arms: CHEER,
            mood: "open",
            flip: -1,
          });
          folk(1, 250 + t * 12, 760, { s: 0.62, arms: CHEER, mood: "open" });
        },
      ],
      [
        8,
        "The gods joined their powers and Maa Durga appeared, riding a lion with a weapon in every hand.",
        (t) => {
          sky("#3a1a6a", "#c4486a", "#ffd07a");
          clouds(560, "#ffe3c0", 8, 8, 1.8);
          const k = span(t, 0.6, 3);
          for (const [i, name] of ["vishnu", "shiva"].entries()) {
            const x = i ? 335 : -335;
            who(name, x, 640, { s: 0.62, more: [], arms: REST, hold: [] });
            rope("#fff3b088", 12 * (1 - span(t, 4, 6)), [
              [x, 500],
              [0, 400],
            ]);
          }
          glow(0, 380, 480 * k, "#fff0b0", 0.9);
          durga(0, 760, 1.12, k);
          sparkles(0, 360, 330, 26);
        },
      ],
      [
        8,
        "For nine nights they fought. On the tenth day her trident struck him down, and the world was free.",
        (t) => {
          sky("#2a0f3a", "#a8302a", "#ffb04a");
          lightning(3.7, 2);
          hills(690, 90, "#3a0f1f", 3);
          ground("#5a221f");
          const hit = span(t, 3, 4.2);
          durga(mix(-260, -110, hit), 752, 1.05, 1, true, hit);
          mahish(230 + hit * 40, 756, 1.15, {
            turn: hit * 24,
            mood: hit > 0.5 ? "sad" : "angry",
            alpha: 1 - span(t, 5.6, 8),
            arms:
              hit > 0.5
                ? CHEER
                : [
                    [80, 60],
                    [60, 40],
                  ],
            hold: hit > 0.5 ? [] : [sword(-10), mace(10)],
          });
          if (hit > 0.3)
            glow(200, 540, 300 * hit * (1 - span(t, 5, 8)), "#ffe27a", 0.9);
        },
      ],
      [
        11,
        "People celebrate her victory by dancing garba and dandiya around Maa Durga for nine nights.",
        (t) => {
          sky("#170f3a", "#4a1f6a", "#a83a7a");
          stars(0.8);
          bunting(20);
          for (let i = 0; i < 9; i++)
            glow(
              mix(L, R, (i + 0.5) / 9),
              120,
              60 + 14 * sway(3, i),
              PARTY[i % 6],
              0.7,
            );
          ground("#6a2a4a", 560);
          oval("#8a3a5a", 0, 700, 430, 120);
          oval("#a8486a", 0, 690, 300, 78);
          const ring = [];
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU + T * 0.42;
            ring.push([
              Math.cos(a) * 385,
              688 + Math.sin(a) * 92,
              i,
              Math.sin(a),
            ]);
          }
          ring.sort((a, b) => a[1] - b[1]);
          const dancer = ([x, y, i, depth]) =>
            folk(i, x, y, {
              s: 0.62 + depth * 0.13,
              dance: true,
              sticks: true,
              pace: 6,
            });
          ring.filter((r) => r[3] < 0).forEach(dancer);
          box("#a8701a", -105, 560, 210, 120);
          box("#c98a1b", -125, 520, 250, 60);
          box("#f2b431", -145, 508, 290, 20);
          durga(0, 512, 0.84, 1);
          for (let i = -3; i <= 3; i++) diya(i * 42, 560, 0.8);
          ring.filter((r) => r[3] >= 0).forEach(dancer);
          petals(24);
          wish("Happy Navratri!", t, 70);
        },
      ],
    ],
  };
  const mahish = (x, y, s, o = {}) =>
    person(x, y, {
      s,
      skin: "#4a3a52",
      crown: "buffalo",
      cut: "matted",
      mood: "angry",
      moustache: "#1d1420",
      jewels: true,
      bottom: "#7a1420",
      scarf: "#c4202f",
      ...o,
    });
  function durga(x, y, s, k = 1, strike = false, hit = 0) {
    beast(x + 10 * s, y, "lion", {
      s: s * 1.15,
      roar: true,
      step: strike ? T * 6 : 0,
      alpha: k,
    });
    const tools = [
      [-1, 150, 20, chakra],
      [1, 150, 20, conch],
      [-1, 122, 20, sword(-28)],
      [1, 122, 20, mace(24)],
      [-1, 96, 14, lotus],
      [1, 96, 14, bowProp],
      [-1, 70, 20, thali],
      [1, 66, 24, null],
    ];
    person(x, y - 108 * s, {
      s,
      alpha: k,
      skin: "#e8b888",
      style: "sari",
      top: "#c4202f",
      bottom: "#d81f2f",
      crown: "mukut",
      cut: "long",
      jewels: true,
      mark: "shiva",
      garland: "#ff8a00",
      halo: "#ffe27a",
      legs: "sit",
      more: tools,
      arms: strike
        ? [
            [60, 40],
            [mix(110, 84, hit), mix(20, 2, hit)],
          ]
        : [
            [42, -90],
            [38, 60],
          ],
      hold: strike ? [null, () => at(0, 0, trident(90))] : [null, trident(0)],
    });
  }

  STORIES.diwali = {
    title: "Lord Ram comes home",
    scenes: [
      [
        8,
        "To keep his father’s promise, Lord Ram left Ayodhya for fourteen years in the forest, with Sita and Lakshman.",
        (t) => {
          sky("#8fc8e8", "#d8efe0", "#f3e6b8");
          palace(300, 560, 0.42);
          hills(640, 100, "#7aa86a", 2);
          ground("#6a8f4a");
          for (const [x, s] of [
            [-400, 1.5],
            [-270, 1.1],
            [380, 1.6],
          ])
            tree(x, 730, s);
          hut(220, 716, 0.8);
          const x = mix(180, -120, t / 8);
          const robe = {
            crown: null,
            cut: "bun",
            bottom: "#d98a3a",
            jewels: false,
            halo: null,
            scarf: "#e8a85a",
            flip: -1,
            legs: "walk",
            step: T * 4,
          };
          who("lakshman", x + 170, 756, { ...robe, s: 0.95, hold: [bowProp] });
          who("sita", x + 40, 756, {
            s: 0.92,
            bottom: "#e0893a",
            top: "#c4622b",
            veil: "#e0893a",
            crown: null,
            jewels: false,
            flip: -1,
            step: T * 4,
          });
          who("ram", x - 100, 756, { ...robe, s: 1, hold: [bowProp] });
        },
      ],
      [
        8,
        "After Ravana was defeated and Sita was free, they flew home in the shining Pushpak Vimana.",
        (t) => {
          sky("#1f1f5a", "#c4587a", "#ffc87a");
          stars(0.5);
          moon(-300, 130, 40);
          clouds(200, "#ffffff55", 5, -40, 1.4);
          water(660, "#3a4f8f", 7);
          at(mix(-190, 60, t / 8), 440 + sway(1.5) * 16, vimana);
          clouds(600, "#ffffff88", 5, -70, 1.5);
        },
      ],
      [
        9,
        "Ayodhya lit rows and rows of diyas to guide them home on the darkest night of the year.",
        (t) => {
          ayodhya(t);
          const k = span(t, 0.5, 5);
          who("ram", mix(-360, -90, k), 752, {
            s: 1.02,
            legs: k < 1 ? "walk" : "stand",
            step: T * 5,
            arms:
              k < 1
                ? REST
                : [
                    [30, 20],
                    [70, 20],
                  ],
          });
          who("sita", mix(-470, -205, k), 754, {
            s: 0.96,
            step: T * 5,
            arms: NAMASTE,
          });
          who("lakshman", mix(-580, -320, k), 756, {
            s: 0.98,
            legs: k < 1 ? "walk" : "stand",
            step: T * 5,
          });
          who("lakshman", mix(330, 90, k), 756, {
            s: 1,
            bottom: "#1c8f8f",
            scarf: "#f2b431",
            skin: "#6fa3dc",
            flip: -1,
            legs: k < 1 ? "walk" : "stand",
            step: T * 5,
            arms: k < 1 ? CHEER : NAMASTE,
          });
          for (let i = 0; i < 3; i++)
            folk(i * 2, 215 + i * 105, 758, {
              s: 0.82,
              hold: [null, thali],
              arms: [REST[0], [50, 60]],
            });
          petals(40);
        },
      ],
      [
        9,
        "Ram was home after fourteen years. Light had won over darkness, and that joy returns every Diwali.",
        (t) => {
          ayodhya(t);
          fireworks(6, 40);
          throneFor2();
          who("ram", -72, 700, {
            s: 1,
            legs: "sit",
            arms: [
              [40, 90],
              [30, -30],
            ],
          });
          who("sita", 72, 700, {
            s: 0.95,
            legs: "sit",
            arms: [
              [30, -40],
              [30, -40],
            ],
          });
          who("lakshman", -260, 756, { s: 0.95, arms: NAMASTE });
          vanar(260, 758, 0.95, 0, { legs: "kneel", arms: NAMASTE, hold: [] });
          cracker(-370, 770);
          cracker(380, 770);
          petals(34);
          wish("Happy Diwali!", t, 70);
        },
      ],
    ],
  };
  function throneFor2() {
    shape("#b8720f", "M-170 720V460Q0 330 170 460V720Z");
    shape("#8f1420", "M-146 720V474Q0 360 146 474V720Z");
    box("#f2b431", -184, 700, 368, 26);
  }
  function cracker(x, y) {
    shape(
      "#c4202f",
      new Path2D(`M${x - 26} ${y}L${x} ${y - 46}L${x + 26} ${y}Z`),
    );
    for (let i = 0; i < 34; i++) {
      const k = wrap(T * 1.1 + rnd(i + x), 1);
      const a = (rnd(i * 3 + x) - 0.5) * 1.1;
      oval(
        ["#ffe27a", "#ffb52e", "#ffffff"][i % 3],
        x + Math.sin(a) * k * 170,
        y - 46 - Math.cos(a) * k * 220 + k * k * 90,
        4 * (1 - k) + 1,
      );
    }
  }
  function ayodhya(t) {
    sky("#0b0b2a", "#2a1f5a", "#6a3a6a");
    stars(1);
    palace(0, 690, 1.25, "#d8a05a", "#c4622b", true);
    palace(-560, 690, 0.8, "#c98a5a", "#a8482e", true);
    palace(560, 690, 0.8, "#c98a5a", "#a8482e", true);
    ground("#4a2f3a", 688);
    const lit = Math.max(1, t * 7);
    for (let i = 0; i < 40; i++) {
      const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 44;
      if (i < lit * 1.5) diya(x, 698, 0.6);
      if (i < lit) diya(x * 1.15, 790, 0.95);
    }
    for (const side of [-1, 1]) toran(side * 50, 330, side * 330, 330, 60);
  }
  function vimana() {
    glow(0, -20, 330, "#ffe27a", 0.6);
    const wing = sway(5) * 8;
    for (const flip of [-1, 1])
      at(
        0,
        0,
        () => {
          for (let i = 0; i < 4; i++)
            shape(
              ["#ffe27a", "#f2b431", "#e8952a", "#d9772a"][i],
              new Path2D(
                `M100 ${i * 15}Q210 ${-66 + i * 26 + wing} ${270 - i * 24} ${-38 + i * 30 + wing}Q190 ${20 + i * 16} 100 ${44 + i * 8}Z`,
              ),
            );
        },
        { flip },
      );
    for (const [name, x, s] of [
      ["sita", 58, 0.52],
      ["lakshman", -62, 0.52],
      ["ram", 0, 0.58],
    ])
      who(name, x, 30, {
        s,
        halo: null,
        arms: name === "ram" ? [REST[0], [120, 20]] : NAMASTE,
      });
    shape(
      blend(-20, 90, "#ffd86a", "#c9771c"),
      "M-160 -8H160Q140 86 0 92Q-140 86 -160 -8Z",
    );
    line("#fff3b0", 6, "M-154 6H154");
    for (let i = -3; i <= 3; i++)
      oval(i % 2 ? "#d81f4a" : "#1c9c5b", i * 38, 34, 9);
    for (const x of [-140, 140])
      rope("#e8a02a", 9, [
        [x, -4],
        [x, -170],
      ]);
    shape(
      blend(-260, -160, "#ffe58a", "#e39a1c"),
      "M-168 -164Q-120 -226 -30 -228L0 -280L30 -228Q120 -226 168 -164Z",
    );
    for (const x of [-140, -70, 0, 70, 140]) oval("#d81f4a", x, -158, 8);
  }

  STORIES.govardhan = {
    title: "Krishna lifts Govardhan hill",
    scenes: [
      [
        8,
        "Little Krishna told Vrindavan to thank Govardhan hill, which fed their cows, instead of fearing Indra, king of the clouds.",
        (t) => {
          sky("#6fc3f2", "#cdeeff", "#fff3cf");
          sun(-290, 150, 46);
          govardhan(60, 660, 1.25);
          ground("#5a9a48");
          who("krishna", -40, 750, {
            s: 0.95,
            child: true,
            arms: [REST[0], [120, 20]],
          });
          for (let i = 0; i < 3; i++)
            folk(i * 2 + 1, 130 + i * 105, 758, {
              s: 0.85,
              flip: -1,
              arms: NAMASTE,
            });
          folk(0, -190, 758, {
            s: 0.85,
            arms: [REST[0], [50, 60]],
            hold: [null, thali],
          });
          beast(-330, 770, "cow", { spots: "#a4663d", s: 0.85 });
        },
      ],
      [
        8,
        "Angry Indra sent terrible storms. Water rose around the houses, and Vrindavan began to drown.",
        (t) => {
          sky("#0f1533", "#2a3a5f", "#4a5f7a");
          clouds(130, "#28324f", 8, 40, 1.8);
          lightning(2.3, 3);
          beast(150, 330, "elephant", {
            s: 0.95,
            flip: -1,
            deco: "#d81f4a",
            rider: () =>
              who("king", -4, -100, {
                s: 0.72,
                legs: "sit",
                mood: "angry",
                bottom: "#f2b431",
                top: "#8f43c4",
                arms: [
                  [140, 20],
                  [60, 40],
                ],
                hold: [vajra],
                flip: -1,
                moustache: "#1d1420",
              }),
          });
          cloud(170, 372, 2, "#3a4768");
          const rise = span(t, 0, 7) * 70;
          hut(-310, 716, 1.1);
          hut(330, 716, 1.05);
          tree(-150, 716, 1.2, "#2a5a3a");
          water(740 - rise, "#3a6f8f", 14);
          for (let i = 0; i < 3; i++)
            folk(i * 3, -200 + i * 170, 800 - rise * 0.6 + sway(2, i) * 8, {
              s: 0.8,
              arms: CHEER,
              mood: "open",
            });
          at(0, 0, () => water(772 - rise, "#4a82a0", 14), { alpha: 0.85 });
          rain(1.7, 0.35);
        },
      ],
      [
        11,
        "Krishna lifted the whole hill on his little finger. Everyone, and every cow, sheltered beneath it for seven days.",
        (t) => {
          sky("#0f1533", "#2a3a5f", "#5a6f8a");
          clouds(90, "#28324f", 8, 40, 1.8);
          lightning(3.1, 6);
          const up = span(t, 0.6, 3.6);
          const y = mix(690, 350, up) + sway(1.6) * 4;
          // No rain falls under the hill.
          ctx.save();
          ctx.beginPath();
          ctx.rect(L, TOP, R - L, BOT - TOP);
          ctx.rect(-360, y - 10, 760, BOT);
          ctx.clip("evenodd");
          rain(1.5, 0.3);
          ctx.restore();
          glow(0, 600, 380, "#ffe9a8", 0.8);
          ground("#3f6a42", 716);

          const calm = span(t, 2.4, 4);
          for (const [i, x] of [-330, -235, -140, 150, 245, 340].entries())
            folk(i, x, 760, {
              s: 0.72,
              alpha: calm,
              arms: i % 3 ? NAMASTE : CHEER,
            });
          beast(-250, 782, "cow", { s: 0.6, spots: "#a4663d", alpha: calm });
          beast(270, 782, "cow", { s: 0.6, flip: -1, alpha: calm });
          govardhan(30, y, 1.3, true);
          who("krishna", 0, 756, {
            s: 1.12,
            arms: [
              [40, -80],
              [mix(60, 172, up), mix(20, 6, up)],
            ],
            hold: [
              null,
              () =>
                rope("#5f97d8", 6, [
                  [0, 0],
                  [2, -24],
                ]),
            ],
          });
          // Rain streams off both sides of the hill.
          for (const side of [-1, 1])
            for (let i = 0; i < 9; i++) {
              const k = wrap(T * 1.6 + rnd(i + side * 9), 1);
              oval(
                "#a8d8ff",
                side * (372 + rnd(i) * 40) + 24,
                mix(y, 790, k),
                3,
                13,
              );
            }
        },
      ],
      [
        9,
        "Indra bowed and the Sun returned. On Govardhan Puja, people offer a mountain of food in thanks.",
        (t) => {
          sky("#5fb8ee", "#cdeeff", "#fff3cf");
          sun(0, 150, 54);
          rainbow(0, 620, 520);
          govardhan(0, 660, 1);
          ground("#5a9a48");
          who("krishna", 0, 752, {
            s: 1.1,
            garland: "#ff8a00",
            arms: [
              [50, 100],
              [40, 20],
            ],
          });
          who("king", 200, 756, {
            s: 0.9,
            bottom: "#f2b431",
            top: "#8f43c4",
            legs: "kneel",
            arms: NAMASTE,
            flip: -1,
            moustache: "#1d1420",
          });
          annakut(-200, 770);
          folk(0, -330, 760, { s: 0.86, dance: true });
          folk(3, 340, 760, { s: 0.86, dance: true });
          petals(34);
          wish("Happy Govardhan Puja!", t, 70, "#fff3b0");
        },
      ],
    ],
  };
  const vajra = () => {
    glow(0, -10, 60, "#cfe0ff", 0.9);
    line("#f2b431", 9, "M0 -44V26M-15 -36Q0 -18 15 -36M-15 18Q0 0 15 18");
  };
  function govardhan(x, y, s, lifted) {
    at(
      x,
      y,
      () => {
        shape(
          blend(-330, 0, "#5a8f4a", "#7a5a3a"),
          "M-300 0Q-280 -90 -200 -130Q-160 -230 -80 -240Q-20 -330 60 -280Q130 -270 170 -180Q260 -130 300 0Z",
        );
        shape(
          "#8a6a46",
          lifted
            ? "M-300 0Q-230 34 -150 16Q-80 34 0 14Q90 36 170 14Q240 28 300 0Q0 -40 -300 0Z"
            : "M-300 0H300Q0 -40 -300 0Z",
        );
        line(
          "#4a7a3a",
          5,
          "M-190 -100Q-150 -150 -90 -150M40 -220Q90 -210 120 -150M-30 -110Q30 -140 90 -90",
        );
        for (const [a, b, c] of [
          [-210, -120, 0.5],
          [-110, -226, 0.55],
          [0, -276, 0.6],
          [100, -250, 0.5],
          [200, -140, 0.55],
          [-60, -120, 0.45],
          [120, -80, 0.45],
        ])
          tree(a, b, c, "#3f8a48");
        line("#bfe8ff", 9, "M-20 -190Q-30 -120 -12 -60");
      },
      { s },
    );
  }
  function rainbow(x, y, r) {
    ["#ff5a5a", "#ffa53d", "#ffe14d", "#5fd17a", "#4da3ff", "#9a6bff"].forEach(
      (color, i) => {
        ctx.strokeStyle = color + "77";
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(x, y, r - i * 16, Math.PI, 0);
        ctx.stroke();
      },
    );
  }
  function annakut(x, y) {
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 6 - row; i++)
        oval(
          ["#ffb52e", "#fff3d6", "#e8703a", "#ffd86a"][(i + row) % 4],
          x - 75 + i * 30 + row * 15,
          y - 14 - row * 24,
          17,
          15,
        );
    oval("#c98a1b", x, y, 110, 13);
  }

  STORIES.shivaratri = {
    title: "The wedding of Shiva and Parvati",
    scenes: [
      [
        8,
        "Parvati prayed for years in the snowy mountains to marry Lord Shiva. Moved by her devotion, he said yes.",
        (t) => {
          kailash();
          who("parvati", -170, 750, {
            s: 1.05,
            legs: "sit",
            arms: NAMASTE,
            mood: "calm",
            crown: "tiara",
            bottom: "#e8893a",
            top: "#c4622b",
          });
          at(-170, 770, () => {
            for (const x of [-70, 70]) diya(x, 6, 0.9);
          });
          who("shiva", 170, 745, {
            s: 1.2,
            alpha: span(t, 1.5, 3.5),
            arms: [[60, 80], REST[1]],
            hold: [null, trident(0)],
            look: -1,
          });
          snow(50);
        },
      ],
      [
        10,
        "Shiva rode to the wedding on Nandi. Devas and asuras, ghosts and sages all danced in his procession!",
        (t) => {
          kailash("#1a1f4a", "#5a4a8f", "#c48ac4");
          stars(0.9);
          const go = (i) => wrap(i * 150 + T * 34, 1100) - 550;
          for (let i = 0; i < 7; i++) gana(i, go(i), 742 + (i % 2) * 8, 0.76);
          beast(0, 770, "nandi", {
            s: 1.45,
            deco: "#d81f4a",
            step: T * 4,
            rider: () =>
              who("shiva", -8, -92, {
                s: 0.8,
                legs: "sit",
                garland: "#ff8a00",
                arms: [
                  [70, 90],
                  [60, 60],
                ],
                hold: [damru, trident(8)],
              }),
          });
          toran(L, 40, 0, 40, 70);
          toran(0, 40, R, 40, 70);
          petals(36, ["#ffffff", "#ff8fb8", "#ffd23f"]);
        },
      ],
      [
        9,
        "Before the sacred fire, Shiva and Parvati were married. The whole universe came to bless them.",
        (t) => {
          sky("#2a1440", "#8f2f5a", "#ffb06a");
          stars(0.6);
          ground("#6a2f3a");
          mandap();
          who("vishnu", -335, 752, { s: 0.8, arms: REST, hold: [], more: [] });
          brahma(335, 752, 0.8);
          const k = span(t, 3, 5);
          who("shiva", -105, 752, {
            s: 1.12,
            garland: "#ff8a00",
            look: 1,
            arms: [REST[0], [mix(20, 70, k), 0]],
          });
          who("parvati", 105, 752, {
            s: 1.06,
            garland: "#ff8a00",
            look: -1,
            veil: "#d81f4a",
            arms: [[mix(20, 70, k), 0], REST[1]],
          });
          bonfire(0, 782, 0.5);
          petals(56 * span(t, 3, 6), ["#ffffff", "#ff8fb8", "#ffd23f"]);
        },
      ],
      [
        9,
        "Maha Shivaratri remembers that night. People fast, stay awake and offer bel leaves until dawn.",
        (t) => {
          kailash("#141a44", "#4a4a8f", "#b08ac4");
          stars(0.8);
          crescent(300, 130, 34);
          lingam(0, 752);
          for (let i = 0; i < 4; i++)
            gana(i, [-350, -215, 215, 350][i], 760, 0.86);
          for (let i = -4; i <= 4; i++) diya(i * 48, 792, 0.8);
          petals(34, ["#3f9a45", "#2f8339", "#ffffff"]);
          wish("Happy Maha Shivaratri!", t, 80);
        },
      ],
    ],
  };
  const damru = () => {
    at(
      0,
      -14,
      () => {
        poly("#c4622b", [
          [-20, -22],
          [20, -22],
          [4, 0],
          [20, 22],
          [-20, 22],
          [-4, 0],
        ]);
        line("#fff3d6", 5, "M-20 -22H20M-20 22H20");
        oval("#fff3d6", sway(12) * 24, 0, 5);
      },
      { turn: sway(9) * 24 },
    );
  };
  // Shiva's followers: devas, asuras and spirits by turns.
  function gana(i, x, y, s) {
    const beat = T * 6 + i * 2;
    const swing = Math.sin(beat);
    const base = {
      s,
      legs: "dance",
      step: beat,
      lift: Math.abs(swing) * 14,
      turn: swing * 6,
      arms: [
        [125 + swing * 34, 36],
        [125 - swing * 34, 36],
      ],
      mood: "open",
    };
    if (i % 3 === 0)
      who("demon", x, y, {
        ...base,
        skin: ["#5f8f5a", "#8a5a9c", "#a8584a"][i % 3 || (i / 3) % 3],
      });
    else if (i % 3 === 1)
      who("lakshman", x, y, { ...base, bottom: CLOTH[i % 8], halo: "#ffe9a8" });
    else
      person(x, y, {
        ...base,
        head: "skull",
        skin: "#efe8da",
        bottom: "#8a7a9c",
        trim: "#5a4a6a",
        accent: "#8f6bff",
      });
  }
  function kailash(...colors) {
    sky(...(colors.length ? colors : ["#4a7ac4", "#a8d0f0", "#eaf6ff"]));
    peaks(690, 430, "#7a8fb8", "#ffffff", 2);
    peaks(700, 230, "#93a8cc", "#ffffff", 9);
    ground("#dfeaf6");
  }
  function mandap() {
    for (const x of [-250, 250]) {
      box("#c98a1b", x - 14, 210, 28, 530);
      for (let y = 240; y < 720; y += 42)
        oval(y % 84 ? "#ff8a00" : "#ffc21c", x, y, 22, 17);
    }
    shape("#d81f4a", "M-300 220Q-150 70 0 60Q150 70 300 220Q0 150 -300 220Z");
    line(GOLD, 8, "M-300 220Q0 150 300 220");
    toran(-250, 232, 0, 206, 50);
    toran(0, 206, 250, 232, 50);
  }
  const brahma = (x, y, s) =>
    person(x, y, {
      s,
      skin: "#e8b48c",
      crown: "mukut",
      heads: 3,
      beard: "#f3efe6",
      hair: "#f3efe6",
      cut: "long",
      jewels: true,
      bottom: "#e4572e",
      halo: "#ffe9a8",
      arms: NAMASTE,
    });
  function lingam(x, y) {
    glow(x, y - 130, 260, "#cfe4ff", 0.7);
    at(x, y, () => {
      shape(
        "#6a6a7e",
        "M-120 0Q-124 -34 -60 -38H60Q160 -44 176 -26Q150 0 120 0Z",
      );
      shape(
        blend(-210, -20, "#4a4a5e", "#2a2a3a"),
        "M-52 -34V-150A52 58 0 0 1 52 -150V-34Z",
      );
      line("#f3efe6", 6, "M-34 -146H34M-34 -130H34M-34 -114H34");
      oval("#d81f2f", 0, -130, 6, 10);
      const drip = wrap(T * 1.2, 1);
      at(0, -330, pot("#c98a1b"), { s: 1.1 });
      for (let i = 0; i < 5; i++)
        oval("#bfe8ff", 0, -314 + wrap(drip + i / 5, 1) * 110, 3.4, 8);
      for (let i = 0; i < 9; i++)
        oval(i % 2 ? "#3f9a45" : "#ffffff", -52 + i * 13, -40, 10, 7, i);
    });
  }

  STORIES.ramnavami = {
    title: "The birth of Lord Ram",
    scenes: [
      [
        8,
        "King Dasharath of Ayodhya had no children. He held a great fire ritual and prayed for a son.",
        (t) => {
          hall("#7a2f1f", "#d98a4a");
          who("king", -215, 752, { s: 1.05, arms: NAMASTE });
          person(225, 752, {
            s: 1,
            skin: "#c98a5b",
            cut: "bun",
            beard: "#f3efe6",
            hair: "#d8d2c6",
            bottom: "#ff8a1f",
            scarf: "#ff8a1f",
            mark: "vishnu",
            legs: "sit",
            arms: [[50, 40], REST[1]],
          });
          kund(0, 752);
          const k = span(t, 3, 5.5);
          glow(0, 430, 280 * k, "#ffe27a", 0.9);
          person(0, mix(700, 600, k), {
            ...CAST.lakshman,
            s: 0.95,
            skin: "#ffcf7a",
            bottom: "#ff5a1f",
            halo: "#ffe27a",
            legs: "none",
            alpha: k,
            arms: [
              [50, -80],
              [50, -80],
            ],
            over: () => at(0, -150, pot("#f2b431"), { s: 1.1 }),
          });
          flame(0, 716, 1 + k * 0.5, 2);
        },
      ],
      [
        7,
        "A shining being rose from the flames with a bowl of sweet kheer, and the king shared it with his three queens.",
        (t) => {
          hall("#7a2f1f", "#d98a4a");
          who("king", -250, 752, {
            s: 1.08,
            arms: [REST[0], [62, 40]],
            hold: [null, pot("#f2b431")],
            look: 1,
          });
          [
            ["#8f43c4", "#1c6fae"],
            ["#1c9c5b", "#c4202f"],
            ["#e0356f", "#d98a1c"],
          ].forEach(([bottom, top], i) => {
            const k = span(t, 1 + i * 1.3, 2.2 + i * 1.3);
            who("queen", -20 + i * 150, 754, {
              s: 1,
              bottom,
              top,
              veil: bottom,
              arms: [
                [42, -70],
                [42, -70],
              ],
              over: () => k > 0 && at(0, -148, pot("#f2b431"), { s: 0.6 * k }),
            });
            sparkles(-20 + i * 150, 590, 90 * k, 8);
          });
        },
      ],
      [
        9,
        "At noon on the ninth day of Chaitra, Ram was born. Soon came his brothers Bharat, Lakshman and Shatrughna.",
        (t) => {
          sky("#4fa8e8", "#bfe6ff", "#fff0c0");
          sun(0, 160, 66);
          palace(0, 660, 1.05, "#f0c890", "#e0893a");
          ground("#c98f56", 660);
          const colors = ["#6fa3dc", "#7fb0e0", "#dba274", "#e3b088"];
          [-300, -100, 100, 300].forEach((x, i) => {
            const k = span(t, 0.8 + i * 1.1, 2 + i * 1.1);
            at(
              x,
              770,
              () =>
                cradle(0, 0, 1, () =>
                  baby(
                    6,
                    82,
                    0.98,
                    colors[i],
                    ["#ffd23f", "#ff8a1f", "#e4572e", "#2fd180"][i],
                  ),
                ),
              { s: mix(0.7, 1.12, k), alpha: k },
            );
            if (!i) glow(x, 720, 150 * k, "#ffe27a", 0.7);
          });
          petals(44);
        },
      ],
      [
        8,
        "Ayodhya danced with joy. On Rama Navami we sing for the prince who always chose what was right.",
        (t) => {
          sky("#4fa8e8", "#ffe0a8");
          palace(0, 690, 1.2, "#f0c890", "#e0893a");
          ground("#b87a46", 690);
          toran(L, 40, 0, 40, 60);
          toran(0, 40, R, 40, 60);
          crowd(8, 745, 0.76, { dance: true });
          glow(0, 640, 210, "#ffe9a8", 0.9);
          who("ram", 0, 788, {
            s: 1.25,
            child: true,
            arms: [REST[0], [60, 50]],
            hold: [null, bowProp],
          });
          petals(46);
          wish("Happy Rama Navami!", t, 100);
        },
      ],
    ],
  };
  function kund(x, y) {
    poly("#a8482e", [
      [x - 104, y - 44],
      [x + 104, y - 44],
      [x + 78, y + 12],
      [x - 78, y + 12],
    ]);
    box("#c9683e", x - 118, y - 62, 236, 22);
    for (let i = -4; i <= 4; i++)
      oval(i % 2 ? "#ffd23f" : "#ffffff", x + i * 25, y - 50, 6);
  }

  STORIES.rakhi = {
    title: "Krishna and Draupadi’s promise",
    scenes: [
      [
        7,
        "One day Krishna cut his finger. While others ran for bandages, Draupadi did not wait.",
        (t) => {
          hall("#1f3a6a", "#5a7ab8");
          who("krishna", -130, 752, {
            s: 1.15,
            mood: "sad",
            arms: [REST[0], [70, 50]],
            hold: [
              null,
              () => {
                for (let i = 0; i < 3; i++)
                  oval("#d81f2f", 2, 8 + wrap(T * 0.8 + i / 3, 1) * 60, 4, 6);
              },
            ],
            look: 1,
          });
          who("queen", mix(390, 150, span(t, 1.5, 4)), 754, {
            s: 1.05,
            bottom: "#e0356f",
            top: "#d98a1c",
            veil: "#e0356f",
            mood: "open",
            arms: [[70, 20], REST[1]],
            step: t < 4 ? T * 6 : 0,
            look: -1,
          });
          folk(1, -370, 756, { s: 0.82, arms: CHEER, mood: "open" });
          folk(3, 380, 756, {
            s: 0.82,
            arms: CHEER,
            mood: "open",
            alpha: span(t, 2, 4),
          });
        },
      ],
      [
        8,
        "She tore a strip from her own sari and tied it round his hand.",
        (t) => {
          hall("#1f3a6a", "#5a7ab8");
          const k = span(t, 1.5, 5);
          glow(0, 500, 230 * k, "#ffe9a8", 0.9);
          who("krishna", -140, 752, {
            s: 1.3,
            arms: [REST[0], [84, 10]],
            look: 1,
          });
          who("queen", 145, 754, {
            s: 1.22,
            bottom: "#e0356f",
            top: "#d98a1c",
            veil: "#e0356f",
            arms: [[74, 26], REST[1]],
            look: -1,
          });
          rope("#e0356f", 15, [
            [-14, 484],
            [mix(110, 2, k), mix(560, 500, k)],
          ]);
          at(-10, 486, () => {
            rope("#e0356f", 20, [
              [-10, 0],
              [16, 4],
            ]);
            rakhi(4, 2, 0.5 * k);
          });
          sparkles(0, 490, 130 * k, 14);
        },
      ],
      [
        7,
        "Krishna was deeply moved. “I will always protect you,” he promised, and he kept his word.",
        (t) => {
          hall("#2a2a6a", "#7a7ac8");
          glow(-60, 480, 420, "#ffe9a8", 0.6);
          who("krishna", -110, 752, {
            s: 1.35,
            arms: [
              [40, 90],
              [50, 100],
            ],
            garland: "#ff8a00",
            hold: [null, null],
          });
          who("queen", 175, 754, {
            s: 1.15,
            bottom: "#e0356f",
            top: "#d98a1c",
            veil: "#e0356f",
            arms: NAMASTE,
            look: -1,
          });
          speech(150, 230, "I will always protect you.", span(t, 1, 1.6), -1);
        },
      ],
      [
        8,
        "On Raksha Bandhan, sisters tie a rakhi on their brothers’ wrists, and brothers make the same promise.",
        (t) => {
          sky("#ffd9b0", "#ffeedd");
          box("#e8b48c", L, 640, R - L, BOT);
          bunting(30, ["#e0356f", "#ffb300", "#8a2a80", "#ff7a1a"]);
          at(-125, 770, () =>
            person(0, 0, {
              s: 1.25,
              style: "suit",
              top: "#ffb52e",
              bottom: "#f7f0e0",
              mark: "dot",
              arms: [REST[0], [86, 6]],
              look: 1,
            }),
          );
          person(130, 772, {
            s: 1.2,
            style: "lehenga",
            top: "#1c9c5b",
            bottom: "#e0356f",
            cut: "long",
            mark: "dot",
            arms: [[74, 24], REST[1]],
            look: -1,
            jewels: true,
          });
          rakhi(-6, 520, 1.1 * span(t, 1, 2.2));
          for (const [x, c] of [
            [-330, "#8f43c4"],
            [330, "#1f8fe0"],
          ])
            gift(x, 772, 1.1, c);
          petals(30, ["#ff8fb8", "#ffd23f", "#ffffff"]);
          wish("Happy Raksha Bandhan!", t, 150);
        },
      ],
    ],
  };
  function rakhi(x, y, s) {
    if (s <= 0.02) return;
    at(
      x,
      y,
      () => {
        for (let i = 0; i < 12; i++)
          oval(
            "#ffb300",
            Math.cos((i / 12) * TAU) * 30,
            Math.sin((i / 12) * TAU) * 30,
            11,
            8,
            (i / 12) * TAU,
          );
        for (let i = 0; i < 10; i++)
          oval(
            "#e0245e",
            Math.cos((i / 10) * TAU) * 19,
            Math.sin((i / 10) * TAU) * 19,
            10,
            7,
            (i / 10) * TAU,
          );
        oval("#ffe27a", 0, 0, 14);
        oval("#1c8f6a", 0, 0, 6);
      },
      { s, turn: T * 20 },
    );
  }
  function gift(x, y, s, color) {
    at(
      x,
      y,
      () => {
        box(color, -44, -70, 88, 70);
        box(shade(color, 0.2), -50, -84, 100, 20);
        box("#ffd23f", -8, -84, 16, 84);
        line(
          "#ffd23f",
          8,
          "M0 -84Q-34 -124 -38 -94Q-30 -84 0 -84Q34 -124 38 -94Q30 -84 0 -84",
        );
      },
      { s },
    );
  }

  STORIES.ganesh = {
    title: "How Ganesha got his elephant head",
    scenes: [
      [
        7,
        "Goddess Parvati shaped a little boy from turmeric paste and breathed life into him.",
        (t) => {
          kailash("#5a8ad4", "#ffd9a8");
          const k = span(t, 1.5, 4);
          who("parvati", -140, 752, {
            s: 1.15,
            crown: "tiara",
            arms: [REST[0], [76, 20]],
            look: 1,
          });
          glow(100, 640, 220 * k, "#ffe27a", 0.9);
          person(100, 756, {
            s: 0.78,
            child: true,
            skin: "#eab54a",
            bottom: "#f2b431",
            trim: "#d81f4a",
            jewels: k > 0.6,
            alpha: mix(0.35, 1, k),
            mood: k > 0.8 ? "smile" : "sleep",
            arms: k > 0.8 ? CHEER : REST,
          });
          sparkles(100, 640, 160 * k, 20);
        },
      ],
      [
        8,
        "She asked him to guard her door. When Lord Shiva came home, the boy bravely refused to let him in.",
        (t) => {
          kailash("#5a8ad4", "#ffd9a8");
          palace(-250, 730, 0.86, "#d8c8e8", "#8f7ac4");
          person(-110, 756, {
            s: 0.8,
            child: true,
            skin: "#eab54a",
            bottom: "#f2b431",
            jewels: true,
            mood: "angry",
            closed: true,
            arms: [REST[0], [80, 10]],
            hold: [null, staff("#8a5a30", 130, 110)],
            look: 1,
          });
          who("shiva", mix(400, 190, span(t, 0, 3)), 752, {
            s: 1.22,
            flip: 1,
            mood: t > 4 ? "angry" : "smile",
            closed: true,
            arms: [[60, 50], REST[1]],
            hold: [null, trident(0)],
            legs: t < 3 ? "walk" : "stand",
            step: T * 5,
            look: -1,
          });
          speech(-60, 380, "Nobody may enter!", span(t, 3, 3.6), -1);
        },
      ],
      [
        8,
        "In anger Shiva struck off his head. Parvati wept, so Shiva gave the boy the head of an elephant and brought him back.",
        (t) => {
          kailash("#3a3a7a", "#c4789a", "#ffd9a8");
          const flash = span(t, 0, 0.5) * (1 - span(t, 0.8, 2));
          const k = span(t, 3, 5);
          glow(0, 610, 330 * Math.max(flash, k), "#fff3b0", 1);
          who("parvati", -240, 754, {
            s: 1.08,
            mood: k > 0.5 ? "smile" : "sad",
            arms: NAMASTE,
            crown: "tiara",
            look: 1,
          });
          who("shiva", 240, 752, {
            s: 1.18,
            mood: k > 0.2 ? "calm" : "sad",
            arms: [[74, 60], REST[1]],
            hold: [null, trident(0)],
            look: -1,
          });
          if (k > 0)
            who("ganesh", 0, 756, {
              s: 0.92 * mix(0.7, 1, k),
              child: true,
              alpha: k,
              arms: k > 0.8 ? CHEER : NAMASTE,
            });
          else oval("#ffffff", 0, 720, 120 * (1 - flash * 0.4), 30);
          sparkles(0, 600, 240 * k, 26, "#ffffff");
        },
      ],
      [
        7,
        "“You will be worshipped before all the gods,” Shiva blessed him. Ganesha removes every obstacle.",
        (t) => {
          kailash("#5a8ad4", "#ffd9a8");
          glow(0, 540, 420, "#ffe27a", 0.8);
          ganpati(0, 742, 1.25);
          who("shiva", -290, 752, { s: 1, arms: [REST[0], [60, 90]] });
          who("parvati", 290, 754, { s: 0.95, arms: [[60, 90], REST[1]] });
          petals(30, ["#ff4f6f", "#ff9d1c", "#ffd23f"]);
        },
      ],
      [
        9,
        "For ten days homes welcome him with modaks and music. Then he is carried to the water: “Come back soon next year!”",
        (t) => {
          sky("#3a2a6a", "#d8586a", "#ffc87a");
          sun(-280, 420, 60, false);
          water(640, "#2f6f9f", 9);
          at(0, 0, () => box("#d8a86a", L, 730, R - L, BOT));
          const bob = Math.abs(sway(4)) * 10;
          at(0, -bob, () => {
            box("#a8641c", -210, 640, 420, 20);
            ganpati(0, 640, 1.05);
            toran(-140, 660, 140, 660, 26);
          });
          crowd(8, 770, 0.72, { dance: true, arms: CHEER }, 0.8);
          petals(46, ["#ff2e88", "#ff9d1c", "#ffd23f"]);
          wish("Ganpati Bappa Morya!", t, 80);
        },
      ],
    ],
  };
  const modak = () => {
    shape(
      "#ffe9b8",
      "M0 -40C3 -26 26 -18 25 2C24 16 12 18 0 18S-24 16 -25 2C-26 -18 -3 -26 0 -40Z",
    );
    line(
      "#d9a54a",
      2,
      "M0 -34V14M-3 -28C-12 -14 -16 0 -12 14M3 -28C12 -14 16 0 12 14",
    );
  };
  const ganpati = (x, y, s) => {
    box("#c4202f", x - 130 * s, y - 14 * s, 260 * s, 26 * s);
    box(GOLD, x - 146 * s, y + 6 * s, 292 * s, 14 * s);
    who("ganesh", x, y - 22 * s, {
      s,
      legs: "sit",
      garland: "#ff4f6f",
      arms: [
        [44, 60],
        [38, 30],
      ],
      hold: [null, modak],
      more: [
        [-1, 112, 46, lotus],
        [1, 112, 46, mace(12)],
      ],
    });
  };

  STORIES.karwachauth = {
    title: "Queen Veeravati and the moon",
    scenes: [
      [
        7,
        "Queen Veeravati fasted all day for her husband’s long life, waiting to see the moon before eating.",
        (t) => {
          sky("#e8703a", "#ffb86a", "#ffe0b0");
          sun(-250, mix(300, 520, span(t, 0, 7)), 56);
          palace(230, 700, 0.95, "#d8a05a", "#a8482e");
          ground("#a8643a");
          veera(-90, 752, 1.25, {
            legs: "sit",
            arms: [
              [40, -60],
              [40, -60],
            ],
            mood: "sad",
          });
          at(
            -250,
            770,
            () => {
              pot("#c98a1b")();
            },
            { s: 1.6 },
          );
        },
      ],
      [
        8,
        "Her seven brothers could not bear to see her hungry. They lit a lamp behind a tree and said, “Look, the moon!”",
        (t) => {
          sky("#1a1440", "#4a2a6a", "#7a3a5a");
          stars(0.6);
          ground("#3a2a3a");
          glow(230, 330, 160, "#ffe27a", 0.8);
          oval("#ffe9a8", 230, 330, 44);
          tree(230, 740, 2.1, "#23503a");
          for (let i = 0; i < 4; i++)
            folk(i * 2 + 1, 30 + i * 118, 758, {
              s: 0.75,
              arms: i ? REST : [REST[0], [140, 20]],
              flip: -1,
            });
          veera(-240, 754, 1.12, {
            arms: [REST[0], [60, 100]],
            mood: "open",
            look: 1,
          });
          speech(20, 400, "Look, the moon!", span(t, 1.2, 1.8), 1);
        },
      ],
      [
        8,
        "She broke her fast too soon, and her husband fell gravely ill. For a year she prayed and kept every fast with care.",
        (t) => {
          hall("#2a1f4a", "#6a4a7a");
          box("#8a4a2a", 30, 660, 330, 60);
          box("#e8d8f0", 30, 630, 330, 36);
          at(
            292,
            634,
            () =>
              person(0, 0, {
                ...CAST.king,
                s: 0.92,
                halo: null,
                legs: "none",
                mood: "sleep",
                arms: REST,
              }),
            { turn: -82 },
          );
          shape(
            "#8f43c4",
            "M165 664V622Q176 596 215 598H345Q360 602 360 622V664Z",
          );
          veera(-215, 754, 1.2, { legs: "sit", arms: NAMASTE, mood: "calm" });
          for (let i = 0; i < 5; i++) if (t > i) diya(-330 + i * 70, 792, 1);
        },
      ],
      [
        10,
        "Her devotion brought him back to health. Today women see the moon through a sieve, then their husbands offer water.",
        (t) => {
          sky("#0f1440", "#2f2a6a", "#7a3a6a");
          stars(1);
          moon(120, mix(420, 190, span(t, 0, 3)), 82);
          ground("#4a2f3a", 700);
          for (let i = -6; i <= 6; i++) diya(i * 74, 800, 0.8);
          const drink = span(t, 6, 7);
          veera(-130, 762, 1.35, {
            arms: [REST[0], drink ? [40, -60] : [118, 20]],
            hold: [null, drink ? null : sieve],
            look: 1,
          });
          person(150, 762, {
            s: 1.35,
            style: "suit",
            top: "#8f1d3a",
            bottom: "#f7f0e0",
            crown: "turban",
            hat: "#f2b431",
            moustache: "#1d1420",
            look: -1,
            arms: [drink ? [74, 40] : REST[0], REST[1]],
            hold: [drink ? pot("#c98a1b") : null],
          });
          wish("Happy Karwa Chauth!", t, 80);
        },
      ],
    ],
  };
  const veera = (x, y, s, o) =>
    who("queen", x, y, {
      s,
      bottom: "#c4202f",
      top: "#d98a1c",
      veil: "#c4202f",
      ...o,
    });
  const sieve = () => {
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#c98a1b";
    ctx.beginPath();
    ctx.arc(0, -46, 46, 0, TAU);
    ctx.stroke();
    line(
      "#fff6d8aa",
      1.8,
      "M-30 -80V-12M-15 -88V-4M0 -92V0M15 -88V-4M30 -80V-12M-42 -64H42M-46 -46H46M-42 -28H42",
    );
  };

  // ---------- Festivals from around the world ----------
  STORIES.lunar = {
    title: "The beast called Nian",
    scenes: [
      [
        7,
        "Long ago, a beast called Nian came every New Year’s Eve to frighten a village, and everyone hid.",
        (t) => {
          village("#141a40", "#3a2a5a");
          snow(50);
          beast(mix(520, 150, span(t, 0.5, 5)), 770, "nian", {
            s: 1.5,
            flip: -1,
            step: T * 4,
            roar: true,
          });
          folk(0, -200 - t * 14, 760, { s: 0.7, arms: CHEER, mood: "open" });
          folk(1, -310 - t * 14, 760, {
            s: 0.7,
            arms: CHEER,
            mood: "open",
            crown: "cone",
            hat: "#d8b46a",
          });
        },
      ],
      [
        8,
        "A wise old man knew its secret: Nian feared the colour red, bright fire and loud noise.",
        (t) => {
          village("#141a40", "#5a2a4a", true);
          person(-190, 758, {
            s: 1.15,
            style: "robe",
            top: "#c4202f",
            bottom: "#c4202f",
            beard: "#f3efe6",
            hair: "#f3efe6",
            skin: "#e8b88c",
            arms: [REST[0], [84, 10]],
            hold: [staff("#8a5a30", 160, 130), crackers],
          });
          beast(mix(210, 420, span(t, 3, 7)), 770, "nian", {
            s: 1.3,
            flip: t > 3 ? 1 : -1,
            step: T * 8,
          });
        },
      ],
      [
        9,
        "Nian fled and never returned. So homes glow red, lanterns shine and firecrackers ring in the New Year.",
        (t) => {
          village("#1a1040", "#8f2a4a", true);
          fireworks(4, 60);
          for (let i = 0; i < 7; i++)
            lantern(
              mix(L, R, (i + 0.5) / 7),
              150 + (i % 2) * 60 + sway(1, i) * 8,
              0.9,
            );
          for (let i = 0; i < 6; i++)
            person(-340 + i * 136, 762, {
              s: 0.85,
              style: i % 2 ? "robe" : "lehenga",
              top: "#c4202f",
              bottom: i % 2 ? "#c4202f" : "#e0356f",
              skin: "#f0c8a0",
              cut: i % 2 ? "short" : "bun",
              arms: [
                [125 + sway(5, i) * 24, 30],
                [125 - sway(5, i) * 24, 30],
              ],
              step: T * 5 + i,
            });
          wish("Happy Lunar New Year!", t, 70);
        },
      ],
    ],
  };
  const crackers = () => {
    rope("#8a1a1a", 3, [
      [0, 0],
      [sway(9) * 6, 130],
    ]);
    for (let i = 0; i < 8; i++)
      at(
        (i % 2 ? 9 : -9) + sway(9) * i * 0.7,
        12 + i * 15,
        () => box("#e4312b", -5, -10, 10, 22),
        { turn: i % 2 ? 30 : -30 },
      );
    glow(0, 140, 80, "#ffe27a", 0.8 + sway(20) * 0.2);
    sparkles(0, 140, 60, 12, "#fff3b0");
  };
  function lantern(x, y, s = 1) {
    glow(x, y, 90 * s, "#ff6a3a", 0.5);
    at(
      x,
      y,
      () => {
        rope("#c98a1b", 3, [
          [0, -90],
          [0, -34],
        ]);
        oval("#e4312b", 0, 0, 40, 34);
        line("#ff8a6a", 3, "M-20 -28Q-34 0 -20 28M20 -28Q34 0 20 28M0 -34V34");
        box("#ffd23f", -18, -39, 36, 9);
        box("#ffd23f", -18, 30, 36, 9);
        line("#ffd23f", 4, "M0 38V70M-8 40V60M8 40V60");
      },
      { s },
    );
  }
  function village(top, low, lit) {
    sky(top, low);
    stars(0.8);
    peaks(690, 260, shade(low, -0.25), "#ffffff66", 3);
    ground("#dfe6f2");
    for (const [x, s] of [
      [-330, 1.2],
      [-60, 0.95],
      [330, 1.15],
    ])
      at(
        x,
        712,
        () => {
          box("#a8483a", -84, -110, 168, 110);
          shape(
            "#3a4a5a",
            "M-128 -92Q-90 -110 -70 -158H70Q90 -110 128 -92Q60 -112 0 -112Q-60 -112 -128 -92Z",
          );
          box(lit ? "#ffd76a" : "#4a2a24", -24, -66, 48, 66);
          for (const a of [-62, 40])
            box(lit ? "#ffd76a" : "#4a2a24", a, -80, 24, 30);
          if (lit) glow(0, -50, 130, "#ffb52e", 0.5);
        },
        { s },
      );
  }

  STORIES.carnival = {
    title: "The last great party before Lent",
    scenes: [
      [
        7,
        "Lent was forty quiet days before Easter with no rich food. So people cooked everything first, and shared a feast.",
        (t) => {
          sky("#ffb86a", "#ffe6c0");
          town(["#e8705a", "#ffd86a", "#6fc3b8", "#f2a0b8", "#8fb8e8"]);
          ground("#c9a07a");
          box("#7a4a2a", -300, 640, 600, 22);
          for (const x of [-260, 240]) box("#6a3a1e", x, 660, 20, 100);
          for (let i = 0; i < 7; i++) {
            oval("#fffaf0", -240 + i * 80, 636, 34, 9);
            oval(
              ["#e8953a", "#c4502e", "#ffd23f"][i % 3],
              -240 + i * 80,
              622,
              22,
              15,
            );
          }
          for (let i = 0; i < 5; i++)
            at(0, 0, () =>
              folk(i, -290 + i * 145, 640 + 116, {
                west: true,
                s: 0.85,
                arms: [[60 + sway(3, i) * 20, 80], REST[1]],
                mood: "open",
              }),
            );
        },
      ],
      [
        9,
        "Then came music, masks and dancing in the streets, where rich and poor were all the same for a day.",
        (t) => {
          sky("#3a1a6a", "#c4387a", "#ffa04a");
          town(["#8f43c4", "#e0356f", "#1f8fe0", "#ff8a1f", "#1c9c5b"]);
          ground("#5a2a5a");
          bunting(40);
          for (let i = 0; i < 6; i++)
            folk(i, -375 + i * 150, 760, {
              west: i % 2 === 0,
              dance: true,
              s: 0.95,
              over: () => mask(CLOTH[i]),
            });
          confetti(80);
        },
      ],
      [
        8,
        "From Venice to Rio, the parade still rolls every year. Come and dance!",
        (t) => {
          sky("#1a1050", "#8f2a8f", "#ff7a5a");
          stars(0.5);
          fireworks(4, 60);
          ground("#4a1f5a");
          at(sway(0.6) * 40, 0, () => {
            shape(
              "#ffd23f",
              "M-330 730Q-340 600 -200 610H200Q340 600 330 730Z",
            );
            for (let i = 0; i < 9; i++)
              oval(PARTY[i % 6], -260 + i * 65, 680, 18);
            for (const x of [-200, 200]) oval("#2a1420", x, 740, 40);
            person(0, 612, {
              s: 1.15,
              style: "lehenga",
              top: "#1c9c5b",
              bottom: "#ff2e88",
              skin: "#a4663d",
              cut: "long",
              jewels: true,
              arms: [
                [130 + sway(5) * 16, 24],
                [130 - sway(5) * 16, 24],
              ],
              step: T * 5,
              behind: () => {
                for (let i = -7; i <= 7; i++)
                  at(
                    0,
                    -190,
                    () =>
                      shape(
                        PARTY[(i + 9) % 6],
                        "M-12 0Q-30 -120 0 -190Q30 -120 12 0Z",
                      ),
                    { turn: i * 14 + sway(3, i) * 3 },
                  );
              },
            });
          });
          crowd(6, 785, 0.7, { dance: true }, 0.9);
          confetti(90);
          wish("Happy Carnival!", t, 70);
        },
      ],
    ],
  };
  const mask = (color) => {
    shape(
      color,
      "M-31 -264Q-20 -276 0 -268Q20 -276 31 -264Q28 -244 12 -246Q0 -252 -12 -246Q-28 -244 -31 -264Z",
    );
    for (const side of [-1, 1]) oval("#1d1420", side * 13, -257, 6.5, 4);
    at(26, -268, () => plume(), { s: 0.42, turn: 34 });
  };
  function confetti(count, colors = PARTY) {
    const tall = BOT - TOP + 60;
    for (let i = 0; i < count; i++)
      at(
        mix(L, R, rnd(i)) + sway(1.4, i) * 24,
        TOP - 30 + wrap(rnd(i + 50) * tall + T * (90 + rnd(i + 4) * 80), tall),
        () => box(colors[i % colors.length], -6, -4, 12, 8),
        { turn: T * 160 + i * 40 },
      );
  }
  function town(colors) {
    for (let i = -5; i <= 5; i++) {
      const color = colors[(i + 10) % colors.length];
      const x = i * 156;
      const tall = 270 + rnd(i + 30) * 130;
      box(color, x - 76, 700 - tall, 152, tall + 10);
      poly(shade(color, -0.35), [
        [x - 86, 700 - tall],
        [x, 630 - tall],
        [x + 86, 700 - tall],
      ]);
      for (let a = 0; a < 3; a++)
        for (const k of [-46, 14])
          box(shade(color, -0.45), x + k, 730 - tall + a * 84, 32, 46);
    }
  }

  STORIES.eid = {
    title: "The moon that ends Ramadan",
    scenes: [
      [
        7,
        "Through the month of Ramadan, families fast from dawn to sunset, pray, and think of those who have less.",
        (t) => {
          sky("#2a1f5a", "#c4587a", "#ffb86a");
          sun(-220, mix(420, 620, span(t, 0, 7)), 58, false);
          mosque(170, 700, 1);
          ground("#7a5a4a", 700);
          for (let i = 0; i < 4; i++)
            muslim(i, -350 + i * 130, 760, {
              s: 0.92,
              arms: [
                [40, 100],
                [40, 100],
              ],
              mood: "calm",
            });
          for (let i = -1; i < 3; i++)
            lantern2(i * 200 - 60, 190 + (i % 2) * 40);
        },
      ],
      [
        7,
        "Then everyone looks up, and there it is: the thin new moon. Ramadan is over, and tomorrow is Eid!",
        (t) => {
          sky("#0f1a4a", "#3a3a8f", "#a8609c");
          stars(1);
          const k = span(t, 0.8, 3);
          at(160, 210, () => crescent(0, 0, 74), { alpha: k });
          mosque(-330, 700, 0.8, true);
          ground("#2f3a4a", 700);
          for (let i = 0; i < 4; i++)
            muslim(i, -190 + i * 135, 762, {
              s: i === 2 ? 0.7 : 1,
              child: i === 2,
              arms: [REST[0], k > 0.5 ? [140, 14] : REST[1]],
              mood: "open",
              look: 1,
            });
        },
      ],
      [
        9,
        "People pray together, give to those in need, hug their friends and share sweet seviyan. Eid Mubarak!",
        (t) => {
          sky("#4fb0c8", "#d8f3e8", "#fff3cf");
          mosque(0, 690, 1.15);
          ground("#6fa87a", 690);
          bunting(20, ["#1c9c5b", "#ffd23f", "#ffffff", "#0f8f8f"]);
          for (const side of [-1, 1])
            muslim(
              side < 0 ? 1 : 3,
              side * mix(110, 44, span(t, 1, 2.4)),
              764,
              {
                s: 1.12,
                arms: side < 0 ? [REST[0], [70, -20]] : [[70, -20], REST[1]],
              },
            );
          muslim(0, -250, 766, {
            s: 1.02,
            arms: [REST[0], [60, 50]],
            hold: [null, bowl],
          });
          muslim(2, 260, 766, {
            s: 0.75,
            child: true,
            arms: CHEER,
            mood: "open",
          });
          gift(-350, 780, 0.8, "#1c9c5b");
          gift(355, 780, 0.8, "#8f43c4");
          wish("Eid Mubarak!", t, 110, "#ffffff");
        },
      ],
    ],
  };
  const bowl = () => {
    shape("#ffffff", "M-34 -20H34Q28 12 0 12Q-28 12 -34 -20Z");
    oval("#ffe3a8", 0, -20, 32, 9);
    line("#e8b04a", 3, "M-20 -21Q-10 -27 0 -21T20 -21");
  };
  function muslim(i, x, y, o) {
    const woman = i % 2 === 0;
    const color = ["#0f8f8f", "#f7f7f0", "#8f43c4", "#dff0e8"][i % 4];
    person(x, y, {
      style: "robe",
      top: color,
      bottom: color,
      trim: woman ? "#ffd23f" : "#c9d8d0",
      skin: SKIN[i % 5],
      ...(woman
        ? { crown: "hood", hat: shade(color, 0.25) }
        : { crown: "cap", hat: "#ffffff", beard: i === 1 ? "#2a1a14" : null }),
      ...o,
    });
  }
  function lantern2(x, y) {
    glow(x, y, 80, "#ffcf5a", 0.6);
    at(x, y, () => {
      rope("#c98a1b", 3, [
        [0, TOP],
        [0, -50],
      ]);
      poly("#c98a1b", [
        [-20, -34],
        [0, -58],
        [20, -34],
      ]);
      poly("#ffe27a", [
        [-22, -32],
        [22, -32],
        [30, 6],
        [14, 34],
        [-14, 34],
        [-30, 6],
      ]);
      line("#c98a1b", 4, "M-22 -32H22L30 6L14 34H-14L-30 6ZM0 -32V34M-30 6H30");
    });
  }
  function mosque(x, y, s, lit) {
    at(
      x,
      y,
      () => {
        const wall = "#f3ead6";
        for (const side of [-1, 1]) {
          box(shade(wall, -0.08), side * 220 - 17, -380, 34, 380);
          box("#1c8f7a", side * 220 - 24, -290, 48, 12);
          shape(
            "#1c8f7a",
            new Path2D(
              `M${side * 220 - 20} -380Q${side * 220} -452 ${side * 220 + 20} -380Z`,
            ),
          );
          shape(
            "#1c8f7a",
            new Path2D(
              `M${side * 120 - 44} -180C${side * 120 - 54} -230 ${side * 120 - 14} -240 ${side * 120} -262C${side * 120 + 14} -240 ${side * 120 + 54} -230 ${side * 120 + 44} -180Z`,
            ),
          );
        }
        box(wall, -180, -180, 360, 180);
        shape(
          "#24a88f",
          "M-86 -180C-108 -270 -30 -300 0 -346C30 -300 108 -270 86 -180Z",
        );
        rope(GOLD, 4, [
          [0, -340],
          [0, -372],
        ]);
        crescent(0, -386, 13);
        for (const a of [-120, 0, 120])
          shape(
            lit ? "#ffd76a" : "#8a7a5a",
            new Path2D(
              `M${a - 30} 0V-84Q${a - 28} -112 ${a} -132Q${a + 28} -112 ${a + 30} -84V0Z`,
            ),
          );
      },
      { s },
    );
  }

  STORIES.songkran = {
    title: "Washing the old year away",
    scenes: [
      [
        7,
        "In Thailand the new year begins in April. Families first pour scented water over Buddha statues at the temple.",
        (t) => {
          sky("#4fb0e8", "#d8f0ff", "#fff0c0");
          wat(0, 690, 1.15);
          ground("#c9a86a");
          box("#c4202f", -90, 640, 180, 60);
          person(0, 640, {
            s: 0.92,
            skin: "#f2c040",
            hair: "#e0a82a",
            cut: "bun",
            bottom: "#e8ac2a",
            trim: "#fff0a8",
            legs: "sit",
            arms: [
              [30, -90],
              [30, -90],
            ],
            mood: "calm",
            scarf: "#ffd86a",
            halo: "#fff0a8",
          });
          for (const side of [-1, 1])
            folk(side < 0 ? 0 : 5, side * 200, 760, {
              s: 0.95,
              arms: side < 0 ? [REST[0], [100, 14]] : [[100, 14], REST[1]],
              hold: side < 0 ? [null, pouring] : [pouring],
            });
        },
      ],
      [
        7,
        "The young gently pour water over the hands of their parents and grandparents, who bless them.",
        (t) => {
          sky("#4fb0e8", "#d8f0ff", "#fff0c0");
          palm(-360, 720, 1.5);
          palm(350, 720, 1.7);
          hills(690, 90, "#5fa86a", 2);
          ground("#7ab86a");
          for (const x of [-70, 60])
            person(x, 756, {
              s: 1,
              style: x < 0 ? "sari" : "suit",
              top: x < 0 ? "#8f43c4" : "#1f8fe0",
              bottom: x < 0 ? "#d8a016" : "#f7f0e0",
              hair: "#d8d2c6",
              skin: "#d8a070",
              cut: x < 0 ? "bun" : "short",
              legs: "sit",
              arms: [
                [40, -50],
                [40, -50],
              ],
              garland: "#ffffff",
            });
          folk(2, -240, 758, {
            s: 0.95,
            arms: [REST[0], [88, 16]],
            hold: [null, pouring],
            look: 1,
          });
          folk(3, 235, 758, {
            s: 0.95,
            arms: [[88, 16], REST[1]],
            hold: [pouring],
            look: -1,
            crown: null,
          });
        },
      ],
      [
        9,
        "Then the whole country has a giant water fight, washing away last year’s bad luck. Sawasdee Pi Mai!",
        (t) => {
          sky("#3fa8f0", "#c0ecff");
          sun(300, 140, 50);
          town(["#ffd86a", "#6fc3b8", "#f2a0b8", "#8fb8e8", "#ffb06a"]);
          ground("#8ac0d8");
          for (let i = 0; i < 5; i++)
            folk(i, -340 + i * 170, 764, {
              s: 0.92,
              dance: true,
              crown: "wreath",
              moustache: null,
            });
          beast(-20, 700, "elephant", {
            s: 0.9,
            deco: "#8f43c4",
            color: "#a8a8b8",
          });
          for (let i = 0; i < 90; i++) {
            const k = wrap(T * 0.8 + rnd(i), 1);
            const from = -340 + (i % 5) * 170;
            const way = i % 2 ? 1 : -1;
            oval(
              "#5fc8ffcc",
              from + way * k * 260,
              560 - Math.sin(k * Math.PI) * 190 + k * 80,
              7 + rnd(i) * 7,
              9 + rnd(i) * 8,
            );
          }
          wish("Happy Songkran!", t, 70, "#ffffff");
        },
      ],
    ],
  };
  const pouring = () => {
    at(
      0,
      -6,
      () => shape("#e8e8f0", "M-22 -14H22Q18 14 0 14Q-18 14 -22 -14Z"),
      { turn: 30 },
    );
    for (let i = 0; i < 7; i++)
      oval(
        "#5fc8ff",
        20 + rnd(i) * 6,
        6 + wrap(T * 1.4 + i / 7, 1) * 90,
        3.5,
        7,
      );
  };
  function wat(x, y, s) {
    at(
      x,
      y,
      () => {
        box("#fff6e0", -190, -150, 380, 150);
        for (let i = 0; i < 3; i++)
          poly(["#c4502e", "#e8893a", "#c4502e"][i], [
            [-230 + i * 44, -140 - i * 52],
            [0, -300 - i * 38],
            [230 - i * 44, -140 - i * 52],
          ]);
        line(
          "#f2b431",
          8,
          "M-230 -140Q-250 -150 -252 -176M230 -140Q250 -150 252 -176M0 -376V-420",
        );
        for (const a of [-140, -70, 70, 140])
          box("#f2b431", a - 9, -140, 18, 140);
      },
      { s },
    );
  }

  STORIES.midsummer = {
    title: "The night the Sun hardly sets",
    scenes: [
      [
        7,
        "In the far north, winter is long and dark. So when the longest days arrive, people gather flowers and leaves.",
        (t) => {
          meadow();
          for (let i = 0; i < 4; i++)
            folk(i, -330 + i * 220 + sway(0.7, i) * 20, 762, {
              west: true,
              s: 0.98,
              crown: i % 2 ? null : "wreath",
              arms: [REST[0], [50, 50]],
              hold: [null, bouquet],
              step: T * 3 + i,
            });
        },
      ],
      [
        9,
        "They wrap a tall pole in green, lift it together, and dance around it, even hopping like little frogs!",
        (t) => {
          meadow();
          const up = span(t, 0.4, 3);
          at(0, 740, maypole, { turn: (1 - up) * 76 });
          const ring = Array.from({ length: 8 }, (_, i) => [
            (i / 8) * TAU + T * 0.5,
            i,
          ]).sort((a, b) => Math.sin(a[0]) - Math.sin(b[0]));
          for (const [a, i] of ring)
            folk(i, Math.cos(a) * 330, 730 + Math.sin(a) * 50, {
              west: true,
              dance: true,
              s: 0.72 + Math.sin(a) * 0.1,
              crown: i % 2 ? null : "wreath",
              alpha: span(t, 2, 3.4),
            });
        },
      ],
      [
        8,
        "That night, some put seven flowers under their pillow to dream of the one they will marry.",
        (t) => {
          sky("#5a6ab8", "#f0a0a8", "#ffe0a8");
          sun(250, 590, 50, false);
          hills(690, 80, "#4a7a5a", 3);
          ground("#5a8f5a");
          box("#8a5a3a", -260, 690, 520, 40);
          box("#ffffff", -250, 650, 500, 46);
          oval("#f7f0ff", -178, 648, 74, 26);
          at(
            72,
            642,
            () =>
              person(0, 0, {
                s: 1,
                style: "robe",
                top: "#e8f0ff",
                bottom: "#e8f0ff",
                hair: "#d9a441",
                skin: "#f0c8a4",
                cut: "long",
                mood: "sleep",
                legs: "none",
                arms: REST,
              }),
            { turn: -84 },
          );
          shape(
            "#8fb8e8",
            "M-70 694V626Q-60 604 -20 604H235Q250 608 250 630V694Z",
          );
          for (let i = 0; i < 7; i++)
            flower(-225 + i * 20, 676, 0.7, PARTY[i % 6]);
          const k = span(t, 1.5, 3);
          at(
            120,
            330,
            () => {
              cloud(0, 0, 2.3, "#ffffffdd");
              folk(0, -40, 90, { west: true, s: 0.5, crown: "wreath" });
              folk(1, 40, 90, { west: true, s: 0.5 });
            },
            { alpha: k, s: k },
          );
          for (const [x, y, r] of [
            [-140, 560, 12],
            [-80, 500, 18],
          ])
            oval("#ffffffcc", x, y, r * k);
          wish("Happy Midsummer!", t, 90, "#fff6c0");
        },
      ],
    ],
  };
  function flower(x, y, s, color) {
    at(
      x,
      y,
      () => {
        for (let i = 0; i < 6; i++)
          oval(
            color,
            Math.cos((i / 6) * TAU) * 10,
            Math.sin((i / 6) * TAU) * 10,
            8,
          );
        oval("#ffe27a", 0, 0, 7);
      },
      { s },
    );
  }
  const bouquet = () => {
    line("#3f7d14", 5, "M0 20L-10 -24M0 20V-28M0 20L12 -24");
    [
      [-12, -32],
      [0, -40],
      [14, -32],
    ].forEach(([x, y], i) => flower(x, y, 0.9, PARTY[i]));
  };
  function meadow() {
    sky("#5fb8ee", "#d8f0ff", "#fff6d0");
    sun(270, 170, 56);
    clouds(150, "#ffffffdd", 5, 9);
    hills(660, 100, "#6fae5a", 3);
    for (const [x, s] of [
      [-400, 1.3],
      [390, 1.5],
      [-520, 1.6],
    ])
      pine(x, 710, s);
    hut(-250, 690, 0.75, "#b5382e", "#5a3a2e");
    ground("#5fa04a");
    for (let i = 0; i < 46; i++)
      flower(mix(L, R, rnd(i)), 706 + rnd(i + 9) * 90, 0.45, PARTY[i % 6]);
  }
  function maypole() {
    rope("#3f8a3a", 20, [
      [0, 0],
      [0, -560],
    ]);
    rope("#3f8a3a", 16, [
      [-130, -430],
      [130, -430],
    ]);
    for (const x of [-105, 105]) {
      ctx.strokeStyle = "#3f8a3a";
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(x, -368, 46, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 8; i++)
        flower(
          x + Math.cos((i / 8) * TAU) * 46,
          -368 + Math.sin((i / 8) * TAU) * 46,
          0.8,
          PARTY[i % 6],
        );
    }
    for (let i = 0; i < 9; i++)
      flower(i % 2 ? 8 : -8, -60 - i * 56, 0.9, PARTY[i % 6]);
    poly("#1f6fbf", [
      [0, -560],
      [74, -540],
      [0, -516],
    ]);
    box("#ffd23f", 18, -545, 9, 20);
  }

  STORIES.inti = {
    title: "The festival of the Sun",
    scenes: [
      [
        7,
        "High in the Andes, late June brings the shortest day. The Inca feared their father, the Sun, might drift away.",
        (t) => {
          sky("#4a5a8f", "#a8a0b8", "#e8c8a0");
          andes();
          sun(
            mix(-60, 260, span(t, 0, 7)),
            mix(330, 420, span(t, 0, 7)),
            40,
            false,
          );
          for (let i = 0; i < 4; i++)
            inca(i, -300 + i * 150, 758, {
              s: 0.92,
              mood: "sad",
              arms: NAMASTE,
            });
          beast(320, 770, "llama", { s: 0.95, flip: -1 });
        },
      ],
      [
        8,
        "So the Inca king climbed to the great stone temple in Cusco, raised a golden cup, and asked the Sun to return.",
        (t) => {
          sky("#3a6ac4", "#ffd08a", "#ffe8b8");
          const k = span(t, 2, 6);
          sun(0, mix(330, 190, k), mix(44, 84, k));
          andes();
          for (let i = 0; i < 4; i++)
            box(
              shade("#b8a088", -i * 0.06),
              -300 + i * 50,
              700 - i * 44,
              600 - i * 100,
              50,
            );
          person(0, 570, {
            s: 1.05,
            skin: "#b5764a",
            style: "robe",
            top: "#c4202f",
            bottom: "#ffd23f",
            crown: "inca",
            cut: "long",
            jewels: true,
            arms: CHEER,
            hold: [null, cupGold],
          });
          for (let i = 0; i < 4; i++)
            inca(i, [-370, -250, 250, 370][i], 764, { s: 0.8, arms: CHEER });
        },
      ],
      [
        9,
        "The days grew longer and the crops grew again. Each 24 June, Cusco still dances for Inti, the Sun.",
        (t) => {
          sky("#2f8fe0", "#ffe6a0");
          sun(0, 200, 96);
          andes();
          for (let i = 0; i < 26; i++) wheat(mix(L, R, i / 25), 730);
          for (let i = 0; i < 6; i++)
            inca(i, -360 + i * 144, 766, {
              s: 0.88,
              arms: [
                [125 + sway(5, i) * 26, 30],
                [125 - sway(5, i) * 26, 30],
              ],
              step: T * 5 + i,
              lift: Math.abs(sway(5, i)) * 12,
            });
          confetti(50, ["#e4002b", "#ff8f1c", "#ffd100", "#009a44", "#0057b8"]);
          wish("Happy Inti Raymi!", t, 70, "#ffffff");
        },
      ],
    ],
  };
  const cupGold = () => {
    shape(
      "#ffd23f",
      "M-18 -44H18Q16 -14 4 -10V6H14V12H-14V6H-4V-10Q-16 -14 -18 -44Z",
    );
    glow(0, -30, 60, "#fff0a0", 0.8);
  };
  const inca = (i, x, y, o) =>
    person(x, y, {
      skin: SKIN[(i + 1) % 4],
      style: "robe",
      top: ["#c4202f", "#1f6fbf", "#1c9c5b", "#8f43c4"][i % 4],
      bottom: ["#ff8f1c", "#c4202f", "#ffd100", "#0f8f8f"][i % 4],
      crown: i % 2 ? "inca" : "hat",
      hat: "#8a4a2a",
      cut: "long",
      ...o,
    });
  function andes() {
    peaks(690, 380, "#7a6a8f", "#ffffff", 4);
    peaks(700, 200, "#6f8a5a", null, 12);
    ground("#8a9a5a");
  }

  STORIES.tomatina = {
    title: "The world’s biggest tomato fight",
    scenes: [
      [
        7,
        "Buñol, Spain, 1945. During a town parade, some young people got into a scuffle beside a vegetable stall.",
        (t) => {
          sky("#5fb8ee", "#e8f6ff");
          town(["#f0d8a8", "#e8b07a", "#f3e6cf", "#d8a07a", "#ead0a0"]);
          ground("#d8c09a");
          stall(150, 750);
          for (let i = 0; i < 4; i++)
            folk(i, -340 + i * 120, 762, {
              west: true,
              s: 0.95,
              arms:
                i > 1
                  ? [
                      [80 + sway(7, i) * 20, 40],
                      [80, 40],
                    ]
                  : REST,
              mood: i > 1 ? "angry" : "smile",
              turn: i > 1 ? sway(7, i) * 5 : 0,
            });
          if (t > 3) speech(-40, 390, "¡Oye!", span(t, 3, 3.4), -1);
        },
      ],
      [
        8,
        "Someone grabbed a tomato and threw it. Soon everybody was throwing tomatoes!",
        (t) => {
          sky("#5fb8ee", "#e8f6ff");
          town(["#f0d8a8", "#e8b07a", "#f3e6cf", "#d8a07a", "#ead0a0"]);
          ground("#d8a08a");
          stall(0, 750);
          for (let i = 0; i < 4; i++)
            folk(i, [-350, -200, 200, 350][i], 764, {
              west: true,
              s: 1,
              arms: [
                [130 + sway(6, i) * 40, 20],
                [130 - sway(6, i) * 40, 20],
              ],
              mood: "open",
            });
          tomatoes(26, t);
        },
      ],
      [
        9,
        "It was so much fun that they came back the next year with their own tomatoes, and never stopped.",
        (t) => {
          sky("#5fb8ee", "#ffe0d0");
          town(["#f0d8a8", "#e8b07a", "#f3e6cf", "#d8a07a", "#ead0a0"]);
          for (let i = 0; i < 30; i++)
            splat(
              mix(L, R, rnd(i)),
              330 + rnd(i + 8) * 340,
              26 + rnd(i + 3) * 26,
            );
          ground("#d83a24");
          for (let i = 0; i < 30; i++)
            oval(
              "#ff5a3a",
              mix(L, R, rnd(i + 70)),
              720 + rnd(i + 90) * 80,
              20,
              9,
            );
          for (let i = 0; i < 6; i++)
            folk(i, -375 + i * 150, 768, {
              west: true,
              s: 0.98,
              dance: true,
              mood: "open",
              over: () => {
                splat(8, -170, 16);
                splat(-14, -120, 12);
              },
            });
          tomatoes(44, t);
          wish("¡Viva La Tomatina!", t, 80, "#ffffff");
        },
      ],
    ],
  };
  function splat(x, y, r) {
    for (let i = 0; i < 8; i++)
      oval(
        "#d8281a",
        x + Math.cos((i / 8) * TAU) * r * 0.7,
        y + Math.sin((i / 8) * TAU) * r * 0.7,
        r * (0.25 + rnd(i + x) * 0.25),
      );
    oval("#e8402a", x, y, r * 0.72);
  }
  function tomato(x, y, r) {
    oval("#e0301e", x, y, r, r * 0.9);
    oval("#ff8a70", x - r * 0.35, y - r * 0.35, r * 0.24);
    oval("#2f8a3a", x, y - r * 0.8, r * 0.5, r * 0.2);
  }
  function tomatoes(count) {
    for (let i = 0; i < count; i++) {
      const k = wrap(T * 0.75 + rnd(i), 1);
      const way = i % 2 ? 1 : -1;
      tomato(
        way * mix(-430, 430, k),
        560 -
          Math.sin(k * Math.PI) * (150 + rnd(i + 5) * 210) +
          rnd(i + 2) * 80,
        17,
      );
    }
  }
  function stall(x, y) {
    box("#8a5a30", x - 120, y - 96, 240, 96);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 8 - row; i++)
        tomato(x - 98 + i * 28 + row * 14, y - 108 - row * 24, 16);
    for (const a of [-118, 112]) box("#6b4423", x + a, y - 270, 8, 270);
    for (let i = 0; i < 6; i++)
      shape(
        i % 2 ? "#ffffff" : "#e4312b",
        new Path2D(`M${x - 132 + i * 44} ${y - 290}h44v40q-22 22 -44 0Z`),
      );
  }

  STORIES.oktoberfest = {
    title: "A royal wedding party",
    scenes: [
      [
        7,
        "Munich, October 1810. Crown Prince Ludwig married Princess Therese, and the whole city was invited.",
        (t) => {
          sky("#5f9fe0", "#e0f0ff");
          castle(0, 700);
          ground("#7aa85a");
          bunting(30, ["#2f8be0", "#ffffff"]);
          person(-75, 758, {
            s: 1.15,
            style: "suit",
            top: "#1f3f8f",
            bottom: "#f3f3f8",
            skin: "#f0c8a4",
            hair: "#5a3a24",
            crown: "small",
            scarf: "#ffd23f",
            arms: [REST[0], [30, 10]],
          });
          person(75, 758, {
            s: 1.1,
            style: "lehenga",
            top: "#ffffff",
            bottom: "#ffffff",
            trim: "#cfe0f8",
            scarf: "#cfe0f8",
            skin: "#f3d0b0",
            hair: "#b5642a",
            plain: true,
            cut: "long",
            crown: "tiara",
            veil: "#ffffffaa",
            arms: [[30, 10], REST[1]],
          });
          for (let i = 0; i < 4; i++)
            folk(i, [-370, -245, 245, 370][i], 764, {
              west: true,
              s: 0.85,
              arms: CHEER,
            });
          petals(30, ["#ffffff", "#ffb8d2"]);
        },
      ],
      [
        8,
        "The party ended with a great horse race on a meadow outside the city gates. The crowd loved it.",
        (t) => {
          sky("#5f9fe0", "#e0f0ff");
          clouds(150, "#ffffff", 5, 12);
          hills(640, 90, "#6fa85a", 2);
          for (let i = 0; i < 9; i++)
            folk(i, mix(L, R, (i + 0.5) / 9), 640, {
              west: true,
              s: 0.5,
              arms: CHEER,
            });
          ground("#8ab86a", 640);
          for (let i = 0; i < 3; i++) {
            const x = -230 + i * 200 + sway(1.3, i * 2) * 50;
            beast(x, 740 + i * 20, "horse", {
              s: 1.05,
              color: ["#8a5230", "#e8e0d8", "#4a3630"][i],
              step: T * 13 + i * 2,
              rein: "#c4202f",
              rider: () =>
                folk(i * 2 + 1, -4, -78, {
                  west: true,
                  s: 0.62,
                  legs: "sit",
                  crown: "hat",
                  hat: CLOTH[i],
                  arms: [
                    [50, 40],
                    [50, 40],
                  ],
                }),
            });
          }
          for (let i = 0; i < 26; i++)
            oval(
              "#c9b08a88",
              mix(L, R, wrap(rnd(i) - T * 0.5, 1)),
              770 + rnd(i + 5) * 20,
              16 * rnd(i + 9) + 5,
              8,
            );
        },
      ],
      [
        9,
        "They decided to do it again the next year, and the next. That is how Oktoberfest began. Prost!",
        (t) => {
          sky("#ffb86a", "#ffe8c8");
          for (let i = -4; i <= 4; i++)
            poly(i % 2 ? "#2f8be0" : "#ffffff", [
              [0, TOP - 200],
              [i * 190 - 95, 210],
              [i * 190 + 95, 210],
            ]);
          ground("#a8743a");
          for (let i = 0; i < 6; i++)
            folk(i, -375 + i * 150, 766, {
              west: true,
              s: 0.98,
              mood: "open",
              crown: i % 2 ? "hat" : null,
              hat: "#2f5a3a",
              arms: [REST[0], [118 + sway(3, i) * 14, 30]],
              hold: [null, mug],
              turn: sway(2, i) * 4,
            });
          wish("Happy Oktoberfest!", t, 120, "#ffffff");
        },
      ],
    ],
  };
  const mug = () => {
    box("#ffb52e", -20, -48, 40, 48);
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#e8eef5";
    ctx.strokeRect(-20, -48, 40, 48);
    line("#e8eef5", 7, "M20 -38Q42 -34 36 -16Q32 -8 20 -10");
    for (const [x, y] of [
      [-14, -52],
      [0, -58],
      [14, -52],
    ])
      oval("#ffffff", x, y, 13, 11);
  };
  function castle(x, y) {
    for (const [a, w, h] of [
      [-250, 80, 260],
      [250, 80, 260],
      [-120, 90, 340],
      [120, 90, 340],
    ]) {
      box("#e8e4dc", x + a - w / 2, y - h, w, h);
      poly("#3a5a9c", [
        [x + a - w / 2 - 10, y - h],
        [x + a, y - h - 110],
        [x + a + w / 2 + 10, y - h],
      ]);
      for (let i = 0; i < 2; i++)
        box("#5a6a8a", x + a - 10, y - h + 40 + i * 80, 20, 36);
    }
    box("#f3f0e8", x - 80, y - 280, 160, 280);
    shape(
      "#5a3a24",
      new Path2D(
        `M${x - 40} ${y}V${y - 80}Q${x} ${y - 140} ${x + 40} ${y - 80}V${y}Z`,
      ),
    );
  }

  STORIES.midautumn = {
    title: "Chang’e, the lady of the moon",
    scenes: [
      [
        8,
        "Long ago ten suns burned the earth. The archer Hou Yi shot down nine of them and saved everyone.",
        (t) => {
          sky("#e8602a", "#ffb04a", "#ffe08a");
          const down = Math.floor(clamp((t - 1.2) / 0.55, 0, 9));
          for (let i = 0; i < 10; i++) {
            const fallen = i < down;
            const age = t - 1.2 - (i + 1) * 0.55;
            const x = -370 + i * 82;
            const y = 150 + Math.sin(i * 1.4) * 60;
            at(
              x,
              y + (fallen ? Math.max(0, age) ** 2 * 300 : 0),
              () => sun(0, 0, 26, !fallen),
              { alpha: fallen ? 1 - clamp(age / 1.2) : 1 },
            );
          }
          hills(690, 90, "#a8642a", 3);
          ground("#c98a3a");
          houyi(-60, 754, {
            s: 1.25,
            turn: -20,
            arms: aim(0.6 + 0.4 * Math.abs(sway(5.7))),
            over: (hands) => bow(hands),
          });
          for (let i = 0; i < 3; i++)
            if (t > 1 && t < 7)
              dart(
                mix(40, 420, wrap(t * 1.8 + i / 3, 1)),
                mix(480, 60, wrap(t * 1.8 + i / 3, 1)),
                -0.85,
                0.7,
              );
        },
      ],
      [
        8,
        "He was given an elixir of immortality. When a thief tried to steal it, his wife Chang’e drank it to keep it safe.",
        (t) => {
          hall("#2a2050", "#7a4a7a", true);
          change(-60, 756, {
            s: 1.25,
            arms: [REST[0], [60, -130]],
            hold: [null, vial],
          });
          person(mix(420, 250, span(t, 0.5, 3)), 758, {
            s: 1.08,
            style: "suit",
            top: "#3a3a4a",
            bottom: "#2a2a3a",
            skin: "#e8b88c",
            mood: "angry",
            arms: [[84, 6], REST[1]],
            hold: [sword(-60)],
            look: -1,
          });
          glow(-60, 560, 260 * span(t, 4, 6), "#fff3c4", 0.9);
        },
      ],
      [
        8,
        "She grew light as air and floated up to the moon, where the Jade Rabbit keeps her company.",
        (t) => {
          sky("#0f1440", "#2f3a8f", "#7a6ab8");
          stars(1);
          moon(170, 210, 130);
          rabbit(215, 285, 0.8);
          hills(700, 80, "#1f2a4a", 2);
          ground("#1a2440");
          houyi(-230, 760, {
            s: 0.95,
            arms: [REST[0], [140, 14]],
            mood: "sad",
            look: 1,
          });
          const k = span(t, 0.5, 7);
          change(mix(-90, 120, k), mix(680, 320, k), {
            s: mix(1, 0.72, k),
            turn: 18 + sway(1.4) * 5,
            arms: [
              [100, 20],
              [130, 20],
            ],
            ribbon: true,
          });
          clouds(480, "#ffffff33", 5, 14, 1.5);
        },
      ],
      [
        8,
        "Hou Yi set out her favourite cakes under the full moon. Families still share mooncakes and lanterns tonight.",
        (t) => {
          sky("#0f1440", "#3a2f7a", "#a85a7a");
          stars(1);
          moon(0, 230, 120);
          ground("#2a2a4a");
          for (let i = 0; i < 6; i++)
            lantern(
              [-400, -270, -150, 150, 270, 400][i],
              210 + (i % 2) * 70 + sway(1, i) * 8,
              0.85,
            );
          box("#8a4a2a", -140, 690, 280, 20);
          for (const x of [-120, 100]) box("#6a3a1e", x, 706, 20, 70);
          for (let i = 0; i < 5; i++) mooncake(-90 + i * 45, 680);
          for (const [i, x] of [-310, -205, 205, 310].entries())
            person(x, 766, {
              s: i === 1 ? 0.72 : 0.95,
              child: i === 1,
              style: i % 2 ? "robe" : "lehenga",
              top: CLOTH[i],
              bottom: CLOTH[i + 3],
              skin: "#f0c8a0",
              cut: i % 2 ? "short" : "bun",
              arms: [REST[0], [50, 60]],
            });
          wish("Happy Mid-Autumn!", t, 60);
        },
      ],
    ],
  };
  const vial = () => {
    shape("#7ad8c0", "M-7 -30H7V-18Q20 -6 12 10H-12Q-20 -6 -7 -18Z");
    glow(0, -6, 50, "#aaffe8", 0.9);
  };
  const houyi = (x, y, o) =>
    person(x, y, {
      skin: "#e8b88c",
      style: "suit",
      top: "#c4502e",
      bottom: "#5a3a2a",
      crown: null,
      cut: "bun",
      trim: GOLD,
      ...o,
    });
  const change = (x, y, o) => {
    if (o.ribbon)
      for (const side of [-1, 1])
        at(x, y - 190 * o.s, () =>
          line(
            side < 0 ? "#ffb8d2" : "#a8d8ff",
            11,
            new Path2D(
              `M${side * 60} -20Q${side * 170} ${sway(2) * 40} ${side * 130} 90T${side * 220} ${210 + sway(1.6) * 30}`,
            ),
          ),
        );
    person(x, y, {
      skin: "#f6d8bc",
      style: "robe",
      top: "#fbeff6",
      bottom: "#f2a0c0",
      trim: "#ffd23f",
      crown: "tiara",
      cut: "long",
      jewels: true,
      halo: "#fff3d0",
      ...o,
    });
  };
  function rabbit(x, y, s) {
    at(
      x,
      y,
      () => {
        oval("#ffffff", 0, -30, 27, 32);
        oval("#ffffff", 0, -74, 22, 20);
        for (const side of [-1, 1]) {
          oval("#ffffff", side * 10, -112, 7, 26, side * 0.15);
          oval("#ffc0d0", side * 10, -110, 3, 18, side * 0.15);
          oval("#d8405a", side * 8, -76, 3.4);
        }
        oval("#ff9ab0", 0, -68, 3.5);
      },
      { s },
    );
  }
  function mooncake(x, y) {
    oval("#a8641c", x, y, 21, 12);
    oval("#d9913a", x, y - 8, 21, 11);
    oval("#a8641c", x, y - 8, 12, 6);
  }

  STORIES.halloween = {
    title: "Why pumpkins glow on Halloween",
    scenes: [
      [
        7,
        "Two thousand years ago, the Celts believed that on the last night of October, spirits could walk the earth.",
        (t) => {
          spooky();
          for (let i = 0; i < 6; i++)
            ghost(
              mix(L, R, wrap(i / 6 + T * 0.03, 1)),
              250 + rnd(i) * 260 + sway(1.4, i) * 30,
              0.8,
            );
          hut(-300, 716, 1, "#6a5a5a", "#3a2a2a", true);
          hut(300, 716, 1, "#6a5a5a", "#3a2a2a", true);
        },
      ],
      [
        7,
        "They lit big fires and wore scary costumes, so the ghosts would think they were spirits too.",
        (t) => {
          spooky();
          bonfire(0, 740, 1.6, 4);
          for (let i = 0; i < 4; i++)
            folk(i, [-350, -215, 215, 350][i], 764, {
              west: true,
              dance: true,
              s: 0.98,
              moustache: null,
              ...[
                { crown: "horns" },
                { head: "skull", accent: "#ff8a1f" },
                { crown: "witch", hat: "#3a1f5a" },
                { crown: "buffalo" },
              ][i],
            });
          for (const side of [-1, 1])
            ghost(side * 290 + sway(1) * 30, 230, 0.8);
        },
      ],
      [
        7,
        "An Irish tale tells of tricky Jack, who had to roam the night forever with a lantern carved from a turnip.",
        (t) => {
          spooky();
          moon(-250, 160, 62);
          const x = mix(-330, 260, t / 7);
          for (const [a, s] of [
            [-420, 1.6],
            [380, 1.8],
          ])
            bare(a, 730, s);
          person(x, 760, {
            s: 1.2,
            style: "suit",
            top: "#4a3a2a",
            bottom: "#2a2420",
            skin: "#c8d0c0",
            hair: "#8a8a80",
            beard: "#8a8a80",
            crown: "hat",
            hat: "#2a2430",
            legs: "walk",
            step: T * 4,
            arms: [REST[0], [80, 10]],
            hold: [null, turnip],
          });
        },
      ],
      [
        9,
        "In America people carved pumpkins instead, and children in costume went door to door: trick or treat!",
        (t) => {
          spooky();
          moon(0, 170, 74);
          bats();
          hut(0, 716, 1.5, "#8a5a7a", "#3a2a4a", true);
          for (let i = 0; i < 4; i++)
            person([-330, -190, 190, 330][i], 766, {
              s: 0.85,
              child: true,
              style: i === 2 ? "lehenga" : "suit",
              top: CLOTH[i + 1],
              bottom: "#2a1f3a",
              mood: "open",
              arms: [REST[0], [60, 40]],
              hold: [null, pumpkinPail],
              ...[
                { head: "pumpkin" },
                { crown: "witch", hat: "#3a1f5a" },
                { crown: "witch", hat: "#5a2a7a" },
                { head: "skull" },
              ][i],
            });
          for (const x of [-430, -95, 95, 430])
            at(x, 960, () => HEADS.pumpkin(), { s: 0.8 });
          wish("Happy Halloween!", t, 70, "#ff9d1c");
        },
      ],
    ],
  };
  const turnip = () => {
    rope("#8a8a80", 3, [
      [0, 0],
      [0, 24],
    ]);
    glow(0, 50, 120, "#ffcf5a", 0.8);
    shape(
      "#e8dcc8",
      "M-26 40Q-28 22 0 22Q28 22 26 40Q22 66 0 82Q-22 66 -26 40Z",
    );
    for (const a of [-10, 10])
      poly("#ff9d1c", [
        [a - 6, 44],
        [a, 34],
        [a + 6, 44],
      ]);
    line("#ff9d1c", 4, "M-10 54Q0 62 10 54");
  };
  const pumpkinPail = () => at(0, 146, () => HEADS.pumpkin(), { s: 0.5 });
  function ghost(x, y, s) {
    at(
      x,
      y,
      () => {
        shape(
          "#eef2ff",
          "M-44 60V-20A44 48 0 0 1 44 -20V60L28 44L14 62L0 44L-14 62L-28 44Z",
        );
        for (const side of [-1, 1]) oval("#2a2440", side * 15, -20, 7, 10);
        oval("#2a2440", 0, 8, 8, 11);
      },
      { s, alpha: 0.75 },
    );
  }
  function bats() {
    for (let i = 0; i < 9; i++) {
      const flap = Math.abs(sway(11, i)) * 16;
      at(
        mix(L, R, wrap(rnd(i) + T * 0.06, 1)),
        110 + rnd(i + 5) * 230 + sway(2, i) * 20,
        () =>
          shape(
            "#1a1024",
            new Path2D(
              `M0 6Q-14 ${-6 - flap} -44 ${-flap}Q-32 6 -26 10Q-14 2 0 14Q14 2 26 10Q32 6 44 ${-flap}Q14 ${-6 - flap} 0 6Z`,
            ),
          ),
        { s: 0.8 + rnd(i) * 0.5 },
      );
    }
  }
  function bare(x, y, s) {
    at(
      x,
      y,
      () =>
        line(
          "#1f1420",
          15,
          "M0 0Q8 -80 -4 -170M0 -90Q40 -120 60 -170M-2 -120Q-40 -140 -54 -190M-4 -170L-20 -220M-4 -170L20 -214",
        ),
      { s },
    );
  }
  function spooky() {
    sky("#140c2e", "#3a1f5a", "#a84a2a");
    stars(0.6);
    hills(690, 90, "#1f1430", 4);
    ground("#2a1c34");
  }

  STORIES.muertos = {
    title: "The night the family comes home",
    scenes: [
      [
        7,
        "In Mexico, people believe that once a year their loved ones who have died can come back to visit.",
        (t) => {
          cemetery();
          for (let i = 0; i < 4; i++) {
            const k = span(t, 1 + i * 0.8, 3 + i * 0.8);
            person(-300 + i * 200, 760 + (1 - k) * 60, {
              s: 0.95,
              alpha: k * 0.85,
              head: "skull",
              skin: "#f6f1e6",
              halo: "#ffd86a",
              style: i % 2 ? "suit" : "lehenga",
              top: CLOTH[i],
              bottom: i % 2 ? "#2a1f3a" : CLOTH[i + 2],
              accent: PARTY[i],
              crown: i % 2 ? "hat" : "wreath",
              hat: "#2a1f3a",
              arms: REST,
              lift: 8 + sway(1.6, i) * 6,
            });
          }
        },
      ],
      [
        8,
        "Families build an altar with photos, candles and favourite foods, and lay a path of marigolds to guide them.",
        (t) => {
          sky("#3a1440", "#a83a5a", "#ff9a4a");
          papel();
          ground("#8a3a4a");
          altar(110, 740);
          const lit = span(t, 0.5, 5);
          for (let i = 0; i < 46 * lit; i++)
            oval(
              i % 2 ? "#ff8a00" : "#ffc21c",
              mix(-430, 30, i / 46) + (rnd(i) - 0.5) * 20,
              780 - Math.sin((i / 46) * Math.PI) * 26 + rnd(i + 4) * 26,
              13,
            );
          folk(0, -260, 750, {
            s: 1,
            arms: [REST[0], [60, 40]],
            hold: [null, bouquet],
          });
          folk(3, 350, 756, {
            s: 0.98,
            arms: NAMASTE,
            crown: "hat",
            hat: "#d8b46a",
            moustache: "#1d1420",
          });
        },
      ],
      [
        9,
        "It is not a sad day. With music, sugar skulls and stories, the whole family is together again.",
        (t) => {
          sky("#1f1040", "#8f2a6a", "#ff8a4a");
          stars(0.8);
          papel();
          ground("#6a2a4a");
          for (let i = 0; i < 6; i++) {
            const living = i % 2 === 0;
            folk(i, -375 + i * 150, 764, {
              s: 0.98,
              dance: true,
              pace: 5,
              ...(living
                ? {}
                : {
                    head: "skull",
                    skin: "#f6f1e6",
                    accent: PARTY[i],
                    halo: "#ffd86a",
                    crown: "hat",
                    hat: "#2a1f3a",
                  }),
            });
          }
          for (let i = 0; i < 12; i++) diya(mix(-430, 430, i / 11), 796, 0.8);
          petals(40, ["#ff8a00", "#ffc21c"]);
          wish("Feliz Día de los Muertos!", t, 170);
        },
      ],
    ],
  };
  function papel() {
    const colors = ["#ff2e88", "#ffb300", "#8f43ff", "#16b4f2", "#1fc96b"];
    for (let i = 0, x = L; x < R; i++, x += 96) {
      const y = 20 + Math.abs(Math.sin((x * Math.PI) / 480)) * 36;
      at(
        x + 48,
        y,
        () => {
          shape(
            colors[i % 5],
            "M-42 0H42V70L28 82L14 70L0 82L-14 70L-28 82L-42 70Z",
          );
          oval("#ffffff55", 0, 34, 17, 19);
          for (const side of [-1, 1]) {
            oval(colors[i % 5], side * 7, 32, 4.5);
            oval("#ffffff55", side * 31, 20, 5);
          }
        },
        { turn: sway(1.6, i) * 4 },
      );
    }
  }
  function altar(x, y) {
    for (let i = 0; i < 3; i++) {
      box(
        ["#8f43c4", "#e0356f", "#ff8a1f"][i],
        x - 190 + i * 44,
        y - 80 - i * 84,
        380 - i * 88,
        84,
      );
      for (let k = 0; k < 5 - i; k++)
        diya(
          x - 150 + i * 44 + (k * (300 - i * 60)) / (4 - i || 1),
          y - 86 - i * 84,
          0.85,
        );
    }
    for (const a of [-60, 34]) {
      box("#c98a1b", x + a - 32, y - 356, 64, 80);
      box("#f3e6cf", x + a - 25, y - 349, 50, 66);
      oval("#8a5a3a", x + a, y - 322, 13, 15);
      oval("#4a3a34", x + a, y - 290, 20, 9);
    }
    toran(x - 190, y - 250, x + 190, y - 250, -170);
  }
  function cemetery() {
    sky("#120c30", "#3a1f6a", "#a83a6a");
    stars(1);
    moon(260, 150, 60);
    hills(690, 80, "#241a40", 2);
    ground("#33244a");
    for (const x of [-400, -200, 0, 200, 400]) {
      shape(
        "#8a86a0",
        new Path2D(`M${x - 34} 724V650Q${x} 604 ${x + 34} 650V724Z`),
      );
      line("#5a5670", 6, new Path2D(`M${x} 636V690M${x - 16} 654H${x + 16}`));
      diya(x - 52, 740, 0.8);
      for (let i = 0; i < 4; i++)
        oval(i % 2 ? "#ff8a00" : "#ffc21c", x - 26 + i * 17, 728, 11);
    }
  }

  STORIES.hanukkah = {
    title: "The oil that lasted eight days",
    scenes: [
      [
        7,
        "Long ago in Jerusalem, a cruel king took over the Holy Temple and forbade the Jewish people to pray.",
        (t) => {
          sky("#2a2a4a", "#8a5a5a", "#d8a07a");
          clouds(140, "#3a344a", 6, 20, 1.6);
          jtemple(0, 700, false);
          ground("#a8895a");
          for (const x of [-200, 0, 200])
            person(x, 764, {
              s: 0.95,
              style: "suit",
              top: "#7a1f2a",
              bottom: "#5a3a2a",
              skin: "#dba274",
              crown: "cap",
              hat: "#c98a1b",
              mood: "angry",
              closed: true,
              hold: [null, staff("#6b4423", 190, 110)],
              arms: [REST[0], [30, 10]],
            });
        },
      ],
      [
        7,
        "Judah Maccabee and a small band of fighters won it back against a mighty army.",
        (t) => {
          sky("#3a5a9c", "#ffc87a", "#ffe8b8");
          jtemple(0, 700, true);
          ground("#b8955f");
          for (let i = 0; i < 5; i++)
            person(-330 + i * 165, 764, {
              s: i === 2 ? 1.18 : 0.92,
              style: "robe",
              top: ["#1f5fbf", "#8a6a3a", "#1b5fc4", "#5a7a4a", "#8a4a3a"][i],
              bottom: ["#1f5fbf", "#8a6a3a", "#1b5fc4", "#5a7a4a", "#8a4a3a"][
                i
              ],
              beard: i % 2 ? null : "#2a1a14",
              skin: SKIN[i],
              arms: CHEER,
              mood: "open",
              hold: i === 2 ? [null, sword(0)] : [],
              crown: "hood",
              hat: "#f3ead6",
            });
        },
      ],
      [
        8,
        "They found only enough pure oil to light the menorah for one day. Yet it burned for eight!",
        (t) => {
          sky("#1a1f4a", "#4a3f7a", "#8a6a8f");
          for (const x of [-420, -300, 300, 420])
            box("#c9b08a", x - 26, TOP, 52, 730 - TOP);
          ground("#7a6a5a");
          menorah(0, 740, 1.5, 1 + t * 1.25);
          person(-300, 764, {
            s: 1,
            style: "robe",
            top: "#f3ead6",
            bottom: "#f3ead6",
            beard: "#f3efe6",
            hair: "#d8d2c6",
            crown: "cap",
            hat: "#1b5fc4",
            arms: NAMASTE,
            look: 1,
          });
          person(300, 764, {
            s: 1,
            style: "robe",
            top: "#1b5fc4",
            bottom: "#1b5fc4",
            beard: "#2a1a14",
            crown: "hood",
            hat: "#f3ead6",
            arms: CHEER,
            mood: "open",
            look: -1,
          });
          words(
            "Day " + Math.min(8, 1 + Math.floor(t * 1.15)),
            0,
            90,
            58,
            "#ffe27a",
          );
        },
      ],
      [
        9,
        "So one more candle is lit each night for eight nights, with songs, spinning dreidels and warm doughnuts.",
        (t) => {
          sky("#22306a", "#5a5a9c");
          box("#8a6a5a", L, 690, R - L, BOT);
          box("#0f1a4a", -340, 120, 200, 230);
          at(-240, 235, () => {
            stars(0);
            snow(0);
            crescent(0, 0, 26);
          });
          box("#7a4a2a", -190, 650, 380, 26);
          menorah(0, 650, 0.95, 9);
          for (const [i, x] of [-310, -235, 240, 320].entries())
            folk(i, x, 768, {
              west: true,
              s: i % 3 ? 0.72 : 1,
              child: Boolean(i % 3),
              arms: i % 3 ? CHEER : [REST[0], [40, 60]],
              mood: "open",
            });
          dreidel(-120, 780);
          for (let i = 0; i < 3; i++) {
            oval("#c9813a", 100 + i * 44, 780, 23, 16);
            oval("#d8283a", 100 + i * 44, 773, 8, 5);
          }
          wish("Happy Hanukkah!", t, 70);
        },
      ],
    ],
  };
  function jtemple(x, y, lit) {
    at(x, y, () => {
      box("#e0c890", -260, -240, 520, 240);
      box("#f0dca8", -120, -330, 240, 330);
      box(GOLD, -130, -342, 260, 18);
      for (const a of [-90, -50, 50, 90]) box("#d0b070", a - 11, -300, 22, 300);
      shape(lit ? "#ffd76a" : "#4a3424", "M-32 0V-130Q0 -170 32 -130V0Z");
      if (lit) glow(0, -70, 220, "#ffcf5a", 0.7);
      for (let i = -6; i <= 6; i++) box("#e0c890", i * 40 - 12, -258, 24, 20);
    });
  }
  function menorah(x, y, s, lit) {
    at(
      x,
      y,
      () => {
        box(GOLD, -50, -14, 100, 14);
        rope(GOLD, 13, [
          [0, -10],
          [0, -210],
        ]);
        for (let i = 1; i <= 4; i++)
          line(
            GOLD,
            9,
            new Path2D(
              `M${-i * 42} -190Q${-i * 42} ${-110 + i * 14} 0 ${-90 + i * 14}Q${i * 42} ${-110 + i * 14} ${i * 42} -190`,
            ),
          );
        for (let i = -4; i <= 4; i++) {
          box("#ffffff", i * 42 - 5, i ? -224 : -244, 10, 34);
          // The middle helper candle first, then from right to left.
          const order = i === 0 ? 0 : i > 0 ? 5 - i : 4 - i;
          if (order < lit) flame(i * 42, i ? -224 : -244, 0.24, i + 9);
        }
      },
      { s },
    );
  }
  function dreidel(x, y) {
    const w = 20 * Math.abs(Math.cos(T * 5)) + 7;
    at(
      x,
      y,
      () => {
        box("#8a5a30", -3, -78, 6, 22);
        box("#1f66d0", -w, -58, w * 2, 38);
        poly("#174fa8", [
          [-w, -20],
          [w, -20],
          [0, 6],
        ]);
      },
      { turn: sway(4) * 7 },
    );
  }

  STORIES.christmas = {
    title: "The first Christmas",
    scenes: [
      [
        8,
        "Mary and Joseph travelled a long way to Bethlehem. Every inn was full.",
        (t) => {
          sky("#0f1a4a", "#3a3a8f", "#c4788a");
          stars(1);
          hills(690, 90, "#5a4a5a", 3);
          for (const [x, s] of [
            [230, 0.8],
            [350, 1],
            [130, 0.6],
          ])
            at(
              x,
              706,
              () => {
                box("#c9a87a", -60, -110, 120, 110);
                box("#b8946a", -66, -122, 132, 16);
                box("#ffd76a", -16, -60, 32, 60);
              },
              { s },
            );
          ground("#a8895a");
          const x = mix(-260, 20, t / 8);
          beast(x, 768, "donkey", {
            s: 1.05,
            step: T * 4,
            rider: () => mary(-10, -84, { s: 0.78, legs: "sit" }),
          });
          joseph(x + 215, 768, {
            s: 1.05,
            legs: "stand",
            step: T * 4,
            hold: [null, staff("#8a5a30", 180, 120)],
          });
        },
      ],
      [
        9,
        "So baby Jesus was born in a humble stable, and was laid in a manger filled with hay.",
        (t) => {
          stable();
          glow(0, 640, 330 * span(t, 0.5, 3), "#ffe9a8", 0.9);
          beast(-300, 764, "cow", { s: 0.85, spots: "#a4663d" });
          beast(310, 764, "donkey", { s: 0.85, flip: -1 });
          mary(-125, 766, { s: 1.05, legs: "kneel", arms: NAMASTE, look: 1 });
          joseph(130, 766, {
            s: 1.12,
            arms: [[40, -60], REST[1]],
            hold: [null, staff("#8a5a30", 180, 120)],
            look: -1,
          });
          manger(0, 770, 1.05);
          sparkles(0, 650, 150, 16);
        },
      ],
      [
        8,
        "An angel told the shepherds in the fields the good news: peace on earth!",
        (t) => {
          sky("#0a1440", "#2a3a8f", "#5a6ab8");
          stars(1);
          hills(690, 100, "#2f4a4a", 1);
          ground("#3a5a4a");
          const k = span(t, 0.5, 2.5);
          glow(60, 330, 460 * k, "#fff0c0", 0.85);
          angel(60, 510 + sway(1.4) * 10, 1.15, k);
          for (const [i, x] of [-320, -200].entries())
            person(x, 766, {
              s: 0.98,
              style: "robe",
              top: ["#8a6a4a", "#5a7a6a"][i],
              bottom: ["#8a6a4a", "#5a7a6a"][i],
              beard: i ? null : "#5a4a3a",
              skin: SKIN[i],
              crown: "hood",
              hat: "#e8dcc0",
              arms: [REST[0], [130 * k, 20]],
              mood: "open",
              look: 1,
              hold: [staff("#8a5a30", 180, 120)],
            });
          for (const [x, f] of [
            [180, 1],
            [310, -1],
            [-60, 1],
            [400, -1],
          ])
            beast(x, 776, "sheep", { s: 0.55, flip: f });
        },
      ],
      [
        9,
        "Three wise men followed a bright star with their gifts. That is why we give presents and shine lights at Christmas.",
        (t) => {
          sky("#0a1440", "#2a2a7a", "#8a5a9c");
          stars(1);
          star(150, 150);
          hills(690, 80, "#4a3a5a", 4);
          ground("#8a7a6a");
          at(
            230,
            762,
            () => {
              poly("#6b4423", [
                [-190, -270],
                [0, -380],
                [190, -270],
                [172, -262],
                [0, -356],
                [-172, -262],
              ]);
              for (const a of [-160, 148]) box("#7a5230", a, -270, 14, 270);
            },
            {},
          );
          glow(230, 660, 200, "#ffe9a8", 0.7);
          manger(230, 772, 0.8);
          mary(140, 768, { s: 0.8, legs: "kneel", arms: NAMASTE, look: 1 });
          joseph(325, 768, { s: 0.88, look: -1 });
          [
            ["#8f43c4", "#f3efe6"],
            ["#c4202f", "#5a3a24"],
            ["#1c8f5b", "#1d1420"],
          ].forEach(([color, beard], i) =>
            person(-390 + i * 130 + span(t, 0, 5) * 40, 768, {
              s: 0.98,
              style: "robe",
              top: color,
              bottom: color,
              beard,
              skin: SKIN[[4, 0, 3][i]],
              crown: "small",
              jewels: true,
              step: t < 5 ? T * 5 + i : 0,
              arms: [
                [36, -60],
                [36, -60],
              ],
              over: () =>
                gift(0, -140, 0.4, ["#ffd23f", "#e8703a", "#4da3ff"][i]),
            }),
          );
          wish("Merry Christmas!", t, 70);
        },
      ],
    ],
  };
  const mary = (x, y, o) =>
    person(x, y, {
      style: "robe",
      top: "#f3f0fa",
      bottom: "#2f6fc4",
      trim: "#ffffff",
      skin: "#e3b088",
      hair: "#4a2f20",
      crown: "hood",
      hat: "#2f6fc4",
      veil: "#2f6fc4",
      mood: "calm",
      ...o,
    });
  const joseph = (x, y, o) =>
    person(x, y, {
      style: "robe",
      top: "#a8693a",
      bottom: "#8a5230",
      trim: "#e8c890",
      skin: "#dba274",
      hair: "#4a2f20",
      beard: "#4a2f20",
      cut: "long",
      ...o,
    });
  function manger(x, y, s) {
    at(
      x,
      y,
      () => {
        rope("#6b4423", 13, [
          [-70, 0],
          [50, -70],
        ]);
        rope("#6b4423", 13, [
          [70, 0],
          [-50, -70],
        ]);
        for (let i = 0; i < 15; i++)
          rope(i % 2 ? "#ffd86a" : "#e8b84a", 5, [
            [-80 + i * 11, -66],
            [-90 + i * 12.5, -100 - rnd(i) * 14],
          ]);
        baby(0, -100, 1, "#e8b890", "#ffffff");
        shape("#8a5a30", "M-92 -86H92L70 -46H-70Z");
      },
      { s },
    );
  }
  function stable() {
    sky("#0a1440", "#2a2a6a", "#5a4a8a");
    stars(1);
    star(0, 90);
    ground("#a8854a");
    box("#4a3020", -330, 330, 660, 400);
    for (let i = 0; i < 9; i++)
      box(i % 2 ? "#5a3a26" : "#533522", -330 + i * 74, 330, 70, 400);
    poly("#8a5a30", [
      [-420, 350],
      [0, 170],
      [420, 350],
      [390, 368],
      [0, 206],
      [-390, 368],
    ]);
    for (const x of [-350, 326]) box("#7a4a28", x, 340, 26, 400);
    for (let i = 0; i < 40; i++)
      rope(i % 2 ? "#ffd86a" : "#d8a83a", 5, [
        [mix(-330, 330, rnd(i)), 752],
        [mix(-330, 330, rnd(i)) + 22, 734],
      ]);
  }
  function star(x, y) {
    glow(x, y, 190, "#fff6d0", 0.8 + sway(2) * 0.15);
    at(x, y, () =>
      poly("#fffbe6", [
        [0, -66],
        [9, -13],
        [40, -24],
        [15, 4],
        [18, 40],
        [0, 150],
        [-18, 40],
        [-15, 4],
        [-40, -24],
        [-9, -13],
      ]),
    );
  }
  function angel(x, y, s, alpha) {
    person(x, y, {
      s,
      alpha,
      style: "robe",
      top: "#ffffff",
      bottom: "#ffffff",
      trim: "#ffe27a",
      skin: "#f0c8a4",
      hair: "#d9a441",
      cut: "long",
      halo: "#fff3b0",
      arms: [
        [118, 20],
        [118, 20],
      ],
      mood: "open",
      behind: () => {
        for (const flip of [-1, 1])
          at(
            0,
            -190,
            () => {
              for (let i = 0; i < 5; i++)
                shape(
                  i % 2 ? "#ffffff" : "#eaf0ff",
                  new Path2D(
                    `M14 0Q${110 - i * 10} ${-110 + i * 34} ${165 - i * 20} ${-60 + i * 44}Q${90 - i * 8} ${10 + i * 26} 14 30Z`,
                  ),
                );
            },
            { flip, turn: flip * sway(3) * 5 },
          );
      },
      over: () => {
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#ffe27a";
        ctx.beginPath();
        ctx.ellipse(0, -318, 30, 8, 0, 0, TAU);
        ctx.stroke();
      },
    });
  }

  // ---------- The player ----------
  const CSS = `
    #story {
      position: fixed; inset: 0; z-index: 300; overflow: hidden;
      background: #0b0b14; color: #fff; outline: 0;
      font-family: inherit; animation: story-in 0.35s;
      -webkit-user-select: none; user-select: none; touch-action: none;
    }
    #story.overlay { background: transparent; }
    #story canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    #story .story-top {
      position: absolute; top: 0; left: 0; right: 0;
      display: flex; align-items: center; gap: 10px;
      padding: 12px 16px; padding-top: max(12px, env(safe-area-inset-top));
      background: linear-gradient(#0009, #0000);
    }
    #story h2 { flex: 1; margin: 0; font-size: 17px; line-height: 1.3; color: #fff; text-shadow: 0 1px 4px #000a; }
    #story button {
      display: grid; place-items: center; flex: none; min-width: 44px; height: 44px; padding: 0 12px;
      border: 1px solid #fff5; border-radius: 99px; background: #14101fcc; color: #fff;
      font: inherit; font-size: 15px; font-weight: 700; cursor: pointer;
    }
    #story button:hover { background: #3a2f55; }
    #story button:focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }
    #story svg { width: 18px; height: 18px; fill: currentColor; }
    #story .story-bottom {
      position: absolute; bottom: 0; left: 0; right: 0;
      padding: 14px 18px; padding-bottom: max(14px, env(safe-area-inset-bottom));
      background: #0d0a17f0; border-top: 1px solid #fff2;
    }
    #story .story-row { display: flex; align-items: center; gap: 14px; max-width: 980px; margin: auto; }
    #story p { flex: 1; margin: 0; min-height: 3em; font-size: clamp(15px, 2.1vw, 19px); line-height: 1.5; color: #fff; }
    #story .story-dots { display: flex; gap: 6px; max-width: 980px; margin: 0 auto 10px; }
    #story .story-dots i { flex: 1; height: 4px; border-radius: 9px; background: #fff3; overflow: hidden; }
    #story .story-dots b { display: block; height: 100%; background: #ffd23f; transform-origin: 0 0; transform: scaleX(0); }
    @keyframes story-in { from { opacity: 0; } }
    @media (max-width: 599px) {
      #story .story-row { flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
      #story p { flex: 1 0 100%; min-height: 6em; }
    }`;
  const ICON = {
    pause:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l11 8-11 8zM17 4h3v16h-3z"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4L13.4 12l6.4 6.4-1.4 1.4L12 13.4l-6.4 6.4-1.4-1.4L10.6 12 4.2 5.6z"/></svg>',
  };

  // Plays a story over the page; returns false if there is none by that name.
  window.playStory = (name, from) => {
    const story = STORIES[name];
    if (!story || document.getElementById("story")) return false;
    if (!document.getElementById("story-css")) {
      const style = document.createElement("style");
      style.id = "story-css";
      style.textContent = CSS;
      document.head.append(style);
    }
    const still =
      matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !document.documentElement.hasAttribute("data-motion");
    const root = document.createElement("div");
    root.id = "story";
    root.tabIndex = -1;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", story.title);
    root.innerHTML = story.overlay
      ? '<canvas aria-hidden="true"></canvas>'
      : `<canvas aria-hidden="true"></canvas>
        <div class="story-top"><h2></h2><button type="button" data-do="close" aria-label="Close the story">${ICON.close}</button></div>
        <div class="story-bottom">
          <div class="story-dots" aria-hidden="true">${story.scenes.map(() => "<i><b></b></i>").join("")}</div>
          <div class="story-row"><p aria-live="polite"></p>
            <button type="button" data-do="pause"></button>
            <button type="button" data-do="next" aria-label="Next part">${ICON.next}</button>
          </div>
        </div>`;
    const find = (selector) => root.querySelector(selector);
    if (!story.overlay) find("h2").textContent = story.title;
    if (story.overlay) root.className = "overlay";
    const canvas = find("canvas");
    ctx = canvas.getContext("2d");
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.append(root);
    root.focus({ preventScroll: true });

    let scene = 0;
    let time = 0; // Seconds into the current scene.
    let paused = false;
    let ended = false;
    let last = performance.now();
    let quality = 1; // Drops on devices too slow for full resolution.
    let pace = 0;
    T = 0;
    const bars = [...root.querySelectorAll(".story-dots b")];

    function close() {
      if (!root.isConnected) return;
      root.remove();
      removeEventListener("keydown", keys, true);
      document.documentElement.style.overflow = scroll;
      if (from && from.isConnected) from.focus({ preventScroll: true });
    }
    function controls() {
      const button = find('[data-do="pause"]');
      if (!button) return;
      button.innerHTML = ended ? "Replay" : paused ? ICON.play : ICON.pause;
      if (ended) button.removeAttribute("aria-label");
      else button.setAttribute("aria-label", paused ? "Play" : "Pause");
      find('[data-do="next"]').hidden = ended;
      find('[data-do="next"]').style.display = ended ? "none" : "";
    }
    function go(index) {
      scene = index;
      time = 0;
      ended = false;
      const text = find("p");
      if (text) text.textContent = story.scenes[scene][1];
      controls();
    }
    function next() {
      if (scene < story.scenes.length - 1) return go(scene + 1);
      if (story.overlay) return close();
      ended = true;
      controls();
    }
    function act(what) {
      if (what === "close") close();
      if (what === "next") next();
      if (what === "pause") {
        if (ended) return go(0);
        paused = !paused;
        controls();
      }
    }
    function keys(event) {
      event.stopPropagation();
      if (event.key === "Escape") return close();
      if (story.overlay) return;
      if (event.key === "ArrowRight" && !ended) next();
      if (event.key === "ArrowLeft") go(Math.max(0, scene - 1));
      if (event.key === " " && event.target === root) {
        event.preventDefault();
        act("pause");
      }
      // Keep the keyboard inside the story while it is open.
      if (event.key === "Tab") {
        const buttons = [...root.querySelectorAll("button")].filter(
          (b) => !b.hidden,
        );
        const at = buttons.indexOf(document.activeElement);
        const to = event.shiftKey ? at - 1 : at + 1;
        event.preventDefault();
        buttons[(to + buttons.length) % buttons.length].focus();
      }
    }
    addEventListener("keydown", keys, true);
    root.addEventListener("click", (event) => {
      event.stopPropagation();
      const button = event.target.closest("button");
      if (button) act(button.dataset.do);
      else if (story.overlay) close();
    });
    // The page behind must not react: no snowballs, no Santa.
    for (const type of [
      "pointerdown",
      "pointerup",
      "mousedown",
      "touchstart",
      "touchend",
    ])
      root.addEventListener(type, (event) => event.stopPropagation());

    function draw() {
      const ratio = Math.min(devicePixelRatio || 1, 2) * quality;
      const w = root.clientWidth;
      const h = root.clientHeight;
      if (
        canvas.width !== Math.round(w * ratio) ||
        canvas.height !== Math.round(h * ratio)
      ) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      const panel = story.overlay ? 0 : find(".story-bottom").offsetHeight;
      const room = h - panel;
      const scale = Math.min(w / 880, room / 830);
      const extra = room / scale - 830;
      L = -w / 2 / scale;
      R = -L;
      TOP = -extra * 0.62;
      BOT = TOP + h / scale;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-L, -TOP);
      const [length, , paint] = story.scenes[scene];
      // Without motion, each scene is one picture from near its end.
      if (still) T = length * 0.8;
      paint(still ? length * 0.8 : time);
      ctx.restore();
      const fade =
        still || story.overlay
          ? 0
          : Math.max(
              1 - time / 0.45,
              scene < story.scenes.length - 1 ? 1 - (length - time) / 0.35 : 0,
            );
      if (fade > 0) {
        ctx.fillStyle = "rgba(11,11,20," + Math.min(1, fade) + ")";
        ctx.fillRect(0, 0, w, h);
      }
      bars.forEach((bar, i) => {
        bar.style.transform =
          "scaleX(" +
          (i < scene || ended ? 1 : i > scene ? 0 : clamp(time / length)) +
          ")";
      });
    }
    go(0);
    requestAnimationFrame(function frame(now) {
      if (!root.isConnected) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (dt < 0.1) pace += (dt - pace) * 0.04;
      if (pace > 1 / 36 && quality > 0.5) {
        quality *= 0.75;
        pace = 0;
      }
      if (!paused) {
        T += dt;
        time += dt;
        if (!ended && time >= story.scenes[scene][0]) next();
      }
      if (root.isConnected) draw();
      requestAnimationFrame(frame);
    });
    return true;
  };
})();
