import { type BrowserContextOptions, chromium, expect, type Page, test } from '@playwright/test';

/** One browser per player, as in round.spec.ts: tabs share an identity and contexts stall the driver. */
async function openPlayer(options: BrowserContextOptions): Promise<Page> {
  const browser = await chromium.launch();
  const context = await browser.newContext(options);
  return context.newPage();
}

async function closePlayer(page: Page): Promise<void> {
  await page.context().browser()?.close();
}

async function enterName(page: Page, name: string): Promise<void> {
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('enter').click();
}

async function hostAndGuestInRace(options: BrowserContextOptions): Promise<[Page, Page]> {
  const host = await openPlayer(options);
  await host.goto('/');
  await host.getByTestId('create-room').click();
  await enterName(host, 'Anna');
  await expect(host.getByTestId('start')).toBeVisible();
  await host.getByTestId('mode-race').click();
  await expect(host.getByTestId('mode-race')).toHaveAttribute('aria-pressed', 'true');

  const guest = await openPlayer(options);
  await guest.goto(host.url());
  await enterName(guest, 'Boris');
  await expect(guest.getByTestId('mode-summary')).toBeVisible();
  await expect(guest.getByTestId('race-controls')).toBeVisible();
  await expect(host.getByTestId('online-count')).toHaveText('2 online');
  await expect(guest.getByTestId('online-count')).toHaveText('2 online');
  return [host, guest];
}

test('only the host has stop and restart; each needs a second tap, and the lobby says why', async ({
  baseURL,
  viewport,
  hasTouch,
  isMobile,
}) => {
  const [host, guest] = await hostAndGuestInRace({ baseURL, viewport, isMobile, hasTouch });

  await expect(host.getByTestId('round-controls')).toHaveCount(0);
  await host.getByTestId('start').click();
  await expect(host.getByTestId('hud')).toBeVisible();
  await expect(guest.getByTestId('hud')).toBeVisible();
  await expect(guest.getByTestId('round-controls')).toHaveCount(0);

  // The first tap only asks; the race goes on.
  await expect(host.getByTestId('round-stop')).toBeHidden();
  await host.getByTestId('round-menu').click();
  await host.getByTestId('round-stop').click();
  await expect(host.getByTestId('round-stop')).toHaveText('Sure?');
  // Nothing slow between the two taps: "Sure?" lasts three seconds.
  await expect(host.getByTestId('start')).toHaveCount(0);

  // The second sends it: both are in the lobby and the guest is told why.
  await host.getByTestId('round-stop').click();
  await expect(host.getByTestId('start')).toBeVisible();
  await expect(guest.getByTestId('mode-summary')).toBeVisible();
  await expect(guest.getByTestId('race-controls')).toBeVisible();
  await expect(host.getByTestId('online-count')).toHaveText('2 online');
  await expect(guest.getByTestId('online-count')).toHaveText('2 online');
  await expect(guest.getByText('The host stopped the round.')).toBeVisible();
  await expect(guest.getByTestId('round-controls')).toHaveCount(0);

  // Restart skips the lobby: one tap asks, two start a new countdown for both.
  await host.getByTestId('start').click();
  await expect(host.getByTestId('hud')).toBeVisible();
  await expect(guest.getByTestId('hud')).toBeVisible();
  await expect(host.getByTestId('countdown')).toBeHidden({ timeout: 10000 });
  await expect(host.getByTestId('round-restart')).toBeHidden();
  await host.getByTestId('round-menu').click();
  await host.getByTestId('round-restart').click();
  await expect(host.getByTestId('round-restart')).toHaveText('Sure?');
  await expect(host.getByTestId('start')).toHaveCount(0);
  await host.getByTestId('round-restart').click();
  await expect(host.getByTestId('countdown')).toBeVisible();
  await expect(guest.getByTestId('countdown')).toBeVisible();
  await expect(host.getByTestId('start')).toHaveCount(0);

  await closePlayer(host);
  await closePlayer(guest);
});
