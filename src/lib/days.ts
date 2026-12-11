// Calendar days as YYYY-MM-DD, weeks from Monday, as Silo's apps have them.
const two = (n: number) => `${n}`.padStart(2, '0');
const at = (day: string) => new Date(`${day}T00:00Z`);
export const today = (now = new Date()) => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
export const plus = (day: string, n: number) => new Date(at(day).getTime() + n * 864e5).toISOString().slice(0, 10);
export const monday = (day: string) => plus(day, -((at(day).getUTCDay() + 6) % 7));
export const week = (day: string) => Array.from({ length: 7 }, (_, k) => plus(monday(day), k));
export const month = (day: string) => `${day.slice(0, 7)}-01`;
export const nextMonth = (day: string, n: number) => {
  const d = at(month(day));
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)).toISOString().slice(0, 10);
};
/** A month's page: six weeks from the one it starts in. */
export const monthDays = (day: string) => Array.from({ length: 42 }, (_, k) => plus(monday(month(day)), k));
export const say = (day: string, o: Intl.DateTimeFormatOptions) => at(day).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
/** The day a scrolled week is at, each day's `tops` being where it would rest under the header. The last days can't
 * scroll that far, so all are scaled to fit: the week's first day at the very top, its last at the very end. */
export function dayAt(tops: number[], y: number, max: number) {
  const last = tops.at(-1) ?? 0;
  if (max <= 0 || last <= 0) return 0;
  const scale = Math.min(1, max / last);
  return Math.max(0, tops.findLastIndex((t) => t * scale <= y + 2));
}
