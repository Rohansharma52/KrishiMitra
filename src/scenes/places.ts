import { blend, clamp, css, glow, layer, lit, makeSky, mix, random, ridge, smooth, TAU, type Rgb, type SceneFactory } from "@/scenes/kit";

/** Mandi: grain pouring onto a heap under the evening lights of the yard. */
export const heap: SceneFactory = (w, h) => {
  const next = random(17);
  const wide = w > 760;
  const cx = w * (wide ? 0.74 : 0.7);
  const peak = h * (wide ? 0.42 : 0.5);
  const slope = (x: number) => peak + Math.abs(x - cx) ** 1.12 * (wide ? 0.3 : 0.42) + 5 * Math.sin(x * 0.03);
  const golds: Rgb[] = [[244, 190, 78], [226, 162, 52], [255, 214, 120], [198, 134, 44], [236, 178, 82]];
  const grain = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, color: string) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, turn, 0, TAU); ctx.fill(); };
  const pile = layer(w, h, (ctx) => {
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) ctx.lineTo(x, slope(x));
    ctx.lineTo(w, h); ctx.closePath();
    const base = ctx.createLinearGradient(0, peak, 0, h);
    base.addColorStop(0, "#c98a30"); base.addColorStop(1, "#5a3312");
    ctx.fillStyle = base; ctx.fill();
    const count = Math.min(9000, Math.round((w * h) / 70));
    for (let i = 0; i < count; i++) {
      const x = next() * w;
      const top = slope(x);
      const depth = next() ** 1.5;
      const y = top + depth * (h - top);
      const shade = clamp(1.12 - depth * 0.75 - Math.max(0, x - cx) / w * 0.5 - next() * 0.25, 0.25, 1);
      grain(ctx, x, y, 3.2 + depth * 3.6, next() * Math.PI, css(blend([58, 30, 10], golds[i % 5], shade)));
    }
  });
  const falling = Array.from({ length: 130 }, () => ({ at: next(), spread: (next() - 0.5) * 2, speed: 0.34 + next() * 0.14, side: next() > 0.5 ? 1 : -1, reach: 0.1 + next() * 0.42, spin: next() * TAU, color: css(golds[Math.floor(next() * 5)]) }));
  const bulbs = Array.from({ length: Math.ceil(w / 92) + 1 }, (_, i) => ({ x: i * 92 - 20, phase: next() * TAU }));
  const blur = Array.from({ length: 13 }, () => ({ x: next() * w, y: h * (0.22 + next() * 0.34), r: 16 + next() * 42, hue: next(), phase: next() * TAU }));
  return ({ ctx, t, px }) => {
    const back = ctx.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, "#0d2430"); back.addColorStop(0.5, "#28423f"); back.addColorStop(1, "#7a4a22");
    ctx.fillStyle = back; ctx.fillRect(0, 0, w, h);
    for (const spot of blur) {
      ctx.fillStyle = css(spot.hue > 0.6 ? [255, 122, 70] : spot.hue > 0.3 ? [255, 198, 96] : [120, 200, 170], 0.1 + 0.05 * Math.sin(t * 0.6 + spot.phase));
      ctx.beginPath(); ctx.arc(spot.x + px * spot.r * 0.4, spot.y, spot.r, 0, TAU); ctx.fill();
    }
    const wire = (x: number) => h * 0.13 + Math.sin(((x % 368) / 368) * Math.PI) * 30 + Math.sin(t * 0.7 + x * 0.004) * 3;
    ctx.strokeStyle = "rgba(10,20,24,.8)"; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let x = -10; x <= w + 10; x += 10) ctx.lineTo(x, wire(Math.max(0, x)));
    ctx.stroke();
    for (const bulb of bulbs) {
      const y = wire(Math.max(0, bulb.x)) + 9;
      glow(ctx, bulb.x, y, 62, [255, 190, 90], 0.55 + 0.06 * Math.sin(t * 2 + bulb.phase));
      ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.arc(bulb.x, y, 4.2, 0, TAU); ctx.fill();
    }
    glow(ctx, cx, peak, w * 0.32, [255, 196, 90], 0.32);
    ctx.drawImage(pile, 0, 0, w, h);
    for (const g of falling) {
      const phase = (t * g.speed + g.at) % 1;
      if (phase < 0.5) {
        const k = phase / 0.5;
        const y = -20 + (peak + 26) * k * (0.35 + 0.65 * k);
        grain(ctx, cx + g.spread * (5 + k * 15) + Math.sin(t + k * 3) * 2, y, 4.2, g.spin + t * 5, g.color);
      } else {
        const k = (phase - 0.5) / 0.5;
        const x = cx + g.side * (Math.abs(g.spread) * 12 + (1 - (1 - k) ** 2) * g.reach * w * 0.55);
        ctx.globalAlpha = 1 - smooth(0.75, 1, k);
        grain(ctx, x, slope(x) - 3 - Math.abs(Math.sin(k * 16)) * 5 * (1 - k), 4.6, g.spin + k * 16 * g.side, g.color);
        ctx.globalAlpha = 1;
      }
    }
  };
};

