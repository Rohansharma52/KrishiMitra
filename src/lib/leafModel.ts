import model from "@/data/leafModel.json";
import { shares } from "@/lib/leafDecision";

/**
 * Runs the leaf model inside the browser. The photo never leaves the phone,
 * there is no daily limit, and after the first visit it works without internet.
 */
interface Engine {
  memory: WebAssembly.Memory;
  alloc(bytes: number): number;
  load(at: number): number;
  input_at(): number;
  run(): number;
}
let engine: Promise<Engine> | null = null;

const fetchBytes = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.arrayBuffer();
};

export async function startEngine(code: BufferSource, weights: ArrayBuffer): Promise<Engine> {
  const { instance } = await WebAssembly.instantiate(code);
  const run = instance.exports as unknown as Engine;
  const at = run.alloc(weights.byteLength);
  new Uint8Array(run.memory.buffer).set(new Uint8Array(weights), at);
  if (!run.load(at)) throw new Error("The leaf model file is damaged");
  return run;
}

export const loadLeafModel = () =>
  (engine ??= Promise.all([fetchBytes("/models/leafnet.wasm"), fetchBytes(model.file)])
    .then(([code, weights]) => startEngine(code, weights))
    .catch((error) => { engine = null; throw error; }));

export const SIDE = 224;
/** The model was trained on the middle of the photo, 15/16 of its short side. */
const MIDDLE = 240 / 256;

/** Pixels as the model expects them: red, green, blue from -1 to 1. Mirrored when asked. */
export function toInput(pixels: Uint8ClampedArray, mirror: boolean): Float32Array {
  const input = new Float32Array(SIDE * SIDE * 3);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const from = (y * SIDE + (mirror ? SIDE - 1 - x : x)) * 4;
    for (let c = 0; c < 3; c++) input[(y * SIDE + x) * 3 + c] = pixels[from + c] / 127.5 - 1;
  }
  return input;
}

export function score(run: Engine, input: Float32Array): number[] {
  new Float32Array(run.memory.buffer, run.input_at(), input.length).set(input);
  const at = run.run();
  return Array.from(new Float32Array(run.memory.buffer, at, model.classes.length));
}

/** Looks at the photo and at its mirror image, and averages the two. */
export function look(run: Engine, pixels: Uint8ClampedArray): number[] {
  const straight = score(run, toInput(pixels, false));
  const mirrored = score(run, toInput(pixels, true));
  return shares(straight.map((value, index) => (value + mirrored[index]) / 2));
}

export async function checkLeaf(photo: CanvasImageSource & { width: number; height: number }): Promise<number[]> {
  const run = await loadLeafModel();
  const size = Math.min(photo.width, photo.height) * MIDDLE;
  // Shrinking in halves keeps small spots, which one big step would skip over.
  let source: CanvasImageSource = photo;
  let [x, y, side] = [(photo.width - size) / 2, (photo.height - size) / 2, size];
  let canvas: HTMLCanvasElement;
  let context: CanvasRenderingContext2D;
  do {
    const next = Math.max(SIDE, Math.round(side / 2));
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = next;
    context = canvas.getContext("2d", { willReadFrequently: next === SIDE })!;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, x, y, side, side, 0, 0, next, next);
    source = canvas;
    [x, y, side] = [0, 0, next];
  } while (side > SIDE);
  return look(run, context.getImageData(0, 0, SIDE, SIDE).data);
}
