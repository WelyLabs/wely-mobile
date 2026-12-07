import { allDayLocalRange } from '../core/ui/all-day';
import type { BirthdayOccurrence, BirthdayTone } from '../models/birthday.model';
import { birthdayTone } from '../models/birthday.model';
import type { FeedEvent } from '../services/event.service';
import { addDays, startOfDay } from '../ui/dates';

/** One line of the calendar: a fixed event, or one proposed slot of an open date poll. */
export interface CalendarEntry {
  id: string;
  event: FeedEvent;
  /** Local times; an all-day event spans its local days. */
  start: Date;
  end: Date;
  allDay: boolean;
  /** A proposed slot of an open poll: shown « ? », not a firm event. */
  tentative: boolean;
  /** The user organizes it (blue), or joined a friend's (orange). */
  mine: boolean;
}

const isOpenPoll = (event: FeedEvent) => event.poll?.status === 'OPEN';

/** Fixed events as they are, each open poll as one tentative entry per slot, polls deduplicated. */
export function calendarEntries(subscribed: FeedEvent[], polls: FeedEvent[], myId: string | null): CalendarEntry[] {
  const mine = (event: FeedEvent) => !!myId && event.organizerId === myId;
  // Birthdays come from their own endpoint.
  const fixed = subscribed
    .filter((event) => !isOpenPoll(event) && event.kind !== 'BIRTHDAY')
    .map((event) => {
      const range = event.allDay
        ? allDayLocalRange(event.startDate, event.endDate)
        : { start: event.startDate, end: event.endDate };
      return { id: event.id, event, ...range, allDay: !!event.allDay, tentative: false, mine: mine(event) };
    });
  const seen = new Set<string>();
  const tentative = [...subscribed, ...polls]
    .filter((event) => isOpenPoll(event) && !seen.has(event.id) && seen.add(event.id))
    .flatMap((event) =>
      (event.poll?.slots ?? []).map((slot) => ({
        id: `${event.id}#${slot.id}`,
        event,
        start: slot.start,
        end: slot.end,
        allDay: false,
        tentative: true,
        mine: mine(event),
      })),
    );
  return [...fixed, ...tentative].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || a.event.title.localeCompare(b.event.title),
  );
}

/** True when the entry overlaps the day, so an event across midnight shows on both days. */
export function occursOn(entry: Pick<CalendarEntry, 'start' | 'end'>, day: Date): boolean {
  const dayStart = startOfDay(day);
  const end = Math.max(entry.end.getTime(), entry.start.getTime() + 1);
  return entry.start < addDays(dayStart, 1) && end > dayStart.getTime();
}

/** Whole weeks from Monday, padded with the neighbouring months' days. */
export function monthGrid(month: Date): { date: Date; inMonth: boolean }[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const leading = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((leading + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const date = addDays(first, i - leading);
    return { date, inMonth: date.getMonth() === first.getMonth() };
  });
}

const TONE_ORDER: BirthdayTone[] = ['friend', 'close', 'intimate', 'mine'];

/** The user's own first, then friends from the closest. */
export function sortBirthdays(list: BirthdayOccurrence[]): BirthdayOccurrence[] {
  const rank = (b: BirthdayOccurrence) => TONE_ORDER.indexOf(birthdayTone(b));
  return [...list].sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
}

/** `YYYY-MM-DD` of a local day. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** An entry placed in a day column: minutes from midnight, and its lane among overlapping ones. */
export interface DayBlock {
  entry: CalendarEntry;
  top: number;
  height: number;
  lane: number;
  lanes: number;
}

const DAY_MINUTES = 24 * 60;
/** A block stays tall enough to read its title. */
const MIN_BLOCK_MINUTES = 30;

/**
 * The timed entries of a day, clipped to it, side by side where they overlap: each cluster of
 * overlapping entries shares the column width between as many lanes as it needs.
 */
export function layoutDay(entries: CalendarEntry[], day: Date): DayBlock[] {
  const dayStart = startOfDay(day).getTime();
  const placed = entries
    .filter((e) => !e.allDay && occursOn(e, day))
    .map((entry) => {
      const top = Math.max(0, (entry.start.getTime() - dayStart) / 60_000);
      const bottom = Math.min(DAY_MINUTES, (entry.end.getTime() - dayStart) / 60_000);
      return { entry, top, height: Math.max(MIN_BLOCK_MINUTES, bottom - top), lane: 0, lanes: 1 };
    })
    .sort((a, b) => a.top - b.top || b.height - a.height);

  let cluster: DayBlock[] = [];
  let clusterEnd = -1;
  const close = () => cluster.forEach((b) => (b.lanes = Math.max(...cluster.map((c) => c.lane)) + 1));
  for (const block of placed) {
    if (block.top >= clusterEnd) {
      close();
      cluster = [];
    }
    const used = new Set(cluster.filter((b) => b.top + b.height > block.top).map((b) => b.lane));
    while (used.has(block.lane)) block.lane++;
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, block.top + block.height);
  }
  close();
  return placed;
}
