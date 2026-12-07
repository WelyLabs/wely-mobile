// French date labels, as wely-ios' Date extensions write them.

const fr = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', options);
const TIME = fr({ hour: '2-digit', minute: '2-digit' });
const DAY_MONTH = fr({ day: 'numeric', month: 'short' });
const WEEKDAY_DAY_MONTH = fr({ weekday: 'long', day: 'numeric', month: 'long' });
const WEEKDAY_DAY_MONTH_YEAR = fr({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function time(date: Date): string {
  return TIME.format(date);
}

/** « 19:00 – 22:00 ». */
export function timeRange(start: Date, end: Date): string {
  return `${time(start)} – ${time(end)}`;
}

/** « À l'instant », « il y a 5 min », « 14:32 », « Hier », « 12 oct. ». */
export function relativeShort(date: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "À l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (sameDay(date, now)) return time(date);
  if (sameDay(date, addDays(now, -1))) return 'Hier';
  return DAY_MONTH.format(date);
}

/** « Aujourd'hui », « Hier », « Lundi 12 octobre ». */
export function dayLabel(date: Date, now = new Date()): string {
  if (sameDay(date, now)) return "Aujourd'hui";
  if (sameDay(date, addDays(now, -1))) return 'Hier';
  const format = date.getFullYear() === now.getFullYear() ? WEEKDAY_DAY_MONTH : WEEKDAY_DAY_MONTH_YEAR;
  return capitalize(format.format(date));
}

/** « Samedi 17 octobre · 18:30 – 20:30 », « · Toute la journée », or « Du … 18:00 au dimanche 13 décembre 17:00 ». */
export function eventWhen(start: Date, end: Date, allDay = false): string {
  if (!allDay && !sameDay(start, end)) {
    return `Du ${WEEKDAY_DAY_MONTH.format(start)} ${time(start)} au ${WEEKDAY_DAY_MONTH.format(end)} ${time(end)}`;
  }
  return `${capitalize(WEEKDAY_DAY_MONTH.format(start))} · ${allDay ? 'Toute la journée' : timeRange(start, end)}`;
}
