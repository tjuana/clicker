import { buildTrack, TILE, TRACK_IDS, TRACKS } from '@clicker/game';
import { chromium, expect, type Page, test } from '@playwright/test';

/** One browser per player, as in round.spec.ts: tabs share an identity and contexts stall the driver. */
async function openPlayer(baseURL: string | undefined): Promise<Page> {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL });
  return context.newPage();
}

async function closePlayer(page: Page): Promise<void> {
  await page.context().browser()?.close();
}

function trackName(id: string): string {
  const data = TRACKS[id];
  if (data === undefined) throw new Error(`no track ${id}`);
  return data.name;
}

async function enterName(page: Page, name: string): Promise<void> {
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('enter').click();
}

async function hostInRaceLobby(baseURL: string | undefined): Promise<Page> {
  const host = await openPlayer(baseURL);
  await host.goto('/');
  await host.getByTestId('create-room').click();
  await enterName(host, 'Anna');
  await expect(host.getByTestId('start')).toBeVisible();
  await host.getByTestId('mode-race').click();
  await expect(host.getByTestId('mode-race')).toHaveAttribute('aria-pressed', 'true');
  return host;
}

test('the host sees one choice per track, each with its outline, name and length', async ({
  baseURL,
}) => {
  const host = await hostInRaceLobby(baseURL);

  for (const id of TRACK_IDS) {
    const data = TRACKS[id];
    if (data === undefined) throw new Error(`no track ${id}`);
    const choice = host.getByTestId(`track-${id}`);
    await expect(choice).toBeVisible();
    await expect(choice.locator('svg path')).toHaveCount(1);
    await expect(choice).toContainText(data.name);
    const tiles = buildTrack(data).length / TILE;
    const text = (await choice.textContent()) ?? '';
    const shown = /(\d+(?:\.\d+)?)\s*tiles?/i.exec(text);
    expect(shown, `${id} shows its lap length in tiles: "${text}"`).not.toBeNull();
    expect(Math.abs(Number(shown?.[1]) - tiles)).toBeLessThan(0.06);
  }

  // The two Monzas must be told apart at a glance.
  await expect(host.getByTestId('track-monza15')).toContainText('1.5×');
  await expect(host.getByTestId('track-monza20')).toContainText('2×');
  await expect(host.getByTestId('track-monza15')).not.toContainText('2×');

  await expect(host.getByTestId('track-monza15')).toHaveAttribute('aria-pressed', 'true');
  await host.getByTestId('track-monza20').click();
  await expect(host.getByTestId('track-monza20')).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByTestId('track-monza15')).toHaveAttribute('aria-pressed', 'false');

  await closePlayer(host);
});

test('a guest reads the chosen track but cannot change it', async ({ baseURL }) => {
  const host = await hostInRaceLobby(baseURL);
  await host.getByTestId('track-monza20').click();
  await expect(host.getByTestId('track-monza20')).toHaveAttribute('aria-pressed', 'true');

  const guest = await openPlayer(baseURL);
  await guest.goto(host.url());
  await enterName(guest, 'Boris');

  await expect(guest.getByTestId('mode-summary')).toContainText(trackName('monza20'));
  await expect(guest.getByTestId('track-monza20')).toHaveCount(0);
  await expect(guest.getByTestId('track-ring')).toHaveCount(0);

  // The host changes it and the guest's line follows.
  await host.getByTestId('track-ring').click();
  await expect(guest.getByTestId('mode-summary')).toContainText(trackName('ring'));

  await closePlayer(host);
  await closePlayer(guest);
});

test('after the host picks the ring and starts, the race scene is on the ring', async ({
  baseURL,
}) => {
  const host = await hostInRaceLobby(baseURL);
  await host.getByTestId('track-ring').click();
  await expect(host.getByTestId('track-ring')).toHaveAttribute('aria-pressed', 'true');
  await host.getByTestId('start').click();

  await expect(host.locator('[data-track]')).toHaveAttribute('data-track', 'ring');

  await closePlayer(host);
});
