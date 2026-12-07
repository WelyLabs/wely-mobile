import type { FeedEvent } from '../services/event.service';

import { feedSections } from './feed';

const event = (id: string, affinity: number, day: number): FeedEvent =>
  ({
    id,
    title: id,
    affinity,
    startDate: new Date(2026, 11, day, 19),
    endDate: new Date(2026, 11, day, 21),
  }) as FeedEvent;

describe('feedSections', () => {
  it('puts the closest friends first, then the rest by day', () => {
    const sections = feedSections(
      [event('a', 3, 9), event('b', 1, 4), event('c', 0, 6), event('d', 0, 3), event('e', 2, 5)],
      new Date(2026, 11, 2),
    );
    expect(sections.map((s) => [s.title, s.events.map((e) => e.id)])).toEqual([
      ['💝 Avec tes intimes', ['a']],
      ['🧡 Avec tes proches', ['e']],
      ['Avec tes amis', ['b']],
      ['Jeudi 3 décembre', ['d']],
      ['Dimanche 6 décembre', ['c']],
    ]);
  });
});
