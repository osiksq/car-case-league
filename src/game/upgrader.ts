import { isUpgradeTarget, upgradeUnlock } from './double';
import { allCars, createCareerProgress } from './career';
import { cars, rarities, type Rarity } from './config';
import { createRandom } from './random';
import type { OwnedCar } from './save';

export type UpgradeMode = 'chance' | 'trade' | 'double';

export interface UpgradeSelection {
  mode: UpgradeMode;
  sourceIds: string[];
  targetId: string | null;
}

export interface UpgradeResult {
  id: string;
  mode: UpgradeMode;
  sourceCarIds: string[];
  targetId: string;
  chanceBps: number;
  rollBps: number | null;
  success: boolean;
}

interface UpgradeQuote {
  valid: boolean;
  reason: string;
  chanceBps: number;
  sourceValue: number;
  targetValue: number;
  multiplier: number;
  required: number;
}

export const upgradeValues: Readonly<Record<Rarity, number>> = {
  Common: 10,
  Uncommon: 40,
  Rare: 160,
  Epic: 600,
  Legendary: 2_400,
  Mythic: 10_500,
  Exotic: 45_000,
};

export const tradeCounts: Readonly<Partial<Record<Rarity, number>>> = {
  Common: 5,
  Uncommon: 6,
  Rare: 7,
  Epic: 8,
  Legendary: 9,
  Mythic: 10,
};

const carById = new Map(allCars.map((car) => [car.id, car]));
const chanceEfficiencyBps = 8_000;
const basisPoints = 10_000;

export function quoteUpgrade(garage: readonly OwnedCar[], selection: UpgradeSelection, career = createCareerProgress()): UpgradeQuote {
  const sourceIds = new Set(selection.sourceIds);
  const chosen = selection.sourceIds.map((id) => garage.find((car) => car.id === id));
  const sources = chosen.map((car) => car && carById.get(car.carId));
  const source = sources[0];
  const target = selection.targetId && carById.get(selection.targetId);
  const double = selection.mode === 'double';
  const required = selection.mode !== 'trade' ? 1 : source ? tradeCounts[source.rarity] ?? 0 : 0;
  const sourceValue = double ? source?.resaleValue ?? 0 : sources.reduce((total, car) => total + (car ? upgradeValues[car.rarity] : 0), 0);
  const targetValue = target ? (double ? target.resaleValue : upgradeValues[target.rarity]) : 0;
  const nextTier = Boolean(source && target && rarities.indexOf(target.rarity) === rarities.indexOf(source.rarity) + 1);
  const chanceBps = double ? 5000 : nextTier && source
    ? selection.mode === 'chance' ? Math.floor(chanceEfficiencyBps * upgradeValues[source.rarity] / targetValue) : basisPoints
    : 0;

  const quote = { valid: false, reason: '', chanceBps, sourceValue, targetValue, multiplier: sourceValue ? targetValue / sourceValue : 0, required };
  const reject = (reason: string): UpgradeQuote => ({ ...quote, reason });
  if (!double && selection.mode !== 'chance' && selection.mode !== 'trade') return reject('Choose a valid upgrade mode.');
  if (!chosen.length) return reject('Choose a car from your garage.');
  if (sourceIds.size !== chosen.length) return reject('Use each car only once.');
  if (sources.some((car) => !car) || !source) return reject('A selected car is unavailable.');
  if (chosen.some((car) => car?.locked)) return reject('Unlock the selected cars in your garage first. Locked cars cannot be used.');
  if (source.rarity === 'Exotic') return reject('Exotic cars are already at the highest rarity.');
  if (sources.some((car) => car?.rarity !== source.rarity)) return reject('Choose cars of the same rarity for a trade.');
  if (!garage.some(({ id }) => !sourceIds.has(id))) return reject('Keep at least one spare car in your garage.');
  if (!target || !cars.includes(target)) return reject('Choose a target from the next rarity.');
  if (double) {
    if (chosen.length !== 1 || !isUpgradeTarget(source, target)) return reject('Choose one car and a valid resale target.');
    const lock = upgradeUnlock(target, career);
    return lock ? reject(lock) : { ...quote, valid: true };
  }
  if (!nextTier) return reject('The target must be exactly one rarity higher.');
  if (chosen.length !== required) return reject(`Select exactly ${required} ${source.rarity} ${required === 1 ? 'car' : 'cars'}.`);
  return { ...quote, valid: true };
}

export function rollUpgrade(seed?: number): number {
  const random = createRandom(seed);
  const bucketSize = Math.floor(0x1_0000_0000 / basisPoints);
  // Reject the unused high values so each displayed basis point has equal weight.
  let value: number;
  do { value = Math.floor(random() * 0x1_0000_0000); } while (value >= bucketSize * basisPoints);
  return Math.floor(value / bucketSize);
}
