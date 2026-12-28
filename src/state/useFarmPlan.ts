import { useMemo } from "react";
import { today } from "@/lib/dates";
import { planIrrigation } from "@/lib/irrigation";
import { useWeather } from "@/lib/weather";
import { useApp } from "@/state/app";

/** Weather for the farmer's place and, once a farm is saved, the water plan based on it. */
export function useFarmPlan() {
  const { farm, place } = useApp();
  const since = farm ? (farm.lastIrrigated > farm.sowDate ? farm.lastIrrigated : farm.sowDate) : undefined;
  const weather = useWeather(farm ?? place, since);
  const plan = useMemo(() => (farm && weather.data ? planIrrigation(farm, [...weather.data.past, ...weather.data.days], today()) : null), [farm, weather.data]);
  return { farm, place, weather, plan };
}
