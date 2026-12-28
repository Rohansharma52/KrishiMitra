import { CAUSE_PREVENTION, CAUSE_STEPS, HEALTHY, LEAF_CROPS, LEAF_PROBLEMS, OTHER_CAUSES, type Crop, type Pair } from "@/data/leafProblems";
import type { Guess } from "@/lib/leafDecision";
import { useApp } from "@/state/app";

export interface DiagnosisResult {
  status: "not_a_plant" | "unclear" | "healthy" | "problem";
  crop: string; name: string; cause: string;
  severity: "none" | "low" | "medium" | "high";
  certainty: "low" | "medium" | "high";
  summary: string; signs: string[]; actions: string[]; prevention: string[];
  /** Missing on checks saved before this was added. */
  alternatives?: { name: string; tell: string }[];
}
/** What the phone's own model found. Saved without words, so it can be shown in any language. */
export interface PhoneScan { by: "phone"; crop: Crop; guesses: Guess[]; sure: boolean }
export type SavedScan = DiagnosisResult | PhoneScan;

/** Puts the phone's finding into words in the farmer's language. */
export function useWords() {
  const { t, lang } = useApp();
  const say = (pair: Pair) => (lang === "hi" ? pair[1] : lang === "en" ? pair[0] : t(pair[0]));
  return (scan: SavedScan): DiagnosisResult => {
    if (!("by" in scan)) return scan;
    const [best, ...others] = scan.guesses;
    const crop = say(LEAF_CROPS[scan.crop]);
    const healthyName = t("Looks healthy");
    const tell = (id: string) => {
      const known = LEAF_PROBLEMS[id] ?? OTHER_CAUSES[id];
      return known ? { name: say(known.name), tell: say(known.check) } : { name: healthyName, tell: say(HEALTHY.summary) };
    };
    const problem = LEAF_PROBLEMS[best.id];
    if (!problem) {
      return { status: "healthy", crop, name: healthyName, cause: "none", severity: "none", certainty: scan.sure ? "medium" : "low", summary: say(HEALTHY.summary), signs: [], actions: HEALTHY.steps.map(say), prevention: [], alternatives: others.map((guess) => tell(guess.id)) };
    }
    const alike = [...new Set([...others.map((guess) => guess.id), ...problem.alike])].slice(0, 3);
    return {
      status: "problem", crop, name: say(problem.name), cause: problem.cause, severity: problem.severity, certainty: scan.sure ? "medium" : "low",
      summary: say(problem.summary), signs: [say(problem.check)], actions: [problem.first, ...CAUSE_STEPS[problem.cause]].map(say),
      prevention: CAUSE_PREVENTION[problem.cause].map(say), alternatives: alike.map(tell),
    };
  };
}

export const phoneScan = (guesses: Guess[], sure: boolean): PhoneScan => ({ by: "phone", crop: guesses[0].id.split("_")[0] as Crop, guesses, sure });
