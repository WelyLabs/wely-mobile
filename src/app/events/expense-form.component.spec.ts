import { expenseShares } from './expense-form.component';

describe('expenseShares', () => {
  const people = ['a', 'b'];

  it('splits evenly', () => {
    expect(expenseShares('EQUAL', people, {}, 1000)).toEqual([
      { userId: 'a', value: 1 },
      { userId: 'b', value: 1 },
    ]);
  });

  it('weights by parts, one by default, and refuses all zeros', () => {
    expect(expenseShares('SHARES', people, { a: '2' }, 1000)).toEqual([
      { userId: 'a', value: 2 },
      { userId: 'b', value: 1 },
    ]);
    expect(expenseShares('SHARES', people, { a: '0', b: '0' }, 1000)).toBeNull();
  });

  it('takes exact amounts only when they add up to the total', () => {
    expect(expenseShares('EXACT', people, { a: '6', b: '4,00' }, 1000)).toEqual([
      { userId: 'a', value: 600 },
      { userId: 'b', value: 400 },
    ]);
    expect(expenseShares('EXACT', people, { a: '6', b: '3' }, 1000)).toBeNull();
  });

  it('needs someone to share with', () => {
    expect(expenseShares('EQUAL', [], {}, 1000)).toBeNull();
  });
});
