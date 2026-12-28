import { useEffect, useRef } from "react";
import { field, kites } from "@/scenes/field";
import { mix, type SceneFactory, type SceneInput } from "@/scenes/kit";
import { heap, soil, village } from "@/scenes/places";
import { leaf, voice, wheel } from "@/scenes/tools";

const SCENES = { field, kites, heap, soil, village, leaf, voice, wheel } satisfies Record<string, SceneFactory>;
export type SceneName = keyof typeof SCENES;

const FRAME_MS = 1000 / 32;
/** Still pictures show the scene a few seconds in, once everything has grown. */
const STILL_AT = 5.2;
const MAX_SCALE = 1.6;

/**
 * While the first page loads, the phone's time belongs to the words and buttons.
 * Scenes show a still picture until the farmer touches, scrolls or moves the
 * mouse, or a few seconds have passed. Pages opened later move at once.
 */
let settled = false;
const wake = new Set<() => void>();
if (typeof window !== "undefined") {
  const signs = ["pointerdown", "pointermove", "scroll", "keydown", "touchstart"] as const;
  const start = () => {
    settled = true;
    signs.forEach((sign) => removeEventListener(sign, start));
    wake.forEach((go) => go());
    wake.clear();
  };
  signs.forEach((sign) => addEventListener(sign, start, { passive: true }));
  addEventListener("load", () => setTimeout(start, 5_500));
}

const calm = (): SceneInput => { const now = new Date(); return { hour: now.getHours() + now.getMinutes() / 60, month: now.getMonth() + 1, clouds: 0.25, rain: 0, fog: 0, storm: false, wind: 8, moisture: 0.6, active: false }; };

/**
 * A decorative canvas. It draws only while it is on screen in a visible tab,
 * lowers its own resolution on slow phones, and is a still picture when
 * motion is switched off here or in the system.
 */
export function Scene({ name, input, still, className = "" }: { name: SceneName; input?: Partial<SceneInput>; still: boolean; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(input);
  latest.current = input;
  const repaint = useRef<() => void>();

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    let scale = Math.min(devicePixelRatio || 1, MAX_SCALE);
    let draw: ReturnType<SceneFactory> | undefined;
    let w = 0; let h = 0; let time = settled ? 0 : STILL_AT; let last = 0; let request = 0; let slow = 0;
    let visible = false;
    let near = false; let waiting = 0;
    /** Counted in animation ticks. Slow phones draw every second or third one. */
    let frozen = false; let skip = 1; let ticks = 0;
    let px = 0; let py = 0; let targetX = 0; let targetY = 0;

    const paint = () => {
      if (!draw) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw({ ctx, w, h, t: still || !settled ? STILL_AT : time, px, py, input: { ...calm(), ...latest.current } });
    };
    repaint.current = () => { if (still || frozen) paint(); };
    const size = () => {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    };
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height || (Math.abs(width - w) < 1 && Math.abs(height - h) < 1)) return;
      w = width; h = height;
      size();
      // Preparing a scene is the slow part, so one that nobody has reached yet is not built.
      if (near) { draw = SCENES[name](w, h); paint(); } else draw = undefined;
    };
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      const passed = now - last;
      if (passed < FRAME_MS - 2) return;
      last = now;
      if (ticks++ % skip) return;
      time += Math.min(passed * skip, 160) / 1000;
      px = mix(px, targetX, 0.06); py = mix(py, targetY, 0.06);
      if (Math.abs(px) < 0.001) px = 0;
      const started = performance.now();
      paint();
      // A picture may cost little of the phone's time. If it costs more, it gets
      // coarser, then slower, and in the end stands still so that taps stay quick.
      const cost = performance.now() - started;
      slow = cost > 10 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 4) {
        slow = 0;
        if (scale > 0.7) { scale *= 0.7; size(); }
        else if (skip < 3) skip += 1;
        else if (cost > 20) { cancelAnimationFrame(request); frozen = true; }
      }
    };
    const update = () => {
      cancelAnimationFrame(request);
      if (!still && !frozen && settled && visible && !document.hidden) { last = performance.now(); request = requestAnimationFrame(tick); }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      targetX = ((event.clientX - box.left) / box.width) * 2 - 1;
      targetY = ((event.clientY - box.top) / box.height) * 2 - 1;
    };
    const close = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      close.disconnect();
      // Words and buttons first: the scene is built once the page has settled.
      waiting = window.setTimeout(() => { near = true; if (w && h && !draw) { draw = SCENES[name](w, h); paint(); } }, 120);
    }, { rootMargin: "300px" });
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    const sized = new ResizeObserver(resize);
    resize();
    if (!settled) wake.add(update);
    close.observe(canvas);
    seen.observe(canvas);
    sized.observe(canvas);
    document.addEventListener("visibilitychange", update);
    if (!still) addEventListener("pointermove", move, { passive: true });
    return () => {
      wake.delete(update);
      cancelAnimationFrame(request);
      clearTimeout(waiting);
      close.disconnect();
      seen.disconnect();
      sized.disconnect();
      document.removeEventListener("visibilitychange", update);
      removeEventListener("pointermove", move);
    };
  }, [name, still]);

  const key = JSON.stringify(input);
  useEffect(() => repaint.current?.(), [key]);
  return <canvas ref={canvasRef} className={className} aria-hidden data-scene={name} />;
}
