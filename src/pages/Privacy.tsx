import { Link } from "react-router-dom";
import { Stage } from "@/components/Stage";
import { useApp } from "@/state/app";

/** Says what the code does. Change this page whenever stored or shared data changes. */
export default function Privacy() {
  const { t } = useApp();
  const parts = [
    [t("Without an account"), [
      t("Your farm, language and place are kept on your phone only."),
      t("Your location is used only if you allow it. It is rounded to about one kilometre before it is used."),
    ]],
    [t("With an account"), [
      t("We keep your email or phone number, your name, your place, and the farm and family details you choose to fill in. They are used to sign you in, give advice and show schemes."),
      t("If you continue with Google, we receive only your name, email address and basic profile. We keep your name and email. We cannot see your Gmail, contacts or files."),
      t("Your questions and the results of crop checks are saved so that you can see them again. Your photos are not saved."),
      t("One cookie keeps you signed in for 30 days. Another counts how many AI answers were used today."),
    ]],
    [t("Who else receives something"), [
      t("Google's Gemini AI receives your questions. It receives a photo only when your phone cannot check the leaf itself. Google may use them to improve its products, so do not send private details."),
      t("Open-Meteo and BigDataCloud receive the rounded place, to give the weather and the name of your district."),
      t("Vercel runs this website, Neon keeps the accounts and Gmail sends the sign-in code."),
      t("We do not sell your details and there are no advertisements."),
    ]],
    [t("How long it is kept"), [
      t("Account details stay until you delete your account. Sign-in codes are removed after about a day and usage counts after about a week."),
      t("You can delete your history or your whole account in Settings at any time. Feedback sent without signing in is not linked to you."),
    ]],
  ] as const;
  return (
    <>
      <Stage scene="village" short title={t("Your privacy")} lead={t("What Krishi Mitra keeps, why, and how to remove it.")} />
      <div className="max-w-[68ch] space-y-10">
        {parts.map(([title, lines]) => (
          <section key={title}>
            <h2>{title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
        ))}
        <section>
          <h2>{t("Questions about your details")}</h2>
          <p className="mt-3">{t("Krishi Mitra is made by Rohan Sharma, a student in India. Write to him from the feedback page.")}</p>
          <p className="mt-4"><Link to="/feedback" viewTransition className="btn btn-plain">{t("Tell us what you think")}</Link></p>
        </section>
        <p className="text-sm text-soft">{t("Last changed on 28 December 2026")}</p>
      </div>
    </>
  );
}
