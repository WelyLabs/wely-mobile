import { dayLabel, eventWhen, relativeShort } from './dates';

describe('dates', () => {
  const now = new Date(2026, 11, 2, 15, 0);

  it('says how long ago, then the time, then yesterday, then the day', () => {
    expect(relativeShort(new Date(2026, 11, 2, 14, 59, 30), now)).toBe("À l'instant");
    expect(relativeShort(new Date(2026, 11, 2, 14, 55), now)).toBe('il y a 5 min');
    expect(relativeShort(new Date(2026, 11, 2, 9, 5), now)).toBe('09:05');
    expect(relativeShort(new Date(2026, 11, 1, 9, 5), now)).toBe('Hier');
    expect(relativeShort(new Date(2026, 9, 12, 9, 5), now)).toMatch(/^12 oct/);
  });

  it('names the day, with the year only when it is not this one', () => {
    expect(dayLabel(new Date(2026, 11, 2), now)).toBe("Aujourd'hui");
    expect(dayLabel(new Date(2026, 11, 5), now)).toBe('Samedi 5 décembre');
    expect(dayLabel(new Date(2027, 0, 4), now)).toBe('Lundi 4 janvier 2027');
  });

  it('writes when an event takes place', () => {
    expect(eventWhen(new Date(2026, 9, 17, 18, 30), new Date(2026, 9, 17, 20, 30))).toBe(
      'Samedi 17 octobre · 18:30 – 20:30',
    );
    expect(eventWhen(new Date(2026, 9, 17), new Date(2026, 9, 18), true)).toBe('Samedi 17 octobre · Toute la journée');
    expect(eventWhen(new Date(2026, 11, 11, 18), new Date(2026, 11, 13, 17))).toBe(
      'Du vendredi 11 décembre 18:00 au dimanche 13 décembre 17:00',
    );
  });
});
