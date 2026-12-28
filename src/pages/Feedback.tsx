import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Stage } from "@/components/Stage";
import { Choices, Field } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useApp } from "@/state/app";

interface Notes {
  totals: { about: string; yes: number; no: number; farmers: number }[];
  notes: { about: string; subject: string; good: boolean | null; text: string; lang: string; at: string }[];
}
const TOPICS = [["app", "Using the app"], ["advice", "Advice and prices"], ["scan", "Crop check"], ["words", "A wrong or hard word"]] as const;

/** What farmers wrote. The server shows it only to the owner, so for everybody else nothing appears. */
function Inbox() {
  const { user } = useApp();
  const inbox = useQuery({ queryKey: ["feedback", user?.id], queryFn: () => api<Notes>("/api/feedback"), enabled: Boolean(user), retry: false });
  if (!inbox.data) return null;
  const { totals, notes } = inbox.data;
  return (
    <section className="mt-12" lang="en">
      <h2>What farmers said</h2>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left">
        <thead className="border-b-2 border-ink/70"><tr>{["About", "Helped", "Did not", "Signed-in farmers"].map((head) => <th key={head} className="py-2 pr-4">{head}</th>)}</tr></thead>
        <tbody>{totals.map((row) => <tr key={row.about} className="border-b border-line"><td className="py-2 pr-4 font-semibold">{row.about}</td><td>{row.yes}</td><td>{row.no}</td><td>{row.farmers}</td></tr>)}</tbody>
      </table></div>
      <ul className="mt-6 border-t border-line">{notes.map((note, index) => <li key={index} className="border-b border-line py-3"><p className="text-sm text-soft">{new Date(note.at).toLocaleString("en-IN")}, {note.about}, {note.lang}{note.good === false && ", did not help"}</p>{note.subject && <p className="break-words font-semibold">{note.subject}</p>}<p className="break-words">{note.text}</p></li>)}</ul>
    </section>
  );
}

export default function Feedback() {
  const { t, lang } = useApp();
  const [about, setAbout] = useState<(typeof TOPICS)[number][0]>("app");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [good, setGood] = useState<"yes" | "no" | "">("");
  const [state, setState] = useState<"form" | "sending" | "done">("form");
  const [problem, setProblem] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    setProblem("");
    try {
      await api("/api/feedback", { body: { about, subject: about === "words" ? subject : "", text, good: about === "words" || !good ? null : good === "yes", lang } });
      setState("done");
    } catch (error) { setProblem(errorText(error)); setState("form"); }
  };
  return (
    <>
      <Stage scene="voice" short title={t("Tell us what you think")} lead={t("Good or bad, in your own words. The developer reads every message.")} />
      {state === "done" ? <p role="status" className="py-6 text-lg font-semibold text-khet">{t("Thank you. This makes Krishi Mitra better.")}</p> : (
        <form onSubmit={submit} className="panel max-w-2xl space-y-6 p-5 sm:p-8">
          <Choices label={t("What is it about?")} value={about} options={TOPICS.map(([key, name]) => [key, t(name)] as const)} onChange={setAbout} />
          {about === "words"
            ? <Field label={t("Which word or sentence?")}><input className="field" required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} /></Field>
            : <Choices label={t("Would you use Krishi Mitra again?")} value={good} options={[["yes", t("Yes")], ["no", t("No")]]} onChange={setGood} />}
          <Field label={about === "words" ? t("What should it say?") : t("Your words")}><textarea className="field min-h-[8rem] py-3" required minLength={2} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} /></Field>
          <p className="text-sm text-soft">{t("Please do not write phone numbers, Aadhaar or bank details here.")}</p>
          {problem && <p className="font-semibold text-laal" role="alert">{t(problem)}</p>}
          <button className="btn btn-primary" disabled={state === "sending"}>{state === "sending" ? t("Please wait") : t("Send")}</button>
        </form>
      )}
      <Inbox />
    </>
  );
}
