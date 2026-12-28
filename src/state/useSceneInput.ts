import { useMemo } from "react";
import type { SceneInput } from "@/scenes/kit";
import type { IrrigationPlan } from "@/lib/irrigation";
import { sky, type Weather } from "@/lib/weather";
import { useFarmPlan } from "@/state/useFarmPlan";

/** Turns the live forecast and water plan into what the backgrounds show. */
export function sceneInput(weather?: Weather, plan?: IrrigationPlan | null): Partial<SceneInput> {
  if (!weather) return {};
  const { code, wind, rainMm } = weather.now;
  const kind = sky(code).kind;
  return {
    clouds: kind === "clear" ? 0.12 : code <= 2 ? 0.42 : kind === "fog" ? 0.6 : 0.95,
    rain: kind === "rain" || kind === "storm" ? Math.min(1, 0.35 + rainMm / 4) : 0,
    fog: kind === "fog" ? 0.85 : 0,
    storm: kind === "storm",
    wind,
    ...(plan && plan.age >= 0 ? { moisture: 1 - plan.depletionMm / plan.limitMm } : {}),
  };
}

export function useSceneInput() {
  const { weather, plan } = useFarmPlan();
  return useMemo(() => sceneInput(weather.data, plan), [weather.data, plan]);
}
