import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Diagnosis } from "@/components/Diagnosis";
import { useWords, type SavedScan } from "@/lib/diagnosis";
import { Stage } from "@/components/Stage";
import { Choices, Field, Loading, Problem } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { LANGUAGES } from "@/lib/i18n";
import { useApp, type User } from "@/state/app";

function Profile({ user }: { user: User }) {
  const { t, lang, place, refreshUser } = useApp();
  const [name, setName] = useState(user.name);
  const [village, setVillage] = useState(user.village);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/auth/me", { method: "PATCH", body: { name, village, lang, ...(place ? { state: place.state, district: place.district } : {}) } });
      await refreshUser();
      toast.success(t("Profile saved"));
    } catch (error) { toast.error(t(errorText(error))); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-4 sm:grid-cols-2">
      <Field label={t("Your name")}><input className="field" autoComplete="name" maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label={t("Village")}><input className="field" maxLength={80} value={village} onChange={(event) => setVillage(event.target.value)} /></Field>
      <button className="btn btn-primary sm:justify-self-start" disabled={busy}>{busy ? t("Saving") : t("Save profile")}</button>
    </form>
  );
}

function History() {
  const { t, lang, user } = useApp();
  const client = useQueryClient();
  const words = useWords();
  const key = ["history", user?.id];
  const history = useQuery({ queryKey: key, queryFn: () => api<{ messages: unknown[]; scans: { id: string; result: SavedScan; at: string }[] }>("/api/history") });
  if (history.isPending) return <Loading />;
  if (history.isError) return <Problem error={history.error} retry={() => history.refetch()} />;
  const { scans, messages } = history.data;
  const clear = async () => {
    if (!confirm(t("Delete your saved questions and crop checks?"))) return;
    try { client.setQueryData(key, await api("/api/history", { method: "DELETE" })); toast.success(t("History deleted")); } catch (error) { toast.error(t(errorText(error))); }
  };
  return (
    <>
      {scans.length === 0 ? <p>{t("Photos you check while signed in are listed here with their results.")} <Link className="link" to="/scan">{t("Check a sick plant")}</Link></p>
        : <ul className="border-t border-line">{scans.map((scan) => ({ ...scan, words: words(scan.result) })).map((scan) => <li key={scan.id}><details className="border-b border-line"><summary className="py-3"><strong>{scan.words.status === "healthy" ? t("Looks healthy") : scan.words.name}</strong>, {scan.words.crop} <span className="text-soft">{new Date(scan.at).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "long" })}</span></summary><div className="pb-4"><Diagnosis scan={scan.result} /></div></details></li>)}</ul>}
      {(scans.length > 0 || messages.length > 0) && <button className="btn btn-plain mt-4" onClick={() => void clear()}>{t("Delete history")}</button>}
    </>
  );
}

export default function Account() {
  const { t, lang, setLang, theme, setTheme, motion, setMotion, user, ready, config, signOut, refreshUser } = useApp();
  if (!ready) return <Loading />;
  const leave = async () => { try { await signOut(); } catch (error) { toast.error(t(errorText(error))); } };
  const remove = async () => {
    if (!confirm(t("Delete your account, farm and history for good? This cannot be undone."))) return;
    try { await api("/api/auth/me", { method: "DELETE" }); await signOut(); await refreshUser(); toast.success(t("Account deleted")); } catch (error) { toast.error(t(errorText(error))); }
  };
  return (
    <>
      <Stage scene="field" input={{ hour: 17.6 }} title={user ? user.name || t("Account") : t("Settings")} lead={user ? user.phone ? `+91 ${user.phone}` : user.email : config.accounts ? t("Your farm is saved only on this phone until you sign in.") : t("Your farm is saved on this phone.")} />
      <div className="space-y-10">
      {user ? <section><h2 className="mb-3">{t("Profile")}</h2><Profile key={user.id} user={user} /></section> : config.accounts && <Link to="/sign-in" className="btn btn-primary">{t("Sign in")}</Link>}
      {user && <section><h2 className="mb-3">{t("Crop checks")}</h2><History /></section>}
      <section className="space-y-5"><h2>{t("Settings")}</h2>
        <Choices label={t("Language")} value={lang} options={LANGUAGES} onChange={setLang} />
        <Choices label={t("Colours")} value={theme} options={[["system", t("Same as phone")], ["light", t("Light")], ["dark", t("Dark")]]} onChange={setTheme} />
        <Choices label={t("Moving backgrounds")} value={motion} options={[["on", t("On")], ["off", t("Off")]]} onChange={setMotion} />
      </section>
      {user && <section className="flex flex-wrap gap-3 border-t border-line pt-6"><button className="btn btn-plain" onClick={() => void leave()}>{t("Sign out")}</button><button className="btn text-laal hover:bg-sunk" onClick={() => void remove()}>{t("Delete account")}</button></section>}
      </div>
    </>
  );
}
