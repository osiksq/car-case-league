import { leagues, type CareerProgress } from './career';
import { cars, type Car } from './config';

export const upgradeChance = 0.5;
export const upgradeHistoryLimit = 20;
export const upgradeModels = new Map(cars.map(car => [car.id, car]));
export interface UpgradeResult {
  id: number;
  sourceId: string;
  sourceCarId: string;
  targetCarId: string;
  roll: number;
  won: boolean;
}

export function isUpgradeTarget(source: Car, target: Car): boolean {
  return target.class !== 'Collector' && target.resaleValue * 2 >= source.resaleValue * 3
    && target.resaleValue <= source.resaleValue * 2;
}

export function upgradeTargets(source: Car): Car[] {
  return cars.filter(target => isUpgradeTarget(source, target))
    .sort((a, b) => b.resaleValue - a.resaleValue || a.name.localeCompare(b.name));
}

export function upgradeUnlock(target: Car, career: CareerProgress): string | null {
  switch (target.rarity) {
    case 'Rare': return career.unlocked.includes('street') ? null : 'Unlock Street League';
    case 'Epic': return career.unlocked.includes('pro') ? null : 'Unlock Pro League';
    case 'Legendary': return career.unlocked.includes('elite') ? null : 'Unlock Elite League';
    case 'Mythic': return leagues.elite.eventIds.every(id => career.completed.includes(id)) ? null : 'Earn the Elite Crest';
    default: return null;
  }
}
