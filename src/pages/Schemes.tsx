import { useMutation } from "@tanstack/react-query";
import { ChevronDown, ExternalLink, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { StateSelect } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Field, Listen, Problem } from "@/components/ui";
import { SCHEMES, SCHEMES_CHECKED } from "@/data/schemes";
import { api } from "@/lib/api";
import { formatDay, today } from "@/lib/dates";
import { schemesAreOld } from "@/lib/facts";
import { fit, type Fit } from "@/lib/eligibility";
import { useApp } from "@/state/app";

interface Found { schemes: { name: string; benefit: string; eligibility: string; apply: string; link: string }[]; sources: { title: string; url: string }[]; checkedOn: string }

const VERDICTS = { likely: ["You may qualify", "bg-khet text-surface"], ask: ["Ask first", "bg-sarson text-on-sarson"], unlikely: ["Probably not for you", "bg-sunk text-ink"] } as const;

function Entry({ name, benefit, who, how, link, phone, fits }: { name: string; benefit: string; who: string; how: string; link?: string; phone?: string; fits?: Fit | null }) {
  const { t } = useApp();
  return (
    <details className="group border-b border-line">
      <summary className="list-none py-4 [&::-webkit-details-marker]:hidden"><span className="flex items-start justify-between gap-4"><span className="min-w-0"><strong className="font-display text-lg">{name}</strong><span className="block max-w-prose">{benefit}</span>{fits && <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"><span className={`choice rounded-full px-3 pb-0.5 text-sm font-semibold ${VERDICTS[fits.verdict][1]}`}>{t(VERDICTS[fits.verdict][0])}</span><span className="text-sm">{t(fits.reason, fits.values)}</span></span>}</span><ChevronDown className="mt-1 shrink-0 transition-transform duration-300 group-open:rotate-180" size={24} aria-hidden /></span></summary>
      <div className="max-w-prose space-y-3 pb-5">
        {who && <p><strong className="block">{t("Who can apply")}</strong>{who}</p>}
        {how && <p><strong className="block">{t("How to apply")}</strong>{how}</p>}
        <div className="flex flex-wrap gap-2">
          {link && <a className="btn btn-primary" href={link} target="_blank" rel="noreferrer">{t("Official site")} <ExternalLink size={18} aria-hidden /></a>}
          {phone && <a className="btn btn-plain" href={`tel:${phone.replace(/-/g, "")}`}><Phone size={18} aria-hidden /> {phone}</a>}
          <Listen text={[name, benefit, who, how].join(". ")} />
        </div>
      </div>
    </details>
  );
}

/** The government's own list. Union territories are named differently there, so they open its front page. */
const officialList = (state: string) =>
  /islands|nicobar|dadra|daman|ladakh|lakshadweep|puducherry|chandigarh/i.test(state) || !state ? "https://www.myscheme.gov.in/" : `https://www.myscheme.gov.in/search/state/${encodeURIComponent(state)}`;

export default function Schemes() {
  const { t, lang, place, farm, user, config } = useApp();
  const farmer = user?.profile ?? null;
  const ranked = SCHEMES.map((scheme) => ({ scheme, fits: farmer && fit(scheme.id, farmer, new Date().getFullYear()) }))
    .sort((a, b) => (a.fits && b.fits ? ["likely", "ask", "unlikely"].indexOf(a.fits.verdict) - ["likely", "ask", "unlikely"].indexOf(b.fits.verdict) : 0));
  const [form, setForm] = useState({ state: place?.state ?? "", category: farmer?.category || "General", farmerType: farmer?.farming ?? "Crops", landAcres: String(farmer?.landAcres ?? farm?.acres ?? ""), need: "" });
  const find = useMutation({ mutationFn: () => api<Found>("/api/ai/schemes", { body: { ...form, landAcres: Number(form.landAcres) || 0, lang } }) });
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));
  const select = (key: "category" | "farmerType", options: string[]) => <select className="field" value={form[key]} onChange={(event) => set({ [key]: event.target.value })}>{options.map((option) => <option key={option} value={option}>{t(option)}</option>)}</select>;
  return (
    <>
      <Stage scene="village" title={t("Government schemes")} lead={t("Applying is free or costs a small fee at a service centre. Never pay anyone who promises approval.")} />
      <section>
        <h2>{t("Central schemes")}</h2>
        <p className="mb-2 text-sm text-soft">{t("Checked on {date}. Rules change, so confirm on the official site.", { date: formatDay(SCHEMES_CHECKED, lang, { day: "numeric", month: "long", year: "numeric" }) })}</p>
        {schemesAreOld(today()) && <p className="mb-2 font-semibold">{t("This information is more than six months old. Confirm it on the official site first.")}</p>}
        {farmer ? <p className="mb-4 max-w-prose rounded bg-sunk p-4">{t("Sorted with your details. This is a first check of the main rules. The office decides.")} <Link className="link" to="/register">{t("Edit my details")}</Link></p> : <p className="mb-4 max-w-prose rounded bg-sunk p-4">{t("Add your details to see which schemes may fit you.")} <Link className="link" to={user ? "/register" : "/sign-in"}>{user ? t("Add my details") : t("Sign in")}</Link></p>}
        <div className="border-t border-line">{ranked.map(({ scheme, fits }) => <Entry key={scheme.id} fits={fits} name={lang === "hi" ? scheme.hi : scheme.name} benefit={t(scheme.benefit)} who={t(scheme.who)} how={t(scheme.how)} link={scheme.link} phone={scheme.phone} />)}</div>
      </section>
      <section className="panel mt-10 p-5">
        <h2>{t("Find schemes from your state")}</h2>
        {!config.search && <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label={t("State")}><StateSelect value={form.state} onChange={(state) => set({ state })} /></Field>
          <a className="btn btn-primary" href={officialList(form.state)} target="_blank" rel="noreferrer">{t("Open the government's list")} <ExternalLink size={18} aria-hidden /></a>
          <p className="max-w-prose text-soft sm:col-span-2">{t("Opens myScheme, the government's own site, at the schemes of your state.")}</p>
        </div>}
        {config.search && <>
        <p className="mb-4 max-w-prose text-soft">{t("AI searches the web and shows its sources. Read the official page before you apply.")}</p>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event: FormEvent) => { event.preventDefault(); find.mutate(); }}>
          <Field label={t("State")}><StateSelect value={form.state} onChange={(state) => set({ state })} /></Field>
          <Field label={t("Land in acres")}><input className="field" type="number" min="0" step="any" inputMode="decimal" value={form.landAcres} onChange={(event) => set({ landAcres: event.target.value })} /></Field>
          <Field label={t("Category")}>{select("category", ["General", "OBC", "SC", "ST", "Women", "BPL"])}</Field>
          <Field label={t("Type of farming")}>{select("farmerType", ["Crops", "Fruit and vegetables", "Dairy and livestock", "Fisheries", "Organic farming"])}</Field>
          <div className="sm:col-span-2"><Field label={t("What do you need help with?")} hint={t("For example a tractor, fencing or a pump. You can leave this empty.")}><input className="field" maxLength={200} value={form.need} onChange={(event) => set({ need: event.target.value })} /></Field></div>
          <button className="btn btn-primary sm:justify-self-start" disabled={find.isPending || !form.state}>{find.isPending ? t("Searching official pages") : t("Find schemes")}</button>
        </form>
        <p className="mt-4"><a className="link" href={officialList(form.state)} target="_blank" rel="noreferrer">{t("See all schemes on myScheme, the government's own list")}</a></p>
        <div className="mt-5" aria-live="polite">
          {find.isError && <Problem error={find.error} retry={() => find.mutate()} />}
          {find.data && (find.data.schemes.length === 0 ? <p>{t("No open scheme could be confirmed. Ask your block agriculture office.")}</p> : (
            <><div className="border-t border-line">{find.data.schemes.map((scheme) => <Entry key={scheme.name} name={scheme.name} benefit={scheme.benefit} who={scheme.eligibility} how={scheme.apply} link={scheme.link} />)}</div>
              <p className="mt-4 text-sm"><strong>{t("Sources")}: </strong>{find.data.sources.map((source, index) => <span key={source.url}>{index > 0 && ", "}<a className="link" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></span>)}</p></>
          ))}
        </div>
        </>}
      </section>
    </>
  );
}
