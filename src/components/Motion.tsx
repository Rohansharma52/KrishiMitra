import { useEffect, useRef, useState } from "react";
import { useApp } from "@/state/app";

/** Lets a title arrive word by word. Words stay whole, because Indian scripts cannot be split into letters. */
export function Words({ text }: { text: string }) {
  return <span key={text}>{text.split(" ").map((word, index) => <span key={index}>{index > 0 && " "}<span className="word" style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}>{word}</span></span>)}</span>;
}

/** Counts up to a number the first time it is seen. Screen readers get the final number only. */
export function Count({ value, format = String }: { value: number; format?: (value: number) => string }) {
  const { still } = useApp();
  const [shown, setShown] = useState(value);
  const element = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  // The true number stands there until the count begins, so it is never wrong in a print or a picture.
  useEffect(() => {
    if (still) { setShown(value); return; }
    let request = 0;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      const start = performance.now();
      const first = from.current;
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / 900);
        const next = k === 1 ? value : Math.round(first + (value - first) * (1 - (1 - k) ** 4));
        from.current = next;
        setShown(next);
        if (k < 1) request = requestAnimationFrame(step);
      };
      request = requestAnimationFrame(step);
    });
    watcher.observe(element.current!);
    return () => { watcher.disconnect(); cancelAnimationFrame(request); };
  }, [value, still]);
  return <span ref={element} className="tabular-nums"><span aria-hidden>{format(shown)}</span><span className="sr-only">{format(value)}</span></span>;
}

const LEAVES = [
  { at: 0, d: "M100 176c-26 2-44-9-52-32 26-3 45 8 52 32Z", origin: "100px 176px" },
  { at: 1, d: "M100 150c25 1 43-11 50-34-26-2-44 10-50 34Z", origin: "100px 150px" },
  { at: 2, d: "M100 122c-23 1-39-10-46-31 24-2 40 9 46 31Z", origin: "100px 122px" },
  { at: 3, d: "M100 102c21 0 36-10 42-29-22-2-37 9-42 29Z", origin: "100px 102px" },
] as const;

/** A wheat plant that grows with every step of the registration. */
export function GrowingPlant({ stage, className = "" }: { stage: number; className?: string }) {
  const grown = Math.min(1, 0.32 + stage * 0.17);
  return (
    <svg viewBox="0 0 200 230" className={`plant ${className}`} aria-hidden>
      <path d="M18 206c26-15 54-20 82-20s56 5 82 20c-22 13-52 18-82 18s-60-5-82-18Z" className="fill-[#5b3a22]" />
      <path d="M34 203c20-9 42-13 66-13s46 4 66 13" fill="none" stroke="#7d5433" strokeWidth="4" strokeLinecap="round" />
      <path d="M100 196C98 150 102 110 100 46" pathLength={1} fill="none" stroke="#4c9a4a" strokeWidth="6" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - grown} className="stem" />
      {LEAVES.map((leaf) => <path key={leaf.d} d={leaf.d} className="leaf fill-[#6fbf5c]" style={{ transformOrigin: leaf.origin, scale: stage >= leaf.at ? "1" : "0" }} />)}
      <g className="leaf" style={{ transformOrigin: "100px 60px", scale: stage >= 4 ? "1" : "0" }}>
        {[0, 1, 2, 3].map((row) => <g key={row}><ellipse cx="91" cy={62 - row * 13} rx="6" ry="9" transform={`rotate(-24 91 ${62 - row * 13})`} fill="#ffc21a" /><ellipse cx="109" cy={62 - row * 13} rx="6" ry="9" transform={`rotate(24 109 ${62 - row * 13})`} fill="#f2ab00" /></g>)}
        <ellipse cx="100" cy="11" rx="6" ry="10" fill="#ffc21a" />
      </g>
    </svg>
  );
}

/** Seeds thrown into the air once, when something is finished. */
export function Seeds() {
  const { still } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (still || !ctx) return;
    const [w, h] = [innerWidth, innerHeight];
    const scale = Math.min(devicePixelRatio || 1, 2);
    ctx.canvas.width = w * scale; ctx.canvas.height = h * scale;
    const colors = ["#ffc21a", "#6fbf5c", "#f2ab00", "#dff3c8"];
    const seeds = Array.from({ length: 90 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const speed = 420 + Math.random() * 620;
      return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: Math.random() * 9, size: 4 + Math.random() * 5, color: colors[i % 4] };
    });
    const start = performance.now();
    let request = 0;
    const frame = (now: number) => {
      const s = (now - start) / 1000;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (s > 2.6) return;
      ctx.globalAlpha = Math.min(1, (2.6 - s) * 1.4);
      for (const seed of seeds) {
        const drag = (1 - Math.exp(-1.7 * s)) / 1.7;
        ctx.save();
        ctx.translate(w / 2 + seed.vx * drag, h * 0.62 + seed.vy * drag + 260 * s * s);
        ctx.rotate(seed.spin * s);
        ctx.fillStyle = seed.color;
        ctx.beginPath(); ctx.ellipse(0, 0, seed.size * 0.55, seed.size, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [still]);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[55] h-full w-full" />;
}
