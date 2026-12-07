import { destinationOf } from './links';

describe('destinationOf', () => {
  it('reads wely-web paths', () => {
    expect(destinationOf('/event/abc')).toEqual({ tab: 'feed', segments: ['event', 'abc'] });
    expect(destinationOf('http://localhost/event/abc?invitation')).toEqual({ tab: 'feed', segments: ['event', 'abc'] });
    expect(destinationOf('/chat/c1')).toEqual({ chat: 'c1' });
    expect(destinationOf('/friends/u1/memories')).toEqual({ tab: 'social', segments: ['person', 'u1', 'memories'] });
    expect(destinationOf('/friends/u1?propose=1')).toEqual({
      tab: 'social',
      segments: ['person', 'u1'],
      query: { propose: '1' },
    });
    expect(destinationOf('/communities/invite/tok')).toEqual({ tab: 'social', segments: ['invitation', 'tok'] });
    expect(destinationOf('/calendar?date=2026-12-24&surpriseFor=u2')).toEqual({
      tab: 'calendar',
      segments: [],
      query: { date: '2026-12-24', surpriseFor: 'u2' },
    });
    expect(destinationOf('/call/k')).toEqual({ call: 'k' });
  });

  it('has no screen for anything else', () => {
    expect(destinationOf('/calendar')).toBeNull();
    expect(destinationOf('/somewhere')).toBeNull();
  });
});