/** My farm: a cut through the soil. The wet part is the water that is really left. */
export const soil: SceneFactory = (w, h) => {
  const next = random(23);
  const top = h * 0.4;
  const sky = makeSky(w, h, top + 20);
  const surface = (x: number) => top + Math.sin(x * 0.011) * 5 + Math.sin(x * 0.031) * 2;
  const ground = layer(w, h, (ctx) => {
    ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 6) ctx.lineTo(x, surface(x)); ctx.lineTo(w, h); ctx.closePath(); ctx.clip();
    const earth = ctx.createLinearGradient(0, top, 0, h);
    earth.addColorStop(0, "#5b361d"); earth.addColorStop(0.35, "#7a4826"); earth.addColorStop(0.7, "#8f5a31"); earth.addColorStop(1, "#6a3f22");
    ctx.fillStyle = earth; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 300; i++) { const y = top + next() * (h - top); ctx.fillStyle = next() > 0.5 ? "rgba(30,14,6,.28)" : "rgba(226,172,116,.2)"; ctx.beginPath(); ctx.ellipse(next() * w, y, 1 + next() * 3.4, 0.8 + next() * 1.7, next() * 3, 0, TAU); ctx.fill(); }
    for (let i = 0; i < w / 60; i++) { const y = top + (0.35 + next() * 0.62) * (h - top); ctx.fillStyle = css(blend([92, 74, 62], [172, 146, 118], next())); ctx.beginPath(); ctx.ellipse(next() * w, y, 7 + next() * 15, 5 + next() * 8, next(), 0, TAU); ctx.fill(); }
  });
  const count = Math.max(3, Math.round(w / 150));
  const plants = Array.from({ length: count }, (_, i) => {
    const x = ((i + 0.5) / count) * w + (next() - 0.5) * 24;
    const roots: { path: [number, number][]; width: number; delay: number }[] = [];
    const grow = (sx: number, sy: number, angle: number, length: number, width: number, delay: number, level: number) => {
      const path: [number, number][] = [[sx, sy]];
      let a = angle; let rx = sx; let ry = sy;
      for (let s = 0; s < 9; s++) { a += (next() - 0.5) * 0.5; rx += Math.cos(a) * length / 9; ry += Math.sin(a) * length / 9; path.push([rx, ry]); if (level < 2 && s > 1 && next() > 0.45) grow(rx, ry, a + (next() > 0.5 ? 0.8 : -0.8), length * 0.42, width * 0.55, delay + s * 0.12, level + 1); }
      roots.push({ path, width, delay });
    };
    for (let r = 0; r < 4; r++) grow(x, surface(x) + 2, Math.PI / 2 + (r - 1.5) * 0.42, (h - top) * (0.42 + next() * 0.3), 3, r * 0.15, 0);
    return { x, roots, tall: 0.78 + next() * 0.35 };
  });
  const drops = Array.from({ length: Math.round(w / 13) }, () => ({ x: next() * w, at: next(), speed: 0.05 + next() * 0.07, r: 1.6 + next() * 2.2, wave: next() * TAU }));
  return (frame) => {
    const { ctx, t, px, input } = frame;
    const light = sky(frame);
    ridge(ctx, w, h, top + 6, h * 0.07, 2, css(lit([70, 126, 92], light, 0.35)));
    ctx.drawImage(ground, 0, 0, w, h);
    const level = mix(h * 0.99, top + 14, clamp(input.moisture));
    const water = ctx.createLinearGradient(0, level, 0, h);
    water.addColorStop(0, "rgba(38,132,184,.62)"); water.addColorStop(1, "rgba(14,66,122,.78)");
    ctx.fillStyle = water;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, level + Math.sin(x * 0.012 + t * 0.8) * 6 + Math.sin(x * 0.027 - t * 1.1) * 3);
    ctx.lineTo(w, h); ctx.fill();
    ctx.lineCap = "round";
    for (const plant of plants) {
      for (const root of plant.roots) {
        const shown = clamp((t - root.delay) / 1.8) * (root.path.length - 1);
        if (shown <= 0) continue;
        ctx.strokeStyle = "rgba(246,226,190,.82)"; ctx.lineWidth = root.width; ctx.beginPath(); ctx.moveTo(...root.path[0]);
        for (let i = 1; i <= Math.ceil(shown); i++) { const k = Math.min(1, shown - i + 1); const [ax, ay] = root.path[i - 1]; const [bx, by] = root.path[i]; ctx.lineTo(mix(ax, bx, k), mix(ay, by, k)); }
        ctx.stroke();
      }
      const base = surface(plant.x);
      const height = Math.min(h * 0.24, 150) * plant.tall * smooth(0, 2, t);
      const sway = (Math.sin(t * 1.2 + plant.x * 0.01) * 0.06 + 0.04) * (1 + input.wind / 14) + px * 0.05;
      for (let i = -3; i <= 3; i++) {
        const reach = i * 0.24 + sway; const long = height * (1 - Math.abs(i) * 0.1);
        ctx.strokeStyle = css(lit(i % 2 ? [92, 172, 74] : [58, 138, 62], light)); ctx.lineWidth = 5 - Math.abs(i) * 0.6;
        ctx.beginPath(); ctx.moveTo(plant.x + i * 1.5, base + 3); ctx.quadraticCurveTo(plant.x + reach * long * 0.3, base - long * 0.8, plant.x + reach * long * 1.25, base - long * (1 - Math.abs(i) * 0.1)); ctx.stroke();
      }
    }
    ctx.lineCap = "butt";
    ctx.fillStyle = "rgba(156,216,244,.9)"; ctx.beginPath();
    for (const drop of drops) {
      const k = (drop.at + t * drop.speed) % 1; const y = mix(top + 6, level, k); const x = drop.x + Math.sin(k * 9 + drop.wave) * 8; const r = drop.r * Math.sin(k * Math.PI);
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  };
};

