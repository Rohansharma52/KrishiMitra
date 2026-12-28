import { CalendarDays, CloudSun, Github, House, Landmark, LayoutGrid, Linkedin, Mic, ScanLine, Sprout, Store, UserRound, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { LANGUAGES, type Lang } from "@/lib/i18n";
import { useApp } from "@/state/app";

const PAGES: [path: string, label: string, icon: LucideIcon][] = [
  ["/", "Today", House], ["/mandi", "Mandi", Store], ["/ask", "Ask", Mic], ["/scan", "Check crop", ScanLine],
  ["/farm", "My farm", Sprout], ["/weather", "Weather", CloudSun], ["/schemes", "Schemes", Landmark], ["/calendar", "Crop calendar", CalendarDays],
];
const GLASS = "border border-white/20 text-white shadow-[0_10px_40px_-12px_rgb(0_0_0/.55)] backdrop-blur-xl";

function LanguagePicker() {
  const { lang, setLang, t } = useApp();
  return (
    <select aria-label={t("Language")} value={lang} onChange={(event) => setLang(event.target.value as Lang)} className="min-h-[44px] cursor-pointer rounded-full bg-white/10 px-3 font-semibold text-white hover:bg-white/20 [&>option]:text-[#0a2622]">
      {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
    </select>
  );
}

function Mark() {
  return (
    <Link to="/" viewTransition className="flex w-fit shrink-0 items-center gap-2 rounded-full pr-2 text-lg font-extrabold leading-none">
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="20" className="fill-sarson" />
        <path d="M7 30c4.500-5 8.500-7.500 13-7.500S28.500 25 33 30M20 22V9.500m0 7c-4.600 0-7-2.300-7-6.300 4.600 0 7 2.300 7 6.300Zm0-1.700c0-4 2.300-6.300 7-6.300 0 4-2.400 6.300-7 6.300Z" fill="none" stroke="#0a2622" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span lang="hi">कृषि मित्र</span>
    </Link>
  );
}

function AccountLink() {
  const { user, config, t } = useApp();
  const name = user?.name || user?.phone || user?.email;
  const label = config.accounts ? t("Sign in") : t("Settings");
  return (
    <Link to={user || !config.accounts ? "/account" : "/sign-in"} viewTransition aria-label={name ? t("Account") : label} className="flex min-h-[44px] max-w-[11rem] items-center gap-2 rounded-full bg-sarson px-3 font-semibold text-on-sarson hover:brightness-110 sm:px-4">
      <UserRound size={20} aria-hidden /> <span className="hidden truncate sm:inline">{name ?? label}</span>
    </Link>
  );
}

function Footer() {
  const { t } = useApp();
  return (
    <footer className="no-print mt-20 bg-[#0a2622] px-4 pb-36 pt-14 text-white lg:pb-14">
      <div className="mx-auto grid max-w-[70rem] gap-10 md:grid-cols-[1.3fr_1fr]">
        <div>
          <Mark />
          <p className="mt-4 max-w-[46ch] text-white/75">{t("Weather from Open-Meteo, mandi prices from data.gov.in, support prices from the Government of India, district names from TheMapsDaily. Advice is an estimate, so look at your field before you act.")}</p>
          <p className="mt-3 text-white/75">{t("This is an independent project, not a government website.")}</p>
        </div>
        <div className="md:text-right">
          <p className="text-white/75">{t("Developer")}</p>
          <p className="text-2xl font-extrabold">Rohan Sharma</p>
          <p className="mt-4 flex flex-wrap gap-3 md:justify-end">
            <a className="btn btn-glass px-4" href="https://github.com/Rohansharma52" target="_blank" rel="noreferrer me"><Github size={20} aria-hidden /> GitHub</a>
            <a className="btn btn-glass px-4" href="https://www.linkedin.com/in/rohan-sharma-profile/" target="_blank" rel="noreferrer me"><Linkedin size={20} aria-hidden /> LinkedIn</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); scrollTo({ top: 0, behavior: "instant" }); }, [pathname]);
  const tab = (active: boolean) => `flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[0.8125rem] leading-tight ${active ? "font-semibold text-sarson" : "text-white/80"}`;
  const dockLink = ([path, label, Icon]: (typeof PAGES)[number]) => (
    <NavLink key={path} to={path} end viewTransition className={({ isActive }) => tab(isActive && !open)}><Icon size={22} aria-hidden /> <span className="max-w-full truncate">{t(label)}</span></NavLink>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-surface focus:p-3 focus:text-ink">{t("Skip to content")}</a>
      <div className="no-print fixed inset-x-0 top-3 z-50 px-3">
        <div className={`mx-auto flex max-w-[76rem] items-center justify-between gap-2 rounded-full bg-[#0a2622]/75 p-1.5 ${GLASS}`}>
          <Mark />
          <nav className="hidden min-w-0 items-center overflow-x-auto rounded-full text-[0.9375rem] [scrollbar-width:none] lg:flex" aria-label={t("Main menu")}>
            {PAGES.map(([path, label]) => <NavLink key={path} to={path} end={path === "/"} viewTransition className={({ isActive }) => `whitespace-nowrap rounded-full px-2 py-2.5 xl:px-2.5 min-[1400px]:px-3.5 ${isActive ? "bg-white font-semibold text-[#0a2622]" : "hover:bg-white/15"}`}>{t(label)}</NavLink>)}
          </nav>
          <div className="flex items-center gap-1.5"><LanguagePicker /><AccountLink /></div>
        </div>
      </div>

      <main id="main" className="page flex-1 content-start">{children}</main>
      <Footer />

      <div className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 lg:hidden">
        {open && (
          <ul id="more-pages" className={`mb-2 grid grid-cols-2 gap-2 rounded-lg bg-[#0a2622]/95 p-3 ${GLASS}`}>
            {PAGES.slice(4).map(([path, label, Icon]) => <li key={path}><Link to={path} viewTransition className="flex min-h-[60px] items-center gap-3 rounded bg-white/10 px-4 font-semibold"><Icon size={22} className="shrink-0 text-sarson" aria-hidden /> {t(label)}</Link></li>)}
          </ul>
        )}
        <nav className={`flex items-center rounded-full bg-[#0a2622]/90 px-2 ${GLASS}`} aria-label={t("Main menu")}>
          {PAGES.slice(0, 2).map(dockLink)}
          <Link to="/ask" viewTransition className="flex flex-1 justify-center rounded-full" aria-label={t("Ask")}><span className="-mt-6 grid h-16 w-16 place-items-center rounded-full border-4 border-[#0a2622] bg-sarson text-on-sarson"><Mic size={28} aria-hidden /></span></Link>
          {dockLink(PAGES[3])}
          <button className={tab(open)} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="more-pages">{open ? <X size={22} aria-hidden /> : <LayoutGrid size={22} aria-hidden />} {t("More")}</button>
        </nav>
      </div>
    </div>
  );
}
