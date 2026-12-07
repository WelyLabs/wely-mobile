import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

// Needs the local stack (`wely up`): signs in through the mock Auth0 and reads the seeded data.
async function signIn(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByPlaceholder('Pseudo').fill('robin');
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

test('signs in, opens on the calendar and switches tabs', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/tabs\/calendar$/);
  await expect(page.locator('app-calendar .month-header h1')).toHaveText(/\d{4}$/);

  for (const [label, path] of [
    ['Découvrir', 'feed'],
    ['Amis', 'social'],
    ['Messages', 'messages'],
    ['Moi', 'profile'],
    ['Calendrier', 'calendar'],
  ]) {
    await page.getByRole('tab', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`/tabs/${path}$`));
  }

  await page.getByRole('tab', { name: 'Moi' }).click();
  await expect(page.locator('app-profile')).toContainText('robin#');
});

test('opens an event from the feed', async ({ page }) => {
  await signIn(page, '/tabs/feed');
  await page.locator('app-feed .item').first().click();
  await expect(page).toHaveURL(/\/tabs\/feed\/event\/[^/]+$/);
  await expect(page.locator('app-event-detail h1')).not.toBeEmpty();
});

test('creates an event from the calendar', async ({ page }) => {
  await signIn(page, '/tabs/calendar');
  await page.getByRole('button', { name: 'Nouvel événement' }).click();
  const title = `e2e ${Date.now()}`;
  await page.getByLabel('Titre').fill(title);
  await page.getByLabel('Lieu').fill('Chez moi');
  await page.getByRole('button', { name: 'Créer' }).click();
  await expect(page.locator('app-calendar .agenda')).toContainText(title);
});

test('opens a conversation and sends a message', async ({ page }) => {
  await signIn(page, '/tabs/messages');
  // An event group: a private conversation refuses messages once the two are no longer friends.
  await page.locator('app-messages .item', { hasText: 'Raclette chez Antoine' }).click();
  await expect(page).toHaveURL(/\/chat\/conversation\/[^/]+$/);

  const text = `e2e ${Date.now()}`;
  await page.getByRole('textbox', { name: 'Message' }).fill(text);
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  const mine = page.locator('.line.mine').last();
  await expect(mine).toContainText(text);
  await expect(mine).not.toContainText(/Envoi…|Non envoyé/);
});
