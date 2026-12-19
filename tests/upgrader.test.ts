import { describe, expect, it } from 'vitest';
import { cases } from '../src/game/cases';
import {
  createGame, finishCase, finishUpgrade, openCase, readSave, selectCar, sellCar,
  startRace, startUpgrade, toggleLock, type GameState,
} from '../src/game/save';
import { quoteUpgrade, type UpgradeSelection } from '../src/game/upgrader';

const chance: UpgradeSelection = { mode: 'chance', sourceIds: ['car-1'], targetId: 'merovar-sprint' };
const trade: UpgradeSelection = {
  mode: 'trade', sourceIds: ['car-1', 'car-2', 'car-3', 'car-4', 'car-5'], targetId: 'merovar-sprint',
};

function stocked(count: number): GameState {
  return {
    ...createGame(),
    coins: 400,
    garage: Array.from({ length: count }, (_, index) => ({
      id: `car-${index + 1}`, carId: index % 2 ? 'petrel-s1' : 'bravik-110', locked: false,
    })),
    selectedId: count > 0 ? 'car-1' : null,
    progress: { casesOpened: count, racesCompleted: 0 },
  };
}

function restore(state: unknown) {
  return readSave({ getItem: () => JSON.stringify(state) });
}

describe('Upgrader', () => {
  it('quotes the same next-tier odds from either Common model and blocks jumps or downgrades', () => {
    const { garage } = stocked(2);
    expect(quoteUpgrade(garage, chance)).toMatchObject({
      valid: true, sourceValue: 10, targetValue: 40, multiplier: 4, required: 1, chanceBps: 2000,
    });
    expect(quoteUpgrade(garage, { ...chance, sourceIds: ['car-2'] }).chanceBps).toBe(2000);
    expect(quoteUpgrade(garage, { ...chance, targetId: 'veldris-zenith' })).toMatchObject({ valid: false, chanceBps: 0 });
    expect(quoteUpgrade(garage, { ...chance, targetId: 'bravik-110' }).valid).toBe(false);
  });

  it('commits a lost attempt and selects a spare without changing coins', () => {
    const game = stocked(2);
    const attempt = startUpgrade(game, chance, 1);
    expect(attempt.coins).toBe(game.coins);
    expect(attempt.garage).toEqual([game.garage[1]]);
    expect(attempt.selectedId).toBe('car-2');
    expect(attempt.pendingUpgrade).toMatchObject({
      id: 'upgrade-1', mode: 'chance', sourceCarIds: ['bravik-110'], targetId: 'merovar-sprint',
      chanceBps: 2000, rollBps: expect.any(Number), success: false,
    });
    expect(restore(attempt)).toEqual(attempt);
  });

  it('adds one successful target before the reveal and keeps that result across repeated reloads', () => {
    const game = stocked(2);
    const attempt = startUpgrade(game, chance, 7);
    expect(attempt.pendingUpgrade).toMatchObject({ id: 'upgrade-1', success: true });
    expect(attempt.garage).toEqual([game.garage[1], { id: 'upgrade-1', carId: 'merovar-sprint', locked: false }]);
    const loaded = restore(attempt);
    expect(loaded).toEqual(attempt);
    expect(() => startUpgrade(loaded, chance, 7)).toThrow(/finish/i);
    const viewed = finishUpgrade(restore(loaded));
    expect(viewed.pendingUpgrade).toBeNull();
    expect(finishUpgrade(restore(viewed))).toEqual(viewed);
    expect(viewed.upgrades).toEqual([attempt.pendingUpgrade]);
    const opened = openCase(viewed, 'junkyard', 4);
    expect(opened.garage.map(({ id }) => id)).toEqual(['car-2', 'upgrade-1', 'car-3']);
    expect(restore(opened)).toEqual(opened);
  });

  it('trades exactly five unlocked copies from one tier for a guaranteed target', () => {
    const game = stocked(6);
    expect(quoteUpgrade(game.garage, trade)).toMatchObject({
      valid: true, required: 5, sourceValue: 50, targetValue: 40, chanceBps: 10000,
    });
    const result = startUpgrade(game, trade);
    expect(result.garage.map(({ id }) => id)).toEqual(['car-6', 'upgrade-1']);
    expect(result.selectedId).toBe('car-6');
    expect(result.coins).toBe(400);
    expect(result.pendingUpgrade).toMatchObject({ mode: 'trade', success: true, rollBps: null });
    expect(restore(result)).toEqual(result);
    expect(() => startUpgrade(game, { ...trade, sourceIds: trade.sourceIds.slice(0, 4) })).toThrow(/5/);
    expect(() => startUpgrade(stocked(5), trade)).toThrow(/spare|keep/i);
  });

  it('rejects locked, repeated, unavailable or mixed-tier source cars and protects the last car', () => {
    const game = stocked(6);
    const locked = toggleLock(game, 'car-1');
    expect(() => startUpgrade(locked, chance)).toThrow(/locked/i);
    expect(() => startUpgrade(game, { ...trade, sourceIds: ['car-1', ...trade.sourceIds.slice(0, 4)] })).toThrow(/same|once|unique/i);
    expect(() => startUpgrade(game, { ...chance, sourceIds: ['car-404'] })).toThrow(/unavailable/i);
    expect(() => startUpgrade(stocked(1), chance)).toThrow(/spare|keep/i);
    const mixedGarage = game.garage.map((car) => car.id === 'car-5' ? { ...car, carId: 'merovar-sprint' } : car);
    expect(() => startUpgrade({ ...game, garage: mixedGarage }, trade)).toThrow(/rarity|tier/i);
  });

  it('keeps existing activities exclusive while a reveal is pending', () => {
    const game = stocked(2);
    const pending = startUpgrade(game, chance, 7);
    expect(() => openCase(pending, 'junkyard', 4)).toThrow(/finish/i);
    expect(() => startRace(pending, 'drag', 'Balanced', 4)).toThrow(/finish/i);
    expect(() => sellCar(pending, 'car-2')).toThrow(/finish/i);
    expect(() => selectCar(pending, 'car-2')).toThrow(/finish/i);
    expect(() => startUpgrade(openCase(game, 'junkyard', 4), chance, 7)).toThrow(/finish/i);
  });

  it('keeps upgrade IDs unique after losses, sales and further rewards', () => {
    const first = finishUpgrade(startUpgrade(stocked(3), chance, 1));
    const second = finishUpgrade(startUpgrade(first, { ...chance, sourceIds: ['car-2'] }, 7));
    expect(second.upgrades.map(({ id }) => id)).toEqual(['upgrade-1', 'upgrade-2']);
    expect(second.garage.map(({ id }) => id)).toEqual(['car-3', 'upgrade-2']);
    const sold = sellCar(second, 'upgrade-2');
    expect(restore(sold)).toEqual(sold);
    const opened = finishCase(openCase(sold, 'rookie', 5), 'keep');
    expect(opened.coins).toBe(sold.coins - cases.rookie.price);
    expect(opened.garage.map(({ id }) => id)).toEqual(['car-3', 'car-4']);
  });

  it('migrates an in-flight v3 upgrade and excludes prize editions from targets', () => {
    const ready = stocked(2);
    const pending = startUpgrade(ready, chance, 7);
    expect(restore({ ...pending, version: 3 })).toEqual(pending);
    expect(() => startUpgrade(ready, { ...chance, targetId: 'edition-rookie' }, 7)).toThrow();
  });

  it.each([1, 2])('migrates v%s wallets, selection, locks, and pending cases', (version) => {
    const { upgrades: _history, pendingUpgrade: _pending, ...base } = stocked(2);
    const garage = base.garage.map((car) => ({ ...car, locked: true }));
    const existing = { ...base, version, garage, pendingCase: 'car-1', pendingCaseType: 'street' };
    const migrated = restore(existing);
    expect(migrated).toEqual({ ...existing, version: 4, upgrades: [], pendingUpgrade: null });
  });
});

it('persists 50% resale upgrades and enforces career, value and lock checks', () => {
  const ready = stocked(2);
  const choice = { ...chance, mode: 'double' as const };
  const win = startUpgrade(ready, choice, 7);
  expect(win.pendingUpgrade).toMatchObject({ success: true, chanceBps: 5000 });
  expect(restore(win)).toEqual(win);
  expect(startUpgrade(ready, choice, 1).garage).toHaveLength(1);
  expect(() => startUpgrade(toggleLock(ready, 'car-1'), choice)).toThrow(/lock/i);
  expect(() => startUpgrade(ready, { ...choice, targetId: 'thalven-gt' })).toThrow(/resale/i);
  const garage = ready.garage.map(entry => ({ ...entry, carId: 'kestovan-rx' }));
  const rare = { ...choice, targetId: 'thalven-gt' };
  expect(() => startUpgrade({ ...ready, garage }, rare)).toThrow(/Street League/);
  expect(quoteUpgrade(garage, rare, { ...ready.career, unlocked: ['rookie', 'street'] }).valid).toBe(true);
});
