import { blend, clamp, css, glow, lit, makeSky, makeWeather, mix, random, ridge, smooth, TAU, type Rgb, type SceneFactory } from "@/scenes/kit";

/** What stands in a north Indian field in each month, and whether mustard is in flower behind it. */
function season(month: number): { stem: Rgb; ear: Rgb; mustard: number } {
  if (month === 12 || month <= 2) return { stem: [74, 142, 62], ear: [150, 190, 84], mustard: 1 };
  if (month <= 4) return { stem: [190, 148, 58], ear: [240, 196, 92], mustard: 0 };
  if (month <= 9) return { stem: [58, 146, 70], ear: [132, 186, 82], mustard: 0 };
  return { stem: [160, 152, 62], ear: [226, 188, 86], mustard: 0 };
}

/** Home: the farmer's field under the sky that is over it now. */
export const field: SceneFactory = (w, h) => {
  const horizon = h * 0.54;
  const sky = makeSky(w, h, horizon);
  const weather = makeWeather(w, h);
  const next = random(5);
  const trees = Array.from({ length: Math.round(w / 34) }, () => ({ x: next() * w, r: 7 + next() * 15 }));
  const flowers = Array.from({ length: Math.round(w * 0.9) }, () => { const depth = next(); return { x: next() * w, y: horizon + h * (0.012 + 0.16 * depth * depth), r: 0.8 + depth * 2, bright: next() > 0.45 }; });
  const rows = [
    { y: 0.7, gap: 5, height: 0.085, width: 1.4, ear: 3.4, shade: 0.72 },
    { y: 0.83, gap: 8, height: 0.15, width: 2, ear: 5, shade: 0.86 },
    { y: 1.03, gap: 14, height: 0.27, width: 3, ear: 7.5, shade: 1 },
  ].map((row) => ({ ...row, stalks: Array.from({ length: Math.ceil(w / row.gap) + 4 }, (_, i) => ({ x: (i - 1 + next() * 0.9) * row.gap, k: 0.72 + next() * 0.42, lean: (next() - 0.5) * 0.25 })) }));
  const birds = Array.from({ length: 7 }, (_, i) => ({ x: -i * 26 - next() * 16, y: next() * 34 + i * 5, phase: next() * TAU }));
  const flies = Array.from({ length: 26 }, () => ({ x: next(), y: next(), phase: next() * TAU }));

  return (frame) => {
    const { ctx, t, px, input } = frame;
    const light = sky(frame);
    const colors = season(input.month);
    ridge(ctx, w, h, horizon + 6, h * 0.1, 1.3, css(lit([92, 138, 128], light, 0.5)));
    ridge(ctx, w, h, horizon + 8, h * 0.05, 4.1, css(lit([56, 104, 80], light, 0.28)));
    ctx.fillStyle = css(lit([34, 76, 52], light, 0.12));
    ctx.beginPath();
    for (const tree of trees) { ctx.moveTo(tree.x + tree.r, horizon + 4 - tree.r * 0.7); ctx.arc(tree.x, horizon + 4 - tree.r * 0.7, tree.r, 0, TAU); }
    ctx.fill();

    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, css(lit(blend(colors.stem, [214, 178, 42], colors.mustard * 0.8), light, 0.1)));
    ground.addColorStop(0.36, css(lit(blend(colors.stem, [60, 80, 30], 0.3), light)));
    ground.addColorStop(1, css(lit([24, 44, 22], light)));
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon + 2, w, h - horizon);

    if (colors.mustard) {
      for (const bright of [false, true]) {
        ctx.fillStyle = css(lit(bright ? [255, 222, 40] : [226, 176, 22], light));
        ctx.beginPath();
        for (const flower of flowers) if (flower.bright === bright) {
          const x = flower.x + Math.sin(t * 0.8 + flower.x * 0.02) * flower.r * (0.4 + input.wind * 0.06);
          ctx.moveTo(x + flower.r, flower.y); ctx.arc(x, flower.y, flower.r, 0, TAU);
        }
        ctx.fill();
      }
    }

    if (light.ground > 0.45 && input.rain < 0.1) {
      ctx.strokeStyle = css(lit([30, 40, 48], light, 0.2), 0.8);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const lead = ((t * 22) % (w + 700)) - 60;
      for (const bird of birds) {
        const x = lead + bird.x;
        const y = horizon * 0.42 + bird.y + Math.sin(t * 0.5) * 8;
        const flap = Math.sin(t * 7 + bird.phase) * 3.4;
        ctx.moveTo(x - 7, y - flap); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 7, y - flap);
      }
      ctx.stroke();
    }

    const push = 0.05 + clamp(input.wind / 45) * 0.34;
    rows.forEach((row, index) => {
      const base = h * row.y;
      const tall = Math.min(h * row.height, 60 + 70 * (index + 1));
      const tips: [number, number, number][] = [];
      ctx.strokeStyle = css(lit(blend([18, 42, 22], colors.stem, row.shade), light, (2 - index) * 0.05));
      ctx.lineWidth = row.width;
      ctx.beginPath();
      for (const stalk of row.stalks) {
        const x = stalk.x + px * (index + 1) * 7;
        const gust = Math.sin(t * 1.25 - x * 0.0065 + index) * 0.6 + Math.sin(t * 2.3 - x * 0.017) * 0.4;
        // Crops bend away from the pointer.
        const near = (x / w) * 2 - 1 - px;
        const touch = px === 0 ? 0 : Math.sign(near) * Math.exp(-near * near * 40) * 0.3;
        const lean = stalk.lean + push * (0.55 + gust) + touch;
        const height = tall * stalk.k;
        const tipX = x + lean * height;
        const tipY = base - height * (1 - lean * lean * 0.35);
        ctx.moveTo(x, base + 4);
        ctx.quadraticCurveTo(x, base - height * 0.6, tipX, tipY);
        tips.push([tipX, tipY, lean]);
      }
      ctx.stroke();
      ctx.lineCap = "round";
      ctx.strokeStyle = css(lit(blend([40, 60, 30], colors.ear, row.shade), light, (2 - index) * 0.05));
      ctx.lineWidth = row.ear * 0.62;
      ctx.beginPath();
      for (const [x, y, lean] of tips) for (let i = 0; i < 4; i++) {
        const cy = y + i * row.ear * 0.8;
        const cx = x - lean * i * row.ear * 0.6;
        ctx.moveTo(cx, cy); ctx.lineTo(cx - row.ear * 0.5, cy - row.ear * 0.75);
        ctx.moveTo(cx, cy); ctx.lineTo(cx + row.ear * 0.5, cy - row.ear * 0.75);
      }
      ctx.stroke();
      ctx.lineCap = "butt";
    });

    const night = 1 - smooth(0.24, 0.42, light.ground);
    if (night > 0.05 && input.rain < 0.1) for (const fly of flies) {
      const pulse = Math.max(0, Math.sin(t * 0.9 + fly.phase));
      glow(ctx, (fly.x + Math.sin(t * 0.13 + fly.phase) * 0.04) * w, h * mix(0.58, 0.93, fly.y) + Math.sin(t * 0.4 + fly.phase) * 12, 11, [214, 255, 120], night * pulse * 0.9);
    }
    weather(frame);
  };
};

