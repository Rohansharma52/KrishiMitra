import { useState } from "react";
import { SkyIcon } from "@/components/FieldWeek";
import { PlacePicker } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Loading, Problem } from "@/components/ui";
import { placeName } from "@/data/indiaData";
import { formatDay } from "@/lib/dates";
import { sky, useWeather, weatherAlerts } from "@/lib/weather";
import { useApp } from "@/state/app";
import { sceneInput } from "@/state/useSceneInput";

export default function WeatherPage() {
  const { t, lang, place } = useApp();
  const weather = useWeather(place);
  const [editing, setEditing] = useState(false);
  if (!place) return <><Stage scene="kites" title={t("Weather")} lead={t("Choose your district to see its weather.")} /><PlacePicker /></>;
  return (
    <>
      <Stage scene="kites" input={sceneInput(weather.data)} title={weather.data ? `${weather.data.now.temp}°C` : t("Weather")} lead={weather.data ? <><strong>{t("Weather in {place}", { place: placeName(place.district, lang) })}</strong><br />{t(sky(weather.data.now.code).label)}. {t("Humidity {h}%, wind {w} km/h", { h: weather.data.now.humidity, w: weather.data.now.wind })}</> : placeName(place.district, lang)}>
        <button className="btn btn-glass mt-7" onClick={() => setEditing(!editing)} aria-expanded={editing}>{t("Change place")}</button>
      </Stage>
      {editing && <div className="panel mb-6 p-5"><PlacePicker onDone={() => setEditing(false)} /></div>}
      {weather.isPending ? <Loading /> : !weather.data ? <Problem error={weather.error} retry={() => weather.refetch()} /> : (
        <>
          <h2 className="mb-3">{t("Next 24 hours")}</h2>
          <ol className="flex overflow-x-auto rounded-lg border border-line bg-surface" tabIndex={0} aria-label={t("Next 24 hours")}>
            {weather.data.hours.slice(0, 24).filter((_, index) => index % 2 === 0).map((hour) => <li key={hour.time} className="min-w-[5.2rem] border-r border-line p-3 text-center last:border-r-0"><span className="block text-soft">{hour.time.slice(11)}</span><strong className="block font-display text-lg">{Math.round(hour.temp)}°</strong><span className="block text-sm text-paani">{t("Rain {n}%", { n: hour.rainChance })}</span><span className="block text-sm">{Math.round(hour.wind)} km/h</span></li>)}
          </ol>
          <h2 className="mb-2 mt-8">{t("Next 7 days")}</h2>
          <ol className="border-t border-line">
            {weather.data.days.map((day, index) => {
              const alerts = weatherAlerts([day]);
              return <li key={day.date} className="border-b border-line py-3"><div className="grid grid-cols-[1.3fr_auto_1fr_1.2fr] items-center gap-3"><span className="font-semibold">{index === 0 ? t("Today") : formatDay(day.date, lang, { weekday: "long", day: "numeric" })}</span><span title={t(sky(day.code).label)}><SkyIcon code={day.code} /><span className="sr-only">{t(sky(day.code).label)}</span></span><span className="tabular-nums"><strong>{day.max}°</strong> / {day.min}°</span><span className="text-paani">{day.rainMm >= 0.5 ? `${day.rainMm.toFixed(1)} mm, ` : ""}{t("Rain {n}%", { n: day.rainChance })}</span></div>{alerts.map((alert) => <p key={alert.id} className="mt-1 font-semibold text-laal">{t(alert.text, alert.values)}</p>)}</li>;
            })}
          </ol>
          <p className="mt-4 text-sm text-soft">{t("Forecast by Open-Meteo, refreshed every 15 minutes.")}</p>
        </>
      )}
    </>
  );
}
