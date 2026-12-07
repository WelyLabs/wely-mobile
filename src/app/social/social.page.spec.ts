import { closenessLine } from './social.page';

describe('closenessLine', () => {
  it('says the level, and who proposed a higher one', () => {
    expect(closenessLine({ closeness: 'FRIEND', proposal: null, proposedByFriend: false })).toBe('Ami');
    expect(closenessLine({ closeness: 'FRIEND', proposal: 'CLOSE', proposedByFriend: true })).toBe(
      'Ami · propose « Proche »',
    );
    expect(closenessLine({ closeness: 'CLOSE', proposal: 'INTIMATE', proposedByFriend: false })).toBe(
      'Proche · vous proposez « Intime »',
    );
  });
});
