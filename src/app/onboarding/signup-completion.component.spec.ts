import { pendingSteps } from './signup-completion.component';

describe('pendingSteps', () => {
  it('asks only what the profile misses', () => {
    expect(pendingSteps(null)).toEqual([]);
    expect(pendingSteps({ firstName: 'Léa', lastName: 'M', birthDate: '1995-06-15' })).toEqual([]);
    expect(pendingSteps({ firstName: ' ', lastName: 'M', birthDate: null })).toEqual(['names', 'birthDate']);
    expect(pendingSteps({ firstName: 'Léa', lastName: 'M', birthDate: undefined })).toEqual(['birthDate']);
  });
});