/** Schemes: a village at dusk where the lamps come on house by house. */
export const village: SceneFactory = (w, h) => {
  const next = random(41);
  const floor = h * (w > 760 ? 0.7 : 0.46);
  const sky = makeSky(w, h, floor);
  const houses = [0.6, 1].map((scale, depth) => Array.from({ length: Math.ceil(w / (118 * scale)) + 1 }, (_, i) => ({
    x: i * 118 * scale - 30 + next() * 26, w: (62 + next() * 44) * scale, h: (34 + next() * 24) * scale, flat: next() > 0.6, on: 0.6 + next() * 9, panes: next() > 0.5 ? 2 : 1, solar: next() > 0.6, depth,
  })));
  return (frame) => {
    const { ctx, t, px } = frame;
    const light = sky({ ...frame, input: { ...frame.input, hour: 19, clouds: Math.min(frame.input.clouds, 0.4), rain: 0 } });
    ridge(ctx, w, h, floor - 10, h * 0.2, 0.6, css(lit([60, 74, 110], light, 0.22)));
    houses.forEach((row, depth) => {
      const y = floor + depth * h * 0.1; const move = px * (4 + depth * 8);
      ridge(ctx, w, h, y + 4, 14, depth * 3 + 1, depth ? "#0b1c22" : "#142a36");
      for (const house of row) {
        const x = house.x + move; const wall = y - 2; const body = depth ? "#13262b" : "#1d3340";
        ctx.fillStyle = body; ctx.fillRect(x, wall - house.h, house.w, house.h + 6);
        ctx.beginPath();
        if (house.flat) ctx.rect(x - 4, wall - house.h - 5, house.w + 8, 6);
        else { ctx.moveTo(x - 9, wall - house.h); ctx.lineTo(x + house.w / 2, wall - house.h - house.h * 0.62); ctx.lineTo(x + house.w + 9, wall - house.h); }
        ctx.fillStyle = depth ? "#1d2f30" : "#294250"; ctx.fill();
        if (house.solar && house.flat) { ctx.fillStyle = "#3a6ea0"; ctx.beginPath(); ctx.moveTo(x + 10, wall - house.h - 6); ctx.lineTo(x + 20, wall - house.h - 20); ctx.lineTo(x + 44, wall - house.h - 20); ctx.lineTo(x + 34, wall - house.h - 6); ctx.fill(); }
        const on = smooth(house.on * 0.5, house.on * 0.5 + 0.7, t) * (0.9 + 0.1 * Math.sin(t * 2 + house.x));
        for (let p = 0; p < house.panes; p++) {
          const size = 12 * (depth ? 1 : 0.65); const wx = x + house.w * (house.panes === 1 ? 0.5 : 0.3 + p * 0.4); const wy = wall - house.h * 0.52;
          if (on > 0.02) glow(ctx, wx, wy, 46 * (depth ? 1 : 0.6), [255, 182, 72], on * 0.65);
          ctx.fillStyle = css(blend([24, 38, 44], [255, 214, 124], on)); ctx.fillRect(wx - size / 2, wy - size / 2, size, size);
        }
      }
    });
    for (let i = 0; i < 3; i++) for (let s = 0; s < 7; s++) {
      const k = ((s / 7 + t * 0.06) % 1); const x = w * (0.2 + i * 0.31) + Math.sin(k * 5 + i) * 14 * k + k * 26;
      glow(ctx, x, floor - 46 - k * h * 0.24, 12 + k * 26, [186, 190, 206], 0.12 * (1 - k));
    }
    const near = ctx.createLinearGradient(0, h * 0.8, 0, h); near.addColorStop(0, "rgba(8,24,24,0)"); near.addColorStop(1, "rgba(6,20,20,1)");
    ctx.fillStyle = near; ctx.fillRect(0, h * 0.8, w, h * 0.2);
  };
};

