import { messagePreview } from './messages.page';

describe('messagePreview', () => {
  it('says a photo, with its caption when there is one', () => {
    const photo = { width: 1, height: 1, removed: false };
    expect(messagePreview({ content: '', photo })).toBe('📷 Photo');
    expect(messagePreview({ content: 'La plage', photo })).toBe('📷 La plage');
    expect(messagePreview({ content: 'Salut' })).toBe('Salut');
  });
});
