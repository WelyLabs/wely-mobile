import { communityLine } from './communities-list.component';

describe('communityLine', () => {
  it('counts members, friends among them, and says when one is admin', () => {
    expect(communityLine({ memberCount: 1, friendMemberCount: 0, role: null })).toBe('1 membre');
    expect(communityLine({ memberCount: 12, friendMemberCount: 2, role: 'ADMIN' })).toBe('12 membres · 2 amis · Admin');
  });
});
