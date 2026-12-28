import { CROPS } from "@/data/crops";
import { clamp, css, glow, layer, mix, random, smooth, TAU, type SceneFactory } from "@/scenes/kit";

/** Check crop: a leaf being read by a beam that finds the sick spots. */
export const leaf: SceneFactory = (w, h) => {
  const next = random(8);
  const wide = w > 760;
  const long = wide ? Math.min(w * 0.62, h * 1.25) : w * 1.12;
  const half = long * 0.24;
  const width = (s: number) => half * Math.sin(Math.PI * s ** 0.78) ** 0.85 * (1 + 0.02 * Math.sin(s * 60));
  const outline = (ctx: CanvasRenderingContext2D) => { ctx.beginPath(); for (let i = 0; i <= 60; i++) ctx.lineTo((i / 60) * long, -width(i / 60)); for (let i = 60; i >= 0; i--) ctx.lineTo((i / 60) * long, width(i / 60)); ctx.closePath(); };
  const spots = [[0.3, -0.42, 0.055], [0.46, 0.38, 0.075], [0.63, -0.3, 0.06], [0.75, 0.34, 0.045]].map(([s, v, r]) => ({ s, x: s * long, y: v * width(s), r: r * long * 0.5 }));
  const pad = 30;
  const blade = layer(long + pad * 2, half * 2 + pad * 2, (ctx) => {
    ctx.translate(pad, half + pad);
    outline(ctx); ctx.save(); ctx.clip();
    const green = ctx.createLinearGradient(0, -half, long * 0.4, half); green.addColorStop(0, "#8ed05a"); green.addColorStop(0.5, "#3f9a45"); green.addColorStop(1, "#14603a");
    ctx.fillStyle = green; ctx.fillRect(0, -half, long, half * 2);
    for (let i = 0; i < 2600; i++) { ctx.fillStyle = next() > 0.5 ? "rgba(210,255,150,.09)" : "rgba(0,50,24,.12)"; ctx.beginPath(); ctx.arc(next() * long, (next() * 2 - 1) * half, 1 + next() * 3, 0, TAU); ctx.fill(); }
    for (let i = 1; i < 17; i++) for (const side of [-1, 1]) {
      const s = i / 18; const x = s * long; const y = width(Math.min(1, s + 0.13)) * side;
      for (const [color, line] of [["rgba(8,70,38,.45)", 5], ["rgba(214,246,160,.7)", 1.8]] as const) { ctx.strokeStyle = color; ctx.lineWidth = line; ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + long * 0.05, y * 0.6, x + long * 0.13, y); ctx.stroke(); }
      for (let j = 1; j < 5; j++) { ctx.strokeStyle = "rgba(200,240,150,.2)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + long * 0.022 * j, y * j * 0.19); ctx.lineTo(x + long * (0.05 + 0.02 * j), y * j * 0.14); ctx.stroke(); }
    }
    for (const spot of spots) {
      const halo = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, spot.r * 1.8);
      halo.addColorStop(0, "#5a3416"); halo.addColorStop(0.35, "#8c5320"); halo.addColorStop(0.55, "rgba(236,200,64,.95)"); halo.addColorStop(1, "rgba(236,214,90,0)");
      ctx.fillStyle = halo; ctx.fillRect(spot.x - spot.r * 2, spot.y - spot.r * 2, spot.r * 4, spot.r * 4);
    }
    ctx.restore();
    ctx.strokeStyle = "#d4f29a"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-pad, 0); ctx.lineTo(long * 0.97, 0); ctx.stroke();
  });
  const blur = Array.from({ length: 12 }, () => ({ x: next() * w, y: next() * h, r: 40 + next() * 110, phase: next() * TAU }));
  return ({ ctx, t, px, py }) => {
    const back = ctx.createLinearGradient(0, 0, w, h); back.addColorStop(0, "#06251f"); back.addColorStop(1, "#0d4634");
    ctx.fillStyle = back; ctx.fillRect(0, 0, w, h);
    for (const spot of blur) glow(ctx, spot.x + Math.sin(t * 0.2 + spot.phase) * 20, spot.y, spot.r * 1.6, [96, 190, 92], 0.13);
    ctx.save();
    ctx.translate(wide ? w * 0.45 : w * 0.08, wide ? h * 0.72 : h * 0.44);
    ctx.rotate(-0.42 + Math.sin(t * 0.6) * 0.02 + px * 0.03); ctx.translate(px * 8, py * 8);
    ctx.drawImage(blade, -pad, -half - pad, long + pad * 2, half * 2 + pad * 2);
    const pass = (t % 6.5) / 6.5; const s = smooth(0.03, 0.72, pass) * 1.06 - 0.03; const beam = s * long;
    ctx.save(); outline(ctx); ctx.clip();
    const trail = ctx.createLinearGradient(beam - long * 0.26, 0, beam, 0); trail.addColorStop(0, "rgba(190,255,214,0)"); trail.addColorStop(1, "rgba(190,255,214,.5)");
    if (pass < 0.74) { ctx.fillStyle = trail; ctx.fillRect(beam - long * 0.26, -half, long * 0.26, half * 2); }
    ctx.restore();
    if (pass < 0.74) { ctx.strokeStyle = "#eafff0"; ctx.lineWidth = 2.5; ctx.shadowColor = "#7dffb0"; ctx.shadowBlur = 16; ctx.beginPath(); ctx.moveTo(beam, -half * 1.12); ctx.lineTo(beam, half * 1.12); ctx.stroke(); ctx.shadowBlur = 0; }
    for (const spot of spots) {
      const found = smooth(spot.s, spot.s + 0.05, s) * (1 - smooth(0.9, 1, pass)); if (found <= 0) continue;
      const r = spot.r * mix(3.4, 1.9, found); ctx.strokeStyle = css([255, 206, 60], found); ctx.lineWidth = 3; ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(spot.x + sx * r, spot.y + sy * r * 0.5); ctx.lineTo(spot.x + sx * r, spot.y + sy * r); ctx.lineTo(spot.x + sx * r * 0.5, spot.y + sy * r); }
      ctx.stroke();
    }
    ctx.restore();
  };
};

