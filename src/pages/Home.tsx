import { ArrowUpRight, Mic, ScanLine, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FieldWeek } from "@/components/FieldWeek";
import { PlacePicker } from "@/components/PlacePicker";
import { Listen, Loading, Problem } from "@/components/ui";
import { cropById, MSP_SEASONS } from "@/data/crops";
import { placeName } from "@/data/indiaData";
import { adviceText } from "@/lib/advice";
import { formatDay } from "@/lib/dates";
import { rupees } from "@/lib/format";
import { localPrice, useMandi } from "@/lib/mandi";
import { sky, sprayWindow, weatherAlerts } from "@/lib/weather";
import { useApp } from "@/state/app";
import { useFarmPlan } from "@/state/useFarmPlan";

function Welcome() {
  const { t } = useApp();
  return (
    <section className="rounded-lg bg-sarson p-5 text-on-sarson sm:p-9">
      <h1 className="max-w-[18ch] text-3xl">{t("What does your field need today?")}</h1>
      <p className="mb-7 mt-3 max-w-prose text-lg">{t("Choose your district to see the local weather, mandi prices and watering advice. No account needed.")}</p>
      <PlacePicker />
    </section>
  );
}

function Today() {
  const { t, lang, user } = useApp();
  const { farm, weather, plan } = useFarmPlan();
  if (weather.isPending) return <Loading label={t("Getting the weather for your area")} />;
  if (!weather.data) return <Problem error={weather.error} retry={() => weather.refetch()} />;

  const { now, days, hours } = weather.data;
  const words = farm && plan ? adviceText(plan, farm, t, lang) : null;
  const title = words?.title ?? t("{t}°C, {sky}", { t: now.temp, sky: t(sky(now.code).label) });
  const reason = words?.reason ?? t("Add your crop and sowing date to know when to give water.");
  const spray = sprayWindow(hours);
  const alerts = weatherAlerts(days);
  return (
    <>
      <section className="rounded-lg bg-sarson p-5 text-on-sarson sm:p-8">
        {user?.name && <p className="mb-1 font-semibold">{t("Namaste, {name}", { name: user.name })}</p>}
        <h1 className="text-3xl">{title}</h1>
        <p className="mb-6 mt-3 max-w-prose text-lg">{reason}</p>
        <FieldWeek days={days} plan={plan} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link to="/farm" className="btn bg-on-sarson text-white">{farm ? t("See my farm") : t("Add my farm")}</Link>
          <Listen text={`${title}. ${reason}`} className="btn border-2 border-on-sarson" />
          {plan && <p className="text-sm">{t("Blue shows the water left in the soil.")}</p>}
        </div>
      </section>

      {alerts.length > 0 && (
        <ul className="mt-5 space-y-2" aria-label={t("Weather warnings")}>
          {alerts.map((alert) => (
            <li key={alert.id} className={`flex gap-3 rounded border-2 bg-surface p-4 ${alert.level === "danger" ? "border-laal" : "border-sarson"}`}>
              <TriangleAlert className={`mt-0.5 shrink-0 ${alert.level === "danger" ? "text-laal" : ""}`} size={22} aria-hidden />
              <p><strong>{formatDay(alert.date, lang, { weekday: "long" })}: </strong>{t(alert.text, alert.values)}</p>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-6 grid gap-x-8 gap-y-4 border-y border-line py-5 sm:grid-cols-3">
        <div><dt className="text-soft">{t("Right now")}</dt><dd className="font-display text-xl font-bold">{now.temp}°C</dd><dd>{t("Humidity {h}%, wind {w} km/h", { h: now.humidity, w: now.wind })}</dd></div>
        <div className="sm:col-span-2"><dt className="text-soft">{t("Good time to spray")}</dt>
          <dd className="font-display text-xl font-bold">{spray ? `${formatDay(spray.from.slice(0, 10), lang, { weekday: "long" })}, ${spray.from.slice(11)}–${spray.to.slice(11)}` : t("Not in the next two days")}</dd>
          <dd>{spray ? t("Calm, dry and not too hot. Spray only if you see pests or disease.") : t("Wind, rain or heat would waste the spray.")}</dd></div>
      </dl>
    </>
  );
}

function CropPrice() {
  const { t, lang, farm, place } = useApp();
  const feed = useMandi({ state: place?.state });
  const crop = cropById(farm?.crop ?? "wheat")!;
  const price = feed.data ? localPrice(crop, feed.data.records, place!.district) : null;
  const gap = price && crop.msp ? price.average - crop.msp.price : null;
  return (
    <section className="panel p-5">
      <h2>{t("{crop} price", { crop: t(crop.name) })}</h2>
      {feed.isPending ? <Loading /> : feed.isError ? <div className="mt-3"><Problem error={feed.error} retry={() => feed.refetch()} /></div> : price ? (
        <>
          <p className="mt-2 font-display text-2xl font-bold">{rupees(price.average)} <span className="font-sans text-base font-normal text-soft">{t("per quintal")}</span></p>
          <p>{price.inDistrict ? t("Average in {place}, {n} reports", { place: placeName(place!.district, lang), n: price.records.length }) : t("{place} has not reported today. Average of {n} reports in {state}.", { place: placeName(place!.district, lang), n: price.records.length, state: placeName(place!.state, lang) })}</p>
          {gap !== null && <p className={`mt-1 font-semibold ${gap >= 0 ? "text-khet" : "text-laal"}`}>{t(gap >= 0 ? "{r} above the support price" : "{r} below the support price", { r: rupees(Math.abs(gap)) })}</p>}
        </>
      ) : (
        <p className="mt-2">{t("No mandi in {state} has reported this crop today.", { state: placeName(place!.state, lang) })}{crop.msp && ` ${t("Support price for {season}: {r}", { season: MSP_SEASONS[crop.msp.season], r: rupees(crop.msp.price) })}`}</p>
      )}
      <Link to="/mandi" className="link mt-3 inline-flex min-h-[44px] items-center gap-1">{t("All mandi prices")} <ArrowUpRight size={18} aria-hidden /></Link>
    </section>
  );
}

export default function Home() {
  const { t, lang, place } = useApp();
  const [editing, setEditing] = useState(false);
  if (!place) return <Welcome />;
  return (
    <>
      <p className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <span className="font-semibold">{placeName(place.district, lang)}, {placeName(place.state, lang)}</span>
        <button className="link min-h-[44px]" onClick={() => setEditing(!editing)} aria-expanded={editing}>{t("Change place")}</button>
      </p>
      {editing && <div className="panel mb-5 p-5"><PlacePicker onDone={() => setEditing(false)} /></div>}
      <Today />
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <CropPrice />
        <section className="flex flex-col gap-3">
          <Link to="/ask" className="panel flex flex-1 items-center gap-4 p-5 hover:border-neel"><Mic size={34} className="shrink-0 text-neel" aria-hidden /><span><strong className="block font-display text-lg">{t("Ask a question")}</strong>{t("Speak or type in your language")}</span></Link>
          <Link to="/scan" className="panel flex flex-1 items-center gap-4 p-5 hover:border-neel"><ScanLine size={34} className="shrink-0 text-neel" aria-hidden /><span><strong className="block font-display text-lg">{t("Check a sick plant")}</strong>{t("Take a photo of the leaf")}</span></Link>
        </section>
      </div>
    </>
  );
}
