import { expect, test } from '@playwright/test';
import { createGame, storageKey } from '../../src/game/save';

const fixture = {
  ...createGame(),
  garage: [
    { id: 'car-1', carId: 'petrel-s1', locked: true },
    { id: 'car-2', carId: 'bravik-110', locked: false },
  ],
  selectedId: 'car-1',
  progress: { casesOpened: 2, racesCompleted: 0 },
};

test('shows exact odds and keeps the committed upgrade across reload', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
  }, { key: storageKey, state: fixture });
  await page.goto('./');
  await page.getByRole('button', { name: 'Upgrader', exact: true }).click({ timeout: 3500 });
  await expect(page.getByRole('heading', { name: 'Upgrader ×2', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Petrel S1/ })).toBeDisabled();
  await page.getByRole('button', { name: /Bravik 110/ }).click();
  await page.getByRole('combobox', { name: 'Target car' }).selectOption('merovar-sprint');
  await expect(page.getByTestId('upgrade-chance')).toHaveText('50%');
  await expect(page.getByText('1.88×', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (process.env.UPGRADER_SCREENSHOTS) {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.screenshot({ path: testInfo.outputPath('upgrader.png'), fullPage: true, animations: 'disabled' });
  }
  await page.getByRole('button', { name: 'Upgrade', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Skip Animation' })).toBeVisible();
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  const initial = await read();
  expect(initial.upgradeHistory).toHaveLength(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: initial.pendingUpgrade.won ? 'Upgrade successful' : 'Upgrade failed' })).toBeVisible();
  expect(await read()).toEqual(initial);
  await page.getByRole('button', { name: 'Back to Upgrader' }).click();
  await expect(page.getByRole('heading', { name: 'Recent upgrades' })).toBeVisible();
  expect((await read()).pendingUpgrade).toBeNull();
  expect(errors).toEqual([]);
});

test('reduced motion presents the result immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key: storageKey, state: fixture });
  await page.goto('./');
  await page.getByRole('button', { name: 'Upgrader', exact: true }).click({ timeout: 3500 });
  await page.getByRole('button', { name: /Bravik 110/ }).click();
  await page.getByRole('combobox', { name: 'Target car' }).selectOption('merovar-sprint');
  await page.getByRole('button', { name: 'Upgrade', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Upgrade (successful|failed)$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip Animation' })).toHaveCount(0);
});

test('two tabs cannot commit the same selected upgrade twice', async ({ context, page }) => {
  await context.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
  }, { key: storageKey, state: fixture });
  const other = await context.newPage();
  await Promise.all([page, other].map(async tab => {
    await tab.goto('./');
    await tab.getByRole('button', { name: 'Upgrader', exact: true }).click();
    await tab.getByRole('button', { name: /Bravik 110/ }).click();
    await tab.getByRole('combobox', { name: 'Target car' }).selectOption('merovar-sprint');
  }));
  const click = (tab: typeof page) => tab.evaluate(() =>
    document.querySelector<HTMLButtonElement>('[data-action="start-upgrade"]')?.click());
  await Promise.all([click(page), click(other)]);
  const read = () => other.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  await expect.poll(async () => (await read()).upgradeHistory?.length).toBe(1);
  const settled = await read();
  expect(settled.garage.filter((car: { carId: string }) => car.carId === 'merovar-sprint')).toHaveLength(Number(settled.pendingUpgrade.won));
  expect(settled.garage.find((car: { id: string }) => car.id === 'car-1')).toEqual(fixture.garage[0]);
});

test('a stale garage sale preserves the replacement model and refreshes its card', async ({ context, page }) => {
  await context.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
  }, { key: storageKey, state: fixture });
  // Keep the seller on its old render, as when a storage notification is delayed.
  await page.addInitScript(() => window.addEventListener('storage', event => event.stopImmediatePropagation()));
  const other = await context.newPage();
  await other.addInitScript(() => Object.defineProperty(crypto, 'getRandomValues', {
    value: (values: Uint32Array) => values.fill(0),
  }));
  await page.goto('./');
  await page.getByRole('button', { name: 'My Garage', exact: true }).click();
  const sell = page.getByRole('button', { name: 'Sell Bravik 110', exact: true });
  await expect(sell).toBeEnabled();
  await other.goto('./');
  await other.getByRole('button', { name: 'Upgrader', exact: true }).click();
  await other.getByRole('button', { name: /Bravik 110/ }).click();
  await other.getByRole('combobox', { name: 'Target car' }).selectOption('merovar-sprint');
  await other.getByRole('button', { name: 'Upgrade', exact: true }).click();
  await other.getByRole('button', { name: 'Skip Animation' }).click();
  await expect(other.getByRole('heading', { name: 'Upgrade successful' })).toBeVisible();
  await other.getByRole('button', { name: 'Back to Upgrader' }).click();
  const read = () => other.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  const upgraded = await read();
  await sell.click();
  await expect(sell).toHaveCount(0);
  expect(await read()).toEqual(upgraded);
  await expect(page.getByRole('button', { name: 'Sell Merovar Sprint' })).toBeEnabled();
  await expect(page.getByText(/garage changed in another tab/i)).toBeVisible();
});