/** Weather: open sky with two kites that feel the real wind. */
export const kites: SceneFactory = (w, h) => {
  const horizon = h * 0.94;
  const sky = makeSky(w, h, horizon);
  const weather = makeWeather(w, h);
  const next = random(3);
  const gusts = Array.from({ length: 15 }, () => ({ x: next(), y: 0.08 + next() * 0.72, length: 80 + next() * 170, speed: 0.6 + next() * 0.8 }));
  const kite = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number, a: string, b: string, t: number, foot: number) => {
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mix(x, foot, 0.35), mix(y, h, 0.75), foot, h + 10); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.86, 0); ctx.lineTo(0, size); ctx.lineTo(-size * 0.86, 0); ctx.fill();
    ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.86, 0); ctx.lineTo(0, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, size); ctx.lineTo(-size * 0.86, 0); ctx.lineTo(0, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, size * 0.92); ctx.lineTo(size * 0.3, size * 1.38); ctx.lineTo(-size * 0.3, size * 1.38); ctx.fill();
    ctx.strokeStyle = "rgba(20,30,40,.55)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(0, size); ctx.moveTo(-size * 0.86, 0); ctx.quadraticCurveTo(0, -size * 0.66 + Math.sin(t * 5) * 2, size * 0.86, 0); ctx.stroke();
    ctx.restore();
  };
  return (frame) => {
    const { ctx, t, px, py, input } = frame;
    const light = sky(frame);
    const wind = clamp(input.wind / 40, 0.08);
    ctx.lineWidth = 1.4;
    for (const gust of gusts) {
      const x = ((gust.x + t * gust.speed * wind * 0.22) % 1.3) * w - gust.length;
      const y = gust.y * h;
      const line = ctx.createLinearGradient(x, 0, x + gust.length, 0);
      line.addColorStop(0, "rgba(255,255,255,0)"); line.addColorStop(0.7, `rgba(255,255,255,${0.2 + wind * 0.3})`); line.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = line;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + gust.length * 0.3, y - 12, x + gust.length * 0.6, y + 12, x + gust.length, y); ctx.stroke();
    }
    ridge(ctx, w, h, h * 0.97, h * 0.1, 2.2, css(lit([40, 84, 62], light, 0.18)));
    const sway = Math.sin(t * (0.5 + wind)) * (14 + wind * 34);
    const size = Math.min(54, 26 + w * 0.02);
    kite(ctx, w * 0.8 + sway + px * 18, h * 0.36 + Math.cos(t * 0.8) * 16 + py * 12, size, 0.34 + sway * 0.008, "#ffc21a", "#d8412f", t, w * 0.52);
    kite(ctx, w * 0.62 - sway * 0.8 + px * 9, h * 0.2 + Math.sin(t * 0.7) * 12, size * 0.62, -0.18 - sway * 0.007, "#f4f1e6", "#1f8f63", t + 2, w * 0.46);
    weather(frame);
  };
};
