import { fromInput, toDateInput, toLocalInput } from './form';

describe('form inputs', () => {
  it('round-trips a local date-time', () => {
    const date = new Date(2026, 11, 2, 9, 5);
    expect(toLocalInput(date)).toBe('2026-12-02T09:05');
    expect(fromInput(toLocalInput(date))).toEqual(date);
  });

  it('reads a date alone as local midnight, and nothing as null', () => {
    expect(toDateInput(new Date(2026, 0, 4))).toBe('2026-01-04');
    expect(fromInput('2026-01-04')).toEqual(new Date(2026, 0, 4));
    expect(fromInput('')).toBeNull();
  });
});
