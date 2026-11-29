import { chromium, expect, type Page, test } from '@playwright/test';

/** One browser per player, as in track.spec.ts. */
async function openPlayer(baseURL: string | undefined): Promise<Page> {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL });
  return context.newPage();
}

async function closePlayer(page: Page): Promise<void> {
  await page.context().browser()?.close();
}

test('the host picks the handling, a guest reads it, and the race starts', async ({ baseURL }) => {
  const host = await openPlayer(baseURL);
  await host.goto('/');
  await host.getByTestId('create-room').click();
  await host.getByTestId('name-input').fill('Anna');
  await host.getByTestId('enter').click();
  await host.getByTestId('mode-race').click();
  await expect(host.getByTestId('mode-race')).toHaveAttribute('aria-pressed', 'true');

  await expect(host.getByTestId('handling-classic')).toBeVisible();
  await expect(host.getByTestId('handling-grip')).toBeVisible();
  await expect(host.getByTestId('handling-classic')).toHaveAttribute('aria-pressed', 'true');
  await host.getByTestId('handling-grip').click();
  await expect(host.getByTestId('handling-grip')).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByTestId('handling-classic')).toHaveAttribute('aria-pressed', 'false');

  const guest = await openPlayer(baseURL);
  await guest.goto(host.url());
  await guest.getByTestId('name-input').fill('Bo');
  await guest.getByTestId('enter').click();
  await expect(guest.getByTestId('mode-summary')).toContainText('Grip');
  await expect(guest.getByTestId('handling-classic')).toHaveCount(0);
  await expect(guest.getByTestId('handling-grip')).toHaveCount(0);

  await host.getByTestId('start').click();
  await expect(host.locator('[data-track]')).toBeVisible();

  await closePlayer(host);
  await closePlayer(guest);
});
