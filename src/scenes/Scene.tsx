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
    let w = 0; let h = 0; let time = 0; let last = 0; let request = 0; let slow = 0;
    let visible = false;
    let near = false;
    let px = 0; let py = 0; let targetX = 0; let targetY = 0;

    const paint = () => {
      if (!draw) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw({ ctx, w, h, t: still ? STILL_AT : time, px, py, input: { ...calm(), ...latest.current } });
    };
    repaint.current = () => { if (still) paint(); };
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
      time += Math.min(passed, 80) / 1000;
      px = mix(px, targetX, 0.06); py = mix(py, targetY, 0.06);
      if (Math.abs(px) < 0.001) px = 0;
      const started = performance.now();
      paint();
      slow = performance.now() - started > 22 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 12 && scale > 0.8) { scale *= 0.75; slow = 0; size(); }
    };
    const update = () => {
      cancelAnimationFrame(request);
      if (!still && visible && !document.hidden) { last = performance.now(); request = requestAnimationFrame(tick); }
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
      near = true;
      if (w && h && !draw) { draw = SCENES[name](w, h); paint(); }
    }, { rootMargin: "300px" });
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    const sized = new ResizeObserver(resize);
    resize();
    close.observe(canvas);
    seen.observe(canvas);
    sized.observe(canvas);
    document.addEventListener("visibilitychange", update);
    if (!still) addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(request);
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
