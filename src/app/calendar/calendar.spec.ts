import type { FeedEvent } from '../services/event.service';

import { calendarEntries, layoutDay, monthGrid, occursOn, sortBirthdays } from './calendar';

const event = (over: Partial<FeedEvent>): FeedEvent =>
  ({
    id: 'e',
    title: 'Ciné',
    organizerId: 'me',
    startDate: new Date(2026, 11, 2, 19),
    endDate: new Date(2026, 11, 2, 22),
    location: '',
    image: null,
    description: '',
    ...over,
  }) as FeedEvent;

describe('calendar', () => {
  it('lays out whole weeks from Monday', () => {
    const grid = monthGrid(new Date(2026, 11, 1));
    expect(grid.length).toBe(35);
    expect(grid[0].date).toEqual(new Date(2026, 10, 30));
    expect(grid.filter((d) => d.inMonth).length).toBe(31);
  });

  it('shows an event across midnight on both days', () => {
    const entry = { start: new Date(2026, 11, 2, 22), end: new Date(2026, 11, 3, 2) };
    expect(occursOn(entry, new Date(2026, 11, 2))).toBe(true);
    expect(occursOn(entry, new Date(2026, 11, 3))).toBe(true);
    expect(occursOn(entry, new Date(2026, 11, 4))).toBe(false);
  });

  it('turns each open poll into tentative slots, once, and leaves birthdays out', () => {
    const poll = event({
      id: 'p',
      organizerId: 'friend',
      poll: {
        status: 'OPEN',
        fixedSlotId: null,
        slots: [
          { id: 's1', start: new Date(2026, 11, 5, 18), end: new Date(2026, 11, 5, 20), yes: [], maybe: [], no: [] },
          { id: 's2', start: new Date(2026, 11, 6, 18), end: new Date(2026, 11, 6, 20), yes: [], maybe: [], no: [] },
        ],
      },
    });
    const entries = calendarEntries([event({}), poll, event({ id: 'b', kind: 'BIRTHDAY' })], [poll], 'me');
    expect(entries.map((e) => [e.id, e.tentative, e.mine])).toEqual([
      ['e', false, true],
      ['p#s1', true, false],
      ['p#s2', true, false],
    ]);
  });

  it('puts the user’s own birthday first, then the closest friends', () => {
    const b = (name: string, mine: boolean, closeness: 'FRIEND' | 'INTIMATE' | null) => ({
      userId: name,
      name,
      date: '2026-12-02',
      mine,
      closeness,
      canOrganize: false,
      surprise: null,
    });
    expect(
      sortBirthdays([b('Zoé', false, 'FRIEND'), b('Moi', true, null), b('Léa', false, 'INTIMATE')]).map((x) => x.name),
    ).toEqual(['Moi', 'Léa', 'Zoé']);
  });
});

describe('layoutDay', () => {
  const entry = (id: string, from: number, to: number, day = 2) =>
    ({
      id,
      event: event({ id }),
      start: new Date(2026, 11, day, from),
      end: new Date(2026, 11, day, to),
      allDay: false,
      tentative: false,
      mine: true,
    }) as const;

  it('places entries by their minutes, side by side when they overlap', () => {
    const blocks = layoutDay([entry('a', 9, 11), entry('b', 10, 12), entry('c', 14, 15)], new Date(2026, 11, 2));
    expect(blocks.map((b) => [b.entry.id, b.top, b.height, b.lane, b.lanes])).toEqual([
      ['a', 540, 120, 0, 2],
      ['b', 600, 120, 1, 2],
      ['c', 840, 60, 0, 1],
    ]);
  });

  it('clips an entry across midnight to the day shown', () => {
    const [block] = layoutDay([{ ...entry('n', 22, 23), end: new Date(2026, 11, 3, 2) }], new Date(2026, 11, 3));
    expect([block.top, block.height]).toEqual([0, 120]);
  });
});
