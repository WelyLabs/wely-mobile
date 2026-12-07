import { invitationIntro } from './chat.page';

describe('invitationIntro', () => {
  it('keeps the sentence and drops the link', () => {
    expect(
      invitationIntro(
        "Je t'invite à « Ciné » le samedi 17 octobre à 20:00 sur Wely : http://localhost/event/abc?invitation",
      ),
    ).toBe("Je t'invite à « Ciné » le samedi 17 octobre à 20:00 sur Wely");
  });
});
