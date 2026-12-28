import { CloudDrizzle, CloudFog, CloudLightning, CloudSun, Snowflake, Sun } from "lucide-react";
import { formatDay } from "@/lib/dates";
import type { IrrigationPlan } from "@/lib/irrigation";
import { sky, type Day, type Sky } from "@/lib/weather";
import { useApp } from "@/state/app";

const ICONS: Record<Sky, typeof Sun> = { clear: Sun, cloudy: CloudSun, fog: CloudFog, rain: CloudDrizzle, storm: CloudLightning, snow: Snowflake };
export const SkyIcon = ({ code, size = 24 }: { code: number; size?: number }) => { const Icon = ICONS[sky(code).kind]; return <Icon size={size} aria-hidden />; };

/**
 * The week ahead as seven strips of field. The blue level is the water left in
 * the root zone before the crop needs irrigation; an empty strip means it is due.
 */
export function FieldWeek({ days, plan }: { days: Day[]; plan?: IrrigationPlan | null }) {
  const { lang, t } = useApp();
  return (
    <ol className="grid grid-cols-7 overflow-hidden rounded-lg border border-white/25 bg-[#062421]/55 text-white backdrop-blur-md print:text-black">
      {days.map((day, index) => {
        const water = plan?.days.find((item) => item.date === day.date);
        const left = water ? Math.max(0, Math.min(100, Math.round((1 - water.depletionMm / water.limitMm) * 100))) : null;
        return (
          <li key={day.date} className="relative flex min-w-0 flex-col items-center border-l border-white/15 pt-3 text-center first:border-l-0">
            <span className="w-full truncate text-[clamp(0.625rem,2.9vw,0.9375rem)] font-semibold leading-[1.4]">{index === 0 ? t("Today") : formatDay(day.date, lang, { weekday: "short" })}</span>
            <span className="my-1" title={t(sky(day.code).label)}><SkyIcon code={day.code} /><span className="sr-only">{t(sky(day.code).label)}</span></span>
            <span className="font-display text-lg font-bold leading-none">{day.max}°</span>
            <span className="text-sm text-white/75 print:text-black">{day.min}°</span>
            <span className="h-6 whitespace-nowrap text-sm font-semibold text-[#9bdcff]">{day.rainMm >= 0.5 ? `${Math.round(day.rainMm)}mm` : ""}</span>
            {left !== null && (
              <span className="relative mt-1 block h-16 w-full bg-[#7a4826]" role="img" aria-label={t("Water left in soil: {n}%", { n: left })}>
                <span className="absolute inset-x-0 bottom-0 bg-[#1b78b8]" style={{ height: `${left}%` }} />
                <svg className="absolute inset-0 h-full w-full opacity-35" preserveAspectRatio="none" viewBox="0 0 40 80" aria-hidden>
                  {[10, 26, 42, 58, 74].map((y) => <path key={y} d={`M0 ${y}q10-7 20 0t20 0`} fill="none" stroke="#fff" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />)}
                </svg>
                <span className="absolute inset-x-0 bottom-1 text-sm font-bold text-white [text-shadow:0_1px_2px_rgb(0_0_0/.7)]">{left}%</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
