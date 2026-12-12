import { describe, expect, it } from 'vitest';
import * as save from '../src/game/save';
import { createRandom } from '../src/game/random';
import { cars } from '../src/game/config';

const garage: save.OwnedCar[] = [
  { id: 'car-1', carId: 'petrel-s1', locked: false },
  { id: 'car-2', carId: 'bravik-110', locked: false },
];
const ready = () => ({ ...save.createGame(), garage, selectedId: 'car-2', progress: { casesOpened: 2, racesCompleted: 0 } });
const target = 'merovar-sprint';
const seed = (win: boolean) => Array.from({ length: 10 }, (_, n) => n).find(n => (createRandom(n)() < .5) === win)!;
const start = (state: save.GameState, wins = true, to = target, from = 'car-2') =>
  save.startUpgrade(state, from, to, seed(wins));

describe('×2 upgrades', () => {
  it('replaces its input on success without changing case count or coins', () => {
    const state = ready();
    const next = start(state);
    expect(next.garage).toEqual([garage[0], { ...garage[1], carId: target }]);
    expect(next.coins).toBe(state.coins);
    expect(next.progress).toEqual(state.progress);
    expect(next.pendingUpgrade?.won).toBe(true);
    expect(state.garage).toEqual(garage);
  });

  it('removes its input on failure and selects another car', () => {
    const next = start(ready(), false);
    expect(next.pendingUpgrade?.won).toBe(false);
    expect(next.garage).toEqual([garage[0]]);
    expect(next.selectedId).toBe('car-1');
  });

  it('rejects locked inputs, the last car, and ineligible targets', () => {
    expect(() => start({ ...ready(), garage: [garage[0], { ...garage[1], locked: true }] })).toThrow(/locked/i);
    expect(() => start({ ...ready(), garage: [garage[1]] })).toThrow(/last car/i);
    expect(() => start(ready(), true, 'velska-cargo')).toThrow(/target/i);
    expect(() => start(ready(), true, 'thalven-gt')).toThrow(/target/i);
    const higherInput = { ...ready(), garage: [garage[0], { ...garage[1], carId: target }] };
    expect(() => start(higherInput, true, 'dorsenne-v12')).toThrow(/target/i);
    expect(cars.find(car => car.id === target)?.resaleValue).toBe(47);
  });

  it('requires Street League for a Rare target without changing career progress', () => {
    const base = ready();
    const state = { ...base, garage: [garage[0], { ...garage[1], carId: 'ordane-sedan' }] };
    expect(() => start(state, true, 'thalven-gt')).toThrow(/career/i);
    const career: save.GameState['career'] = { completed: ['depot-sprint', 'foundry-loop'], unlocked: ['rookie', 'street'] };
    const next = start({ ...state, career }, true, 'thalven-gt');
    expect(next.pendingUpgrade?.targetCarId).toBe('thalven-gt');
    expect(next.career).toBe(career);
  });

  it('persists the result across reloads, blocks a second pending attempt, and keeps history', () => {
    const committed = start(ready());
    const reload = () => save.readSave({ getItem: () => JSON.stringify(committed) });
    expect(reload().pendingUpgrade).toEqual(committed.pendingUpgrade);
    expect(reload().garage).toEqual(committed.garage);
    expect(() => start(reload())).toThrow(/finish/i);
    const resolved = save.finishUpgrade(reload());
    expect(resolved.pendingUpgrade).toBeNull();
    expect(resolved.upgradeHistory).toEqual([committed.pendingUpgrade]);
    expect(save.finishUpgrade(resolved)).toBe(resolved);
  });

  it('keeps older saves intact and recovers malformed upgrade metadata', () => {
    const state = ready();
    const raw = { ...state, version: 2, pendingUpgrade: { invalid: true }, upgradeHistory: [null] };
    const loaded = save.readSave({ getItem: () => JSON.stringify(raw) });
    expect(loaded.garage).toEqual(state.garage);
    expect(loaded.pendingUpgrade ?? null).toBeNull();
    expect(loaded.upgradeHistory ?? []).toEqual([]);
  });
});