/** Ask: furrows of a field that turn into the shape of a voice. */
export const voice: SceneFactory = (w, h) => {
  const lines = Math.round(clamp(h / 15, 22, 46));
  let power = 0.4;
  return ({ ctx, t, px, input }) => {
    power += ((input.active ? 1.25 : 0.5) - power) * 0.05;
    const back = ctx.createLinearGradient(0, 0, 0, h); back.addColorStop(0, "#0a1f3a"); back.addColorStop(0.5, "#123f4c"); back.addColorStop(1, "#0a2a24");
    ctx.fillStyle = back; ctx.fillRect(0, 0, w, h);
    const top = h * 0.3; const center = w * (w > 760 ? 0.66 : 0.5) + px * 40;
    glow(ctx, center, top, w * 0.4, [255, 184, 70], 0.34 + power * 0.12);
    for (let i = 0; i < lines; i++) {
      const k = i / (lines - 1); const y = top + (h * 1.04 - top) * k ** 1.55; const scale = mix(0.3, 1.25, k);
      const spread = w * mix(0.16, 0.3, k);
      ctx.beginPath(); ctx.moveTo(-10, h + 10); ctx.lineTo(-10, y);
      const step = Math.max(5, w / 170);
      for (let x = -10; x <= w + step; x += step) {
        const d = (x - center) / spread; const envelope = Math.exp(-d * d);
        const wave = Math.abs(Math.sin(x * 0.021 / scale + t * 1.7 + i * 0.55) * 0.55 + Math.sin(x * 0.047 / scale - t * 2.6 + i * 0.9) * 0.3 + Math.sin(x * 0.011 + t * 0.9 - i * 0.3) * 0.4);
        ctx.lineTo(x, y - envelope * wave * power * 78 * scale - Math.sin(x * 0.01 + i) * 1.5);
      }
      ctx.lineTo(w + 10, h + 10); ctx.closePath();
      ctx.fillStyle = css([mix(14, 8, k), mix(58, 36, k), mix(62, 30, k)]); ctx.fill();
      const gold = Math.exp(-(((k - 0.32) / 0.4) ** 2));
      ctx.strokeStyle = css([mix(86, 255, gold), mix(190, 200, gold), mix(130, 72, gold)], mix(0.45, 0.95, gold)); ctx.lineWidth = mix(0.8, 2.2, k); ctx.stroke();
    }
  };
};

/** Crop calendar: the year as a turning wheel. Every arc is a real sowing or harvest period. */
export const wheel: SceneFactory = (w, h) => {
  const crops = CROPS.filter((crop) => crop.sow).slice(0, 15);
  const wide = w > 760;
  const cx = w * (wide ? 0.76 : 0.72); const cy = h * (wide ? 0.6 : 0.52);
  const outer = wide ? Math.min(w * 0.36, h * 0.8) : w * 0.82; const inner = outer * 0.24;
  const next = random(9);
  const dust = Array.from({ length: 60 }, () => ({ x: next() * w, y: next() * h, r: 0.6 + next() * 1.4, phase: next() * TAU }));
  return ({ ctx, t, px, py, input }) => {
    const back = ctx.createLinearGradient(0, 0, w, h); back.addColorStop(0, "#0a2430"); back.addColorStop(1, "#154338");
    ctx.fillStyle = back; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e9f6d8"; for (const d of dust) { ctx.globalAlpha = 0.2 + 0.18 * Math.sin(t + d.phase); ctx.fillRect(d.x, d.y, d.r, d.r); } ctx.globalAlpha = 1;
    const month = TAU / 12; const turn = t * 0.018 + px * 0.05;
    const nowAngle = (input.month - 0.5) * month - Math.PI / 2 + turn;
    ctx.save(); ctx.translate(cx + px * 8, cy + py * 8);
    glow(ctx, 0, 0, outer * 1.15, [255, 194, 60], 0.24);
    ctx.fillStyle = "rgba(255,226,130,.16)"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, outer * 1.03, nowAngle - month / 2, nowAngle + month / 2); ctx.fill();
    const gap = (outer - inner) / crops.length;
    crops.forEach((crop, index) => {
      const r = inner + gap * (index + 0.5); const grown = smooth(index * 0.07, index * 0.07 + 1, t);
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.09)"; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = gap * 0.6; ctx.lineCap = "round";
      for (const [months, color] of [[crop.sow!, "#49c06a"], [crop.harvest!, "#ffc21a"]] as const) { ctx.strokeStyle = color; for (const m of months) { const from = (m - 1) * month - Math.PI / 2 + turn; ctx.globalAlpha = grown * (m === input.month ? 1 : 0.66); ctx.beginPath(); ctx.arc(0, 0, r, from + 0.05, from + 0.05 + (month - 0.1) * grown); ctx.stroke(); } }
      ctx.globalAlpha = 1;
    });
    ctx.lineCap = "butt";
    glow(ctx, 0, 0, inner * 1.5, [255, 206, 84], 0.9); ctx.fillStyle = "#ffe08a"; ctx.beginPath(); ctx.arc(0, 0, inner * 0.48, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#fff6d8"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(Math.cos(nowAngle) * inner * 0.6, Math.sin(nowAngle) * inner * 0.6); ctx.lineTo(Math.cos(nowAngle) * outer * 1.05, Math.sin(nowAngle) * outer * 1.05); ctx.stroke();
    ctx.restore();
  };
};
