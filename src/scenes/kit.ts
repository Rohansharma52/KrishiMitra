/** Small drawing kit shared by the background scenes. */
export type Rgb = readonly [number, number, number];

export interface SceneInput {
  /** Local hour, 0 to 24. */
  hour: number;
  month: number;
  clouds: number;
  rain: number;
  fog: number;
  storm: boolean;
  /** km/h */
  wind: number;
  /** Share of water left in the soil, 0 to 1. */
  moisture: number;
  /** Someone is speaking or an answer is on its way. */
  active: boolean;
}
export interface Frame { ctx: CanvasRenderingContext2D; w: number; h: number; t: number; px: number; py: number; input: SceneInput }
export type Draw = (frame: Frame) => void;
/** Called again whenever the canvas changes size. */
export type SceneFactory = (w: number, h: number) => Draw;

export const TAU = Math.PI * 2;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const blend = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const css = ([r, g, b]: Rgb, alpha = 1) => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;

/** Repeatable random numbers, so a scene looks the same after a resize. */
export function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function layer(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  const scale = 1.5;
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  paint(ctx);
  return canvas;
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: Rgb, alpha: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, css(color, alpha));
  gradient.addColorStop(0.35, css(color, alpha * 0.35));
  gradient.addColorStop(1, css(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

interface Light { hour: number; top: Rgb; mid: Rgb; low: Rgb; ground: number }
const LIGHTS: Light[] = [
  { hour: 0, top: [5, 13, 34], mid: [13, 30, 61], low: [27, 57, 84], ground: 0.2 },
  { hour: 4.8, top: [9, 20, 48], mid: [34, 48, 88], low: [104, 82, 110], ground: 0.26 },
  { hour: 6.4, top: [48, 84, 138], mid: [214, 138, 124], low: [255, 198, 120], ground: 0.62 },
  { hour: 9, top: [42, 120, 186], mid: [120, 186, 218], low: [228, 236, 208], ground: 0.95 },
  { hour: 14, top: [28, 112, 184], mid: [102, 180, 220], low: [212, 234, 224], ground: 1 },
  { hour: 16.6, top: [48, 110, 164], mid: [176, 178, 168], low: [255, 212, 132], ground: 0.88 },
  { hour: 18, top: [44, 48, 104], mid: [196, 86, 92], low: [255, 164, 72], ground: 0.55 },
  { hour: 19.3, top: [12, 22, 58], mid: [52, 48, 98], low: [150, 84, 100], ground: 0.3 },
  { hour: 21, top: [5, 13, 34], mid: [13, 30, 61], low: [27, 57, 84], ground: 0.2 },
  { hour: 24, top: [5, 13, 34], mid: [13, 30, 61], low: [27, 57, 84], ground: 0.2 },
];
export function lightAt(hour: number): Light {
  const next = Math.max(1, LIGHTS.findIndex((light) => light.hour >= hour));
  const a = LIGHTS[next - 1];
  const b = LIGHTS[next];
  const k = (hour - a.hour) / (b.hour - a.hour);
  return { hour, top: blend(a.top, b.top, k), mid: blend(a.mid, b.mid, k), low: blend(a.low, b.low, k), ground: mix(a.ground, b.ground, k) };
}
/** Colour of a surface under the current light. */
export const lit = (color: Rgb, light: Light, haze = 0): Rgb => blend(blend([10, 24, 42], color, light.ground), light.low, haze);

let puff: HTMLCanvasElement | undefined;
const cloudPuff = () =>
  (puff ??= layer(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,.95)");
    gradient.addColorStop(0.5, "rgba(255,255,255,.5)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }));

export function makeSky(w: number, h: number, horizon: number) {
  const next = random(11);
  const stars = Array.from({ length: Math.round(w / 7) }, () => ({ x: next() * w, y: next() * horizon * 0.85, r: 0.5 + next() * 1.1, phase: next() * TAU }));
  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: ((i * 0.618) % 1) * 1.5, y: 0.08 + ((i * 0.381) % 1) * 0.5, size: 0.4 + next() * 0.45, speed: 0.6 + next() * 0.6, need: i / 9,
    puffs: Array.from({ length: 11 }, () => ({ x: (next() - 0.5) * 2, y: (next() - 0.5) * 0.22, r: 0.25 + next() * 0.4 })),
  }));
  const unit = Math.min(230, 90 + w * 0.09);
  return ({ ctx, t, px, input }: Frame) => {
    const light = lightAt(input.hour);
    const grey = clamp(input.clouds * 0.55 + input.rain * 0.4);
    const overcast = blend([30, 42, 58], [150, 166, 172], light.ground);
    const gradient = ctx.createLinearGradient(0, 0, 0, horizon);
    gradient.addColorStop(0, css(blend(light.top, overcast, grey * 0.8)));
    gradient.addColorStop(0.58, css(blend(light.mid, overcast, grey * 0.7)));
    gradient.addColorStop(1, css(blend(light.low, overcast, grey * 0.5)));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    const night = 1 - smooth(0.24, 0.5, light.ground);
    if (night > 0.02) {
      ctx.fillStyle = "#fff";
      for (const star of stars) {
        ctx.globalAlpha = night * (1 - grey) * (0.45 + 0.4 * Math.sin(t * 0.9 + star.phase));
        ctx.fillRect(star.x, star.y, star.r * 1.4, star.r * 1.4);
      }
      ctx.globalAlpha = 1;
    }
    const day = clamp((input.hour - 5.8) / 12.6);
    if (input.hour > 5.6 && input.hour < 18.7) {
      const x = w * mix(0.12, 0.9, day);
      const y = horizon * (1 - Math.sin(day * Math.PI) * 0.78) + 6;
      const warm: Rgb = blend([255, 178, 84], [255, 244, 206], Math.sin(day * Math.PI));
      glow(ctx, x, y, unit * 2.6, warm, 0.75 * (1 - grey * 0.75));
      ctx.fillStyle = css(warm, 1 - grey * 0.7);
      ctx.beginPath(); ctx.arc(x, y, unit * 0.2, 0, TAU); ctx.fill();
    } else {
      const x = w * 0.78;
      const y = horizon * 0.26;
      glow(ctx, x, y, unit * 1.5, [190, 210, 255], 0.32 * (1 - grey));
      ctx.fillStyle = css([240, 242, 228], 1 - grey * 0.8);
      ctx.beginPath(); ctx.arc(x, y, unit * 0.15, 0, TAU); ctx.fill();
    }
    const sprite = cloudPuff();
    const drift = 0.0025 + input.wind * 0.00035;
    for (const cloud of clouds) {
      const show = smooth(cloud.need - 0.08, cloud.need + 0.12, 0.12 + input.clouds);
      if (show <= 0) continue;
      const x = (((cloud.x + t * drift * cloud.speed) % 1.5) - 0.25) * w + px * 10 * cloud.size;
      const y = cloud.y * horizon;
      ctx.globalAlpha = show * mix(0.07, 0.5, light.ground);
      for (const p of cloud.puffs) {
        const r = p.r * unit * cloud.size;
        ctx.drawImage(sprite, x + p.x * unit * cloud.size - r, y + p.y * unit * cloud.size - r * 0.55, r * 2, r * 1.1);
      }
    }
    ctx.globalAlpha = 1;
    return light;
  };
}

export function makeWeather(w: number, h: number) {
  const next = random(29);
  const drops = Array.from({ length: Math.min(260, Math.round(w / 4)) }, () => ({ x: next(), y: next(), speed: 0.8 + next() * 0.5, length: 10 + next() * 14 }));
  return ({ ctx, t, input }: Frame) => {
    if (input.rain > 0.02) {
      const slant = clamp(input.wind / 60, 0.05, 0.5);
      ctx.strokeStyle = "rgba(214,232,244,.5)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const drop of drops.slice(0, Math.ceil(drops.length * clamp(0.3 + input.rain)))) {
        const y = ((drop.y + t * drop.speed) % 1) * (h + 40) - 20;
        const x = ((drop.x + 1 - ((y / h) * slant * h) / w) % 1) * w;
        ctx.moveTo(x, y);
        ctx.lineTo(x - slant * drop.length, y + drop.length);
      }
      ctx.stroke();
    }
    if (input.fog > 0) {
      const sprite = cloudPuff();
      ctx.globalAlpha = input.fog * 0.5;
      for (let i = 0; i < 8; i++) {
        const x = (((i / 8 + t * 0.006 * (1 + (i % 3) * 0.4)) % 1.3) - 0.2) * w;
        ctx.drawImage(sprite, x, h * (0.32 + (i % 4) * 0.13), w * 0.55, h * 0.3);
      }
      ctx.globalAlpha = 1;
    }
    if (input.storm) {
      // One soft, slow flash. Fast flicker can harm people with photosensitive epilepsy.
      const flash = Math.exp(-(((t % 11) - 1) ** 2) * 6) * 0.2;
      ctx.fillStyle = `rgba(226,234,255,${flash})`;
      ctx.fillRect(0, 0, w, h);
    }
  };
}

/** A soft ridge line, filled down to the bottom of the canvas. */
export function ridge(ctx: CanvasRenderingContext2D, w: number, h: number, y: number, height: number, seed: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, y - height * (0.5 + 0.32 * Math.sin(x * 0.0042 + seed) + 0.18 * Math.sin(x * 0.0115 + seed * 2.3)));
  ctx.lineTo(w, h);
  ctx.fill();
}
