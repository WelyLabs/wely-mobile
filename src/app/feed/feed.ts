import type { FeedEvent } from '../services/event.service';
import { dayLabel } from '../ui/dates';

export interface FeedSection {
  title: string;
  events: FeedEvent[];
}

const TIER_TITLES: Record<number, string> = { 3: '💝 Avec tes intimes', 2: '🧡 Avec tes proches', 1: 'Avec tes amis' };

/** Tiers keep the server's order (affinity, then date); events without friends are grouped by day. */
export function feedSections(events: FeedEvent[], now = new Date()): FeedSection[] {
  const sections: FeedSection[] = [];
  for (const tier of [3, 2, 1]) {
    const items = events.filter((e) => Math.min(e.affinity ?? 0, 3) === tier);
    if (items.length) sections.push({ title: TIER_TITLES[tier], events: items });
  }
  const days = new Map<string, FeedEvent[]>();
  for (const event of events
    .filter((e) => (e.affinity ?? 0) <= 0)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())) {
    const label = event.poll?.status === 'OPEN' ? 'Date à fixer' : dayLabel(event.startDate, now);
    days.set(label, [...(days.get(label) ?? []), event]);
  }
  return [...sections, ...[...days].map(([title, list]) => ({ title, events: list }))];
}
