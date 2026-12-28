import { ArrowUpRight, MapPin, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Count } from "@/components/Motion";
import { FieldWeek } from "@/components/FieldWeek";
import { PlacePicker } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Listen, Problem } from "@/components/ui";
import { cropById, MSP_SEASONS } from "@/data/crops";
import { placeName } from "@/data/indiaData";
import { adviceText } from "@/lib/advice";
import { errorText } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { rupees } from "@/lib/format";
import { localPrice, useMandi } from "@/lib/mandi";
import { sky, sprayWindow, weatherAlerts } from "@/lib/weather";
import { Scene, type SceneName } from "@/scenes/Scene";
import { useApp } from "@/state/app";
import { useFarmPlan } from "@/state/useFarmPlan";
import { sceneInput, useSceneInput } from "@/state/useSceneInput";

function Welcome() {
  const { t } = useApp();
  return (
    <Stage scene="field" tall title={t("What does your field need today?")} lead={t("Share your location or choose your district to see the local weather, mandi prices and watering advice. No account needed.")}>
      <div className="mt-7 max-w-3xl rounded-lg bg-surface p-5 text-ink sm:p-6"><PlacePicker /></div>
    </Stage>
  );
}

function Today() {
  const { t, lang, user, place } = useApp();
  const { farm, weather, plan } = useFarmPlan();
  const [editing, setEditing] = useState(false);
  const now = weather.data?.now;
  const words = farm && plan ? adviceText(plan, farm, t, lang) : null;
  const title = words?.title ?? (now ? t("{t}°C, {sky}", { t: now.temp, sky: t(sky(now.code).label) }) : placeName(place!.district, lang));
  const reason = words?.reason ?? (now ? t("Add your crop and sowing date to know when to give water.") : t("Getting the weather for your area"));
  const spray = weather.data ? sprayWindow(weather.data.hours) : null;
  const alerts = weather.data ? weatherAlerts(weather.data.days) : [];
  return (
    <>
      <Stage scene="field" tall input={sceneInput(weather.data, plan)} title={title} lead={weather.isError ? undefined : reason}>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link to="/farm" viewTransition className="btn btn-sun">{farm ? t("See my farm") : t("Add my farm")}</Link>
          {now && <Listen text={`${title}. ${reason}`} className="btn btn-glass" />}
          <button className="btn btn-glass" onClick={() => setEditing(!editing)} aria-expanded={editing} title={t("Change place")}><MapPin size={20} aria-hidden /> {placeName(place!.district, lang)}, {placeName(place!.state, lang)}</button>
        </div>
        {editing && <div className="mt-5 max-w-3xl rounded-lg bg-surface p-5 text-ink sm:p-6"><PlacePicker onDone={() => setEditing(false)} /></div>}
        {user?.name && <p className="mt-4 font-semibold">{t("Namaste, {name}", { name: user.name })}</p>}
        {weather.data && <div className="mt-6"><FieldWeek days={weather.data.days} plan={plan} />{plan && plan.age >= 0 && <p className="mt-2 text-sm text-white/85">{t("Blue shows the water left in the soil.")}</p>}</div>}
      </Stage>
      {user && !user.profile && (
        <Link to="/register" viewTransition className="mb-6 flex items-center justify-between gap-4 rounded border-2 border-sarson bg-surface p-4 hover:bg-sunk">
          <span><strong className="block">{t("Complete your farmer details")}</strong>{t("Two minutes. Then schemes and advice fit you.")}</span><ArrowUpRight className="shrink-0" size={24} aria-hidden />
        </Link>
      )}
      {weather.isError && !weather.data && <div className="mb-6"><Problem error={new Error("The weather service is not answering. Please try again.")} retry={() => weather.refetch()} /></div>}
      {alerts.length > 0 && (
        <ul className="mb-6 space-y-2" aria-label={t("Weather warnings")}>
          {alerts.map((alert) => (
            <li key={alert.id} className={`flex gap-3 rounded border-2 bg-surface p-4 ${alert.level === "danger" ? "border-laal" : "border-sarson"}`}>
              <TriangleAlert className={`mt-0.5 shrink-0 ${alert.level === "danger" ? "text-laal" : ""}`} size={22} aria-hidden />
              <p><strong>{formatDay(alert.date, lang, { weekday: "long" })}: </strong>{t(alert.text, alert.values)}</p>
            </li>
          ))}
        </ul>
      )}
      {now && (
        <dl className="mb-10 grid gap-x-10 gap-y-5 sm:grid-cols-[auto_1fr]">
          <div><dt className="text-soft">{t("Right now")}</dt><dd className="text-2xl font-extrabold"><Count value={Math.round(now.temp)} format={(value) => `${value}°C`} /></dd><dd>{t("Humidity {h}%, wind {w} km/h", { h: now.humidity, w: now.wind })}</dd></div>
          <div className="sm:border-l sm:pl-10"><dt className="text-soft">{t("Good time to spray")}</dt>
            <dd className="text-2xl font-extrabold">{spray ? `${formatDay(spray.from.slice(0, 10), lang, { weekday: "long" })}, ${spray.from.slice(11)}–${spray.to.slice(11)}` : t("Not in the next two days")}</dd>
            <dd>{spray ? t("Calm, dry and not too hot. Spray only if you see pests or disease.") : t("Wind, rain or heat would waste the spray.")}</dd></div>
        </dl>
      )}
    </>
  );
}

