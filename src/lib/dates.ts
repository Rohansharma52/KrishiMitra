const DAY_MS = 86_400_000;

/** Today in India as YYYY-MM-DD, whatever the device's time zone is. */
export const today = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
export const addDays = (day: string, count: number) => new Date(toUtc(day) + count * DAY_MS).toISOString().slice(0, 10);

export function formatDay(day: string, lang: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Date(toUtc(day)).toLocaleDateString(`${lang}-IN`, { ...options, timeZone: "UTC" });
}
