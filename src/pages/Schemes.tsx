import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { StateSelect } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Field, Listen, Problem } from "@/components/ui";
import { SCHEMES, SCHEMES_CHECKED } from "@/data/schemes";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { useApp } from "@/state/app";

interface Found { schemes: { name: string; benefit: string; eligibility: string; apply: string; link: string }[]; sources: { title: string; url: string }[]; checkedOn: string }

function Entry({ name, benefit, who, how, link, phone }: { name: string; benefit: string; who: string; how: string; link?: string; phone?: string }) {
  const { t } = useApp();
  return (
    <details className="group border-b border-line">
      <summary className="list-none py-4 [&::-webkit-details-marker]:hidden"><strong className="font-display text-lg">{name}</strong><span className="block max-w-prose">{benefit}</span></summary>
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
  const { t, lang, place, farm } = useApp();
  const [form, setForm] = useState({ state: place?.state ?? "", category: "General", farmerType: "Crops", landAcres: String(farm?.acres ?? ""), need: "" });
  const find = useMutation({ mutationFn: () => api<Found>("/api/ai/schemes", { body: { ...form, landAcres: Number(form.landAcres) || 0, lang } }) });
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));
  const select = (key: "category" | "farmerType", options: string[]) => <select className="field" value={form[key]} onChange={(event) => set({ [key]: event.target.value })}>{options.map((option) => <option key={option} value={option}>{t(option)}</option>)}</select>;
  return (
    <>
      <Stage scene="village" title={t("Government schemes")} lead={t("Applying is free or costs a small fee at a service centre. Never pay anyone who promises approval.")} />
      <section>
        <h2>{t("Central schemes")}</h2>
        <p className="mb-2 text-sm text-soft">{t("Checked on {date}. Rules change, so confirm on the official site.", { date: formatDay(SCHEMES_CHECKED, lang, { day: "numeric", month: "long", year: "numeric" }) })}</p>
        <div className="border-t border-line">{SCHEMES.map((scheme) => <Entry key={scheme.id} name={lang === "hi" ? scheme.hi : scheme.name} benefit={t(scheme.benefit)} who={t(scheme.who)} how={t(scheme.how)} link={scheme.link} phone={scheme.phone} />)}</div>
      </section>
      <section className="panel mt-10 p-5">
        <h2>{t("Find schemes from your state")}</h2>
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
      </section>
    </>
  );
}
