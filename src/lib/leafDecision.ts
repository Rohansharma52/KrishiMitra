import model from "@/data/leafModel.json";
import type { Crop } from "@/data/leafProblems";

export interface Guess { id: string; share: number }
export interface LeafCheck {
  /** Sure enough to answer without a second opinion. */
  sure: boolean;
  /** Most likely first. Empty when the leaf is not one of the crops the model knows. */
  guesses: Guess[];
}

export const cropOf = (id: string): Crop => (id.startsWith("rice_") ? "paddy" : (id.split("_")[0] as Crop));

/** Turns raw model scores into calibrated shares that add up to one. */
export function shares(scores: ArrayLike<number>, temperature = model.temperature): number[] {
  const scaled = Array.from(scores, (score) => score / temperature);
  const top = Math.max(...scaled);
  const powers = scaled.map((score) => Math.exp(score - top));
  const total = powers.reduce((sum, power) => sum + power, 0);
  return powers.map((power) => power / total);
}

/**
 * Decides what the phone may say on its own. When the farmer has named the crop,
 * only that crop's problems compete, unless the leaf looks like something else.
 */
export function decide(probabilities: number[], crop: Crop | null): LeafCheck {
  let guesses = model.classes.map((id, index) => ({ id, share: probabilities[index] }));
  // Without the crop, or for a crop whose limit is null, the model was not reliable enough to answer alone.
  let limit: number | null = null;
  let matches = true;
  if (crop) {
    const own = guesses.filter((guess) => cropOf(guess.id) === crop);
    const mass = own.reduce((sum, guess) => sum + guess.share, 0);
    matches = mass >= model.ownCrop;
    guesses = own.map((guess) => ({ ...guess, share: guess.share / Math.max(mass, 1e-9) }));
    limit = model.sure[crop];
  }
  guesses.sort((a, b) => b.share - a.share);
  if (guesses[0].id === "other_plant") return { sure: false, guesses: [] };
  return { sure: matches && limit !== null && guesses[0].share >= limit, guesses: guesses.filter((guess) => guess.id !== "other_plant" && guess.share >= 0.08).slice(0, 3) };
}

