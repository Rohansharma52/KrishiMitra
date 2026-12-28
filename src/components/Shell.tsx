import { Bot, CalendarDays, CloudSun, House, Landmark, LayoutGrid, ScanLine, Sprout, Store, UserRound, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { LANGUAGES, type Lang } from "@/lib/i18n";
import { useApp } from "@/state/app";

const PAGES: [path: string, label: string, icon: LucideIcon][] = [
  ["/", "Today", House],
  ["/ask", "Ask", Bot],
  ["/scan", "Check crop", ScanLine],
  ["/mandi", "Mandi", Store],
  ["/farm", "My farm", Sprout],
  ["/weather", "Weather", CloudSun],
  ["/schemes", "Schemes", Landmark],
  ["/calendar", "Crop calendar", CalendarDays],
];

function LanguagePicker() {
  const { lang, setLang, t } = useApp();
  return (
    <select aria-label={t("Language")} value={lang} onChange={(event) => setLang(event.target.value as Lang)} className="min-h-[44px] rounded border-2 border-line bg-surface px-2 font-semibold">
      {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
    </select>
  );
}

function Mark() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold leading-none">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <rect width="34" height="34" rx="8" className="fill-sarson" />
        <path d="M5 27c4-5 8-7.500 12-7.500S25 22 29 27M9 29c2.500-3.200 5-5 8-5s5.500 1.800 8 5M17 19.500V8m0 6c-4 0-6-2-6-5.500 4 0 6 2 6 5.500Zm0-1.500c0-3.500 2-5.500 6-5.500 0 3.500-2 5.500-6 5.500Z" fill="none" stroke="#182044" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span lang="hi">कृषि मित्र</span>
    </Link>
  );
}

function AccountLink() {
  const { user, config, t } = useApp();
  const name = user?.name || user?.phone || user?.email;
  return (
    <Link to={user || !config.accounts ? "/account" : "/sign-in"} className="btn btn-plain max-w-[12rem] px-3" aria-label={name ? t("Account") : undefined}>
      <UserRound size={20} aria-hidden /> <span className="hidden truncate sm:inline">{name ?? (config.accounts ? t("Sign in") : t("Settings"))}</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => { setOpen(false); scrollTo(0, 0); }, [pathname]);

  const tab = "flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-sm";
  return (
    <div className="mx-auto min-h-dvh max-w-6xl lg:grid lg:grid-cols-[13.5rem_1fr] lg:gap-10 lg:px-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-surface focus:p-3">{t("Skip to content")}</a>
      <nav className="no-print sticky top-0 hidden h-dvh flex-col gap-1 py-6 lg:flex" aria-label={t("Main menu")}>
        <div className="mb-6 px-3"><Mark /></div>
        {PAGES.map(([path, label, Icon]) => (
          <NavLink key={path} to={path} end={path === "/"} className={({ isActive }) => `flex min-h-[46px] items-center gap-3 rounded px-3 ${isActive ? "bg-neel font-semibold text-on-neel" : "hover:bg-sunk"}`}>
            <Icon size={21} aria-hidden /> {t(label)}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0">
        <header className="no-print flex items-center justify-between gap-3 px-4 py-3 lg:justify-end lg:px-0 lg:py-5">
          <div className="lg:hidden"><Mark /></div>
          <div className="flex items-center gap-2"><LanguagePicker /><AccountLink /></div>
        </header>
        <main id="main" ref={main} className="px-4 pb-28 pt-2 lg:px-0 lg:pb-16">{children}</main>
      </div>

      {open && (
        <div className="no-print fixed inset-x-0 bottom-[61px] z-30 border-t border-line bg-surface p-4 lg:hidden" id="more-pages">
          <ul className="grid grid-cols-2 gap-2">
            {PAGES.slice(4).map(([path, label, Icon]) => (
              <li key={path}><Link to={path} className="flex min-h-[56px] items-center gap-3 rounded bg-sunk px-4 font-semibold"><Icon size={22} aria-hidden /> {t(label)}</Link></li>
            ))}
          </ul>
        </div>
      )}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label={t("Main menu")}>
        {PAGES.slice(0, 4).map(([path, label, Icon]) => (
          <NavLink key={path} to={path} end={path === "/"} className={({ isActive }) => `${tab} ${isActive && !open ? "font-semibold text-neel shadow-[inset_0_3px_0_rgb(var(--neel))]" : "text-soft"}`}>
            <Icon size={23} aria-hidden /> {t(label)}
          </NavLink>
        ))}
        <button className={`${tab} ${open ? "font-semibold text-neel" : "text-soft"}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="more-pages">
          {open ? <X size={23} aria-hidden /> : <LayoutGrid size={23} aria-hidden />} {t("More")}
        </button>
      </nav>
    </div>
  );
}
