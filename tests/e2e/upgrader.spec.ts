import { expect, test, type Page } from '@playwright/test';
import { createGame, storageKey } from '../../src/game/save';

const source = (page: Page, id: number) => page.locator(`[data-action="upg-source"][data-id="car-${id}"]`);
const target = (page: Page) => page.locator('[data-action="upg-target"][data-id="kestovan-rx"]');
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function seedGarage(page: Page, count = 3, locked = false) {
  const garage = Array.from({ length: count }, (_, index) => ({
    id: `car-${index + 1}`, carId: index === 0 ? 'bravik-110' : 'petrel-s1', locked: locked && index === 0,
  }));
  const game = createGame();
  await page.addInitScript(({ key, state }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(state));
    const next = crypto.getRandomValues.bind(crypto);
    let forced: number | undefined;
    Object.assign(window, { setUpgradeSeed: (seed: number) => { forced = seed; } });
    crypto.getRandomValues = (output) => {
      if (forced !== undefined && output instanceof Uint32Array && output.length === 1) {
        output[0] = forced;
        forced = undefined;
        return output;
      }
      return next(output);
    };
  }, { key: storageKey, state: { ...game, garage, selectedId: garage[0].id, progress: { ...game.progress, casesOpened: count } } });
}

const snapshot = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey);
const pickSeed = (page: Page, seed: number) => page.evaluate((value) =>
  (window as unknown as { setUpgradeSeed(seed: number): void }).setUpgradeSeed(value), seed);

async function openUpgrader(page: Page) {
  await page.goto('./');
  await action(page, 'Upgrader').click();
  await expect(page.getByRole('heading', { name: 'Upgrader', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('persists a winning roll before animation and restores the same result after reload', async ({ page }) => {
  await seedGarage(page);
  await openUpgrader(page);
  await source(page, 1).click();
  await target(page).click();
  await expect(page.getByTestId('upg-odds')).toContainText(/20(?:\.00)?%/);
  await pickSeed(page, 7);
  const dialogPromise = page.waitForEvent('dialog');
  const click = action(page, 'Upgrade').click();
  const confirm = await dialogPromise;
  expect(confirm.message()).toContain('20.00%');
  await confirm.dismiss();
  await click;
  expect((await snapshot(page)).upgrades).toEqual([]);

  page.once('dialog', (dialog) => dialog.accept());
  await action(page, 'Upgrade').click();
  await expect(action(page, 'Skip Animation')).toBeVisible();
  const saved = await snapshot(page);
  expect(saved.pendingUpgrade).toMatchObject({ success: true, chanceBps: 2000, targetId: 'kestovan-rx' });
  expect(saved.garage.map(({ id }: { id: string }) => id)).toEqual(['car-2', 'car-3', 'upgrade-1']);
  expect(saved.coins).toBe(60);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Upgrade Complete' })).toBeVisible();
  expect(await snapshot(page)).toEqual(saved);
  await action(page, 'Continue').click();
  // History renders only after the save lock is acquired and the dismissal is committed.
  await expect(page.getByTestId('upg-history')).toContainText('Kestovan RX');
  expect((await snapshot(page)).pendingUpgrade).toBeNull();
});

test('reduced motion reveals a failed roll immediately and preserves the spare car', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedGarage(page, 2);
  await openUpgrader(page);
  await source(page, 1).click();
  await target(page).click();
  await pickSeed(page, 1);
  page.once('dialog', (dialog) => dialog.accept());
  await action(page, 'Upgrade').click();
  await expect(page.getByRole('heading', { name: 'Upgrade Failed' })).toBeVisible();
  await expect(action(page, 'Skip Animation')).toHaveCount(0);
  const saved = await snapshot(page);
  expect(saved.pendingUpgrade).toMatchObject({ success: false });
  expect(saved.selectedId).toBe('car-2');
  expect(saved.garage.map(({ id }: { id: string }) => id)).toEqual(['car-2']);
  await action(page, 'Continue').click();
  await expect(source(page, 2)).toBeDisabled();
  await expect(action(page, 'Upgrade')).toBeDisabled();
});

test('guaranteed exchange consumes five unlocked copies and persists one reward', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedGarage(page, 6, true);
  await openUpgrader(page);
  await page.locator('[data-action="upg-mode"][data-id="trade"]').click();
  await expect(source(page, 1)).toBeDisabled();
  for (let id = 2; id <= 6; id++) await source(page, id).click();
  await target(page).click();
  await expect(page.getByTestId('upg-odds')).toContainText(/100(?:\.00)?%/);
  page.once('dialog', (dialog) => dialog.accept());
  await action(page, 'Exchange').click();
  await expect(page.getByRole('heading', { name: 'Exchange Complete' })).toBeVisible();
  const saved = await snapshot(page);
  expect(saved.pendingUpgrade).toMatchObject({ mode: 'trade', success: true, rollBps: null });
  expect(saved.upgrades).toHaveLength(1);
  expect(saved.garage).toEqual([
    { id: 'car-1', carId: 'bravik-110', locked: true },
    { id: 'upgrade-1', carId: 'kestovan-rx', locked: false },
  ]);
});


test('concurrent confirmations in two tabs commit one upgrade', async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  await Promise.all(tabs.map(async (tab, index) => {
    await tab.emulateMedia({ reducedMotion: 'reduce' });
    await seedGarage(tab);
    await tab.addInitScript(() => { window.confirm = () => true; });
    await openUpgrader(tab);
    await source(tab, index + 1).click();
    await target(tab).click();
    await pickSeed(tab, 7);
  }));

  await page.evaluate((key) => new Promise<void>((ready) => {
    void navigator.locks.request(key, () => new Promise<void>((release) => {
      window.addEventListener('release-upgrade-test-lock', () => release(), { once: true });
      ready();
    }));
  }), storageKey);
  try {
    await Promise.all(tabs.map((tab) => action(tab, 'Upgrade').dispatchEvent('click')));
    await expect.poll(() => page.evaluate(async (key) =>
      (await navigator.locks.query()).pending?.filter(({ name }) => name === key).length, storageKey)).toBe(2);
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event('release-upgrade-test-lock')));
  }

  for (const tab of tabs) await expect(tab.getByRole('heading', { name: 'Upgrade Complete' })).toBeVisible();
  const saved = await snapshot(page);
  expect(saved.upgrades).toHaveLength(1);
  expect(saved.garage).toHaveLength(3);
  expect(saved.garage.filter(({ id }: { id: string }) => id === 'upgrade-1')).toHaveLength(1);
  expect(saved.coins).toBe(60);
});

test('resale mode shows its own odds and persists the reward', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedGarage(page);
  await openUpgrader(page);
  await page.locator('[data-action="upg-mode"][data-id="double"]').click();
  await source(page, 1).click();
  await target(page).click();
  await expect(page.getByTestId('upg-odds')).toHaveText('50.00%');
  await pickSeed(page, 7);
  page.once('dialog', dialog => dialog.accept());
  await action(page, 'Upgrade').click();
  await expect(page.getByTestId('upg-result')).toBeVisible();
  await page.reload();
  const saved = await snapshot(page);
  expect(saved.pendingUpgrade).toMatchObject({ mode: 'double', success: true });
  expect(saved.garage).toHaveLength(3);
  expect(saved.garage.at(-1).carId).toBe('kestovan-rx');
});
