import { Listen } from "@/components/ui";
import { Useful } from "@/components/Useful";
import model from "@/data/leafModel.json";
import { useWords, type SavedScan } from "@/lib/diagnosis";
import { useApp } from "@/state/app";

export function Diagnosis({ scan }: { scan: SavedScan }) {
  const { t } = useApp();
  const result = useWords()(scan);
  const phone = "by" in scan ? scan : null;
  if (result.status === "not_a_plant" || result.status === "unclear") {
    return <section className="rounded border-2 border-sarson bg-surface p-5"><h2>{result.status === "unclear" ? t("The photo is not clear enough") : t("No plant found in this photo")}</h2><p className="mt-2">{result.summary}</p></section>;
  }
  const healthy = result.status === "healthy";
  const list = (title: string, items: string[], ordered = false) => {
    if (!items.length) return null;
    const List = ordered ? "ol" : "ul";
    return <div><h3>{title}</h3><List className={`mt-1 space-y-1 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}>{items.map((item) => <li key={item}>{item}</li>)}</List></div>;
  };
  const alternatives = result.alternatives ?? [];
  return (
    <section className="panel overflow-hidden">
      <div className={`border-b-8 p-5 ${healthy ? "border-khet" : result.severity === "high" ? "border-laal" : "border-sarson"}`}>
        <p className="text-soft">{result.crop}</p>
        <h2 className="text-2xl">{healthy ? t("Looks healthy") : result.certainty === "low" ? t("Possibly: {name}", { name: result.name }) : result.name}</h2>
        <p className="mt-2 max-w-prose">{result.summary}</p>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2">
          {!healthy && <div><dt className="text-soft">{t("How serious")}</dt><dd className="font-semibold">{t({ none: "Not serious", low: "Mild", medium: "Moderate", high: "Severe" }[result.severity])}</dd></div>}
          <div><dt className="text-soft">{t("How sure the AI is")}</dt><dd className="font-semibold">{t({ low: "Not sure", medium: "Fairly sure", high: "Sure" }[result.certainty])}</dd></div>
          <div><dt className="text-soft">{t("Checked by")}</dt><dd className="font-semibold">{phone ? t("Krishi Mitra's own model, on this phone") : t("Google's AI")}</dd></div>
        </dl>
      </div>
      <div className="space-y-5 p-5">
        {alternatives.length > 0 && (
          <div className="rounded border-2 border-line p-4">
            <h3>{t("It could also be")}</h3>
            <dl className="mt-1 space-y-3">{alternatives.map((item) => <div key={item.name}><dt className="font-semibold">{item.name}</dt><dd className="text-soft">{item.tell}</dd></div>)}</dl>
          </div>
        )}
        {list(phone ? t("Check this on the plant") : t("Signs in the photo"), result.signs)}
        {list(t("What to do"), result.actions, true)}
        {list(t("Next season"), result.prevention)}
        <p className="rounded bg-sunk p-4">{t("A photo cannot confirm a disease. Show the plant to your Krishi Vigyan Kendra or call the Kisan Call Centre before buying medicine.")} <a className="link whitespace-nowrap" href="tel:18001801551">1800-180-1551</a></p>
        {phone?.sure && <p className="text-sm text-soft">{t("In tests on field photos this model had never seen, answers like this were right {n} times out of 100.", { n: model.tests[phone.crop] ?? 0 })}</p>}
        <Useful about="scan" subject={phone ? phone.guesses[0].id : `${result.crop}: ${result.name}`} question={t("Was this check right?")} />
        <Listen text={[result.name, result.summary, ...result.actions].join(". ")} className="btn btn-plain" />
      </div>
    </section>
  );
}