/** A window into another page, with that page's own scene running small. */
function Window({ to, scene, title, text, className = "", children }: { to: string; scene: SceneName; title: string; text?: string; className?: string; children?: ReactNode }) {
  const { still } = useApp();
  const input = useSceneInput();
  return (
    <Link to={to} viewTransition className={`window group relative isolate flex min-h-[15rem] flex-col justify-end overflow-hidden rounded-lg bg-[#0a2622] p-5 text-white ${className}`}>
      <Scene name={scene} input={input} still={still} className="absolute inset-0 -z-20 h-full w-full transition-transform duration-500 group-hover:scale-105" />
      <span className="stage-shade absolute inset-0 -z-10" />
      <ArrowUpRight className="absolute right-4 top-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" size={28} aria-hidden />
      <strong className="text-xl leading-tight md:max-lg:text-lg">{title}</strong>
      {text && <span className="mt-1 max-w-[34ch] text-white/90">{text}</span>}
      {children}
    </Link>
  );
}

function CropPrice() {
  const { t, lang, farm, place } = useApp();
  const feed = useMandi({ state: place?.state });
  const crop = cropById(farm?.crop ?? "wheat")!;
  const price = feed.data ? localPrice(crop, feed.data.records, place!.district) : null;
  const gap = price && crop.msp ? price.average - crop.msp.price : null;
  const where = { place: placeName(place!.district, lang), state: placeName(place!.state, lang) };
  return (
    <Window to="/mandi" scene="heap" title={t("{crop} price", { crop: t(crop.name) })} className="min-h-[24rem] md:col-span-2 md:row-span-2">
      {feed.isPending ? <span className="mt-2" role="status">{t("Getting today's prices")}</span> : feed.isError ? <span className="mt-2">{t(errorText(feed.error))}</span> : price ? (
        <>
          <span className="mt-1 text-3xl font-extrabold tabular-nums"><Count value={Math.round(price.average)} format={rupees} /></span>
          <span>{t("per quintal")}. {price.inDistrict ? t("Average in {place}, {n} reports", { ...where, n: price.records.length }) : t("{place} has not reported today. Average of {n} reports in {state}.", { ...where, n: price.records.length })}</span>
          {gap !== null && <span className="mt-3 w-fit rounded-full bg-white px-4 py-1.5 font-semibold text-[#0a2622]">{t(gap >= 0 ? "{r} above the support price" : "{r} below the support price", { r: rupees(Math.abs(gap)) })}</span>}
        </>
      ) : <span className="mt-2 max-w-[44ch]">{t("No mandi in {state} has reported this crop today.", where)}{crop.msp && ` ${t("Support price for {season}: {r}", { season: MSP_SEASONS[crop.msp.season], r: rupees(crop.msp.price) })}`}</span>}
    </Window>
  );
}

export default function Home() {
  const { t, place } = useApp();
  if (!place) return <Welcome />;
  return (
    <>
      <Today />
      <div className="grid gap-3 sm:gap-4 md:auto-rows-[15rem] md:grid-cols-4">
        <CropPrice />
        <Window to="/ask" scene="voice" title={t("Ask a question")} text={t("Speak or type in your language")} className="md:col-span-2" />
        <Window to="/scan" scene="leaf" title={t("Check a sick plant")} />
        <Window to="/farm" scene="soil" title={t("My farm")} />
        <Window to="/calendar" scene="wheel" title={t("Crop calendar")} />
        <Window to="/schemes" scene="village" title={t("Schemes")} className="md:col-span-2" />
        <Window to="/weather" scene="kites" title={t("Weather")} />
      </div>
    </>
  );
}
