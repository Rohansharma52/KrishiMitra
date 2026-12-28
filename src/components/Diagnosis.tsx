import { Listen } from "@/components/ui";
import { useApp } from "@/state/app";

export interface DiagnosisResult {
  status: "not_a_plant" | "unclear" | "healthy" | "problem";
  crop: string; name: string; cause: string;
  severity: "none" | "low" | "medium" | "high";
  certainty: "low" | "medium" | "high";
  summary: string; signs: string[]; actions: string[]; prevention: string[];
}

export function Diagnosis({ result }: { result: DiagnosisResult }) {
  const { t } = useApp();
  if (result.status === "not_a_plant" || result.status === "unclear") {
    return <section className="rounded border-2 border-sarson bg-surface p-5"><h2>{result.status === "unclear" ? t("The photo is not clear enough") : t("No plant found in this photo")}</h2><p className="mt-2">{result.summary}</p></section>;
  }
  const healthy = result.status === "healthy";
  const list = (title: string, items: string[], ordered = false) => {
    if (!items.length) return null;
    const List = ordered ? "ol" : "ul";
    return <div><h3>{t(title)}</h3><List className={`mt-1 space-y-1 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}>{items.map((item) => <li key={item}>{item}</li>)}</List></div>;
  };
  return (
    <section className="panel overflow-hidden">
      <div className={`border-b-8 p-5 ${healthy ? "border-khet" : result.severity === "high" ? "border-laal" : "border-sarson"}`}>
        <p className="text-soft">{result.crop}</p>
        <h2 className="text-2xl">{healthy ? t("Looks healthy") : result.name}</h2>
        <p className="mt-2 max-w-prose">{result.summary}</p>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2">
          {!healthy && <div><dt className="text-soft">{t("How serious")}</dt><dd className="font-semibold">{t({ none: "Not serious", low: "Mild", medium: "Moderate", high: "Severe" }[result.severity])}</dd></div>}
          <div><dt className="text-soft">{t("How sure the AI is")}</dt><dd className="font-semibold">{t({ low: "Not sure", medium: "Fairly sure", high: "Sure" }[result.certainty])}</dd></div>
        </dl>
      </div>
      <div className="space-y-5 p-5">
        {list("What to do", result.actions, true)}
        {list("Signs in the photo", result.signs)}
        {list("Next season", result.prevention)}
        <p className="rounded bg-sunk p-4">{t("A photo cannot confirm a disease. Show the plant to your Krishi Vigyan Kendra or call the Kisan Call Centre before buying medicine.")} <a className="link whitespace-nowrap" href="tel:18001801551">1800-180-1551</a></p>
        <Listen text={[result.name, result.summary, ...result.actions].join(". ")} className="btn btn-plain" />
      </div>
    </section>
  );
}
