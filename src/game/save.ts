import { allCars } from './career';
import { events, stats, tactics, type EventId, type Tactic } from './config';
import {
  canEnter, objectives, leagues, leagueIds, careerEvents, completeCareerEvent, createCareerProgress, isCareerEventId,
  type CareerEvent, type CareerEventId, type CareerProgress,
} from './career';
import { casePrice, cases, drawCaseReward, type CaseId } from './cases';
import { cooldownRemainingMs, economy, gameClockNow, gameClockStartedAt } from './economy';
import { simulateRace, type RacePhase, type RaceResult } from './race';
import { quoteUpgrade, rollUpgrade, type UpgradeResult, type UpgradeSelection } from './upgrader';

export type { RaceResult } from './race';

export const storageKey = 'car-case-league.save';
const saveVersion = 4;
const carById = new Map(allCars.map((car) => [car.id, car]));

export interface OwnedCar {
  id: string;
  carId: string;
  locked: boolean;
}

interface EconomyTiming {
  lastSeenAt: number;
  raceRewardedAt: number | null;
}

export interface GameState {
  version: typeof saveVersion;
  coins: number;
  garage: OwnedCar[];
  selectedId: string | null;
  progress: { casesOpened: number; racesCompleted: number };
  career: CareerProgress;
  timing: EconomyTiming;
  races: RaceResult[];
  upgrades: UpgradeResult[];
  pendingCase: string | null;
  pendingCaseType?: CaseId;
  pendingRace: RaceResult | null;
  pendingUpgrade: UpgradeResult | null;
}

function createTiming(): EconomyTiming {
  return { lastSeenAt: 0, raceRewardedAt: null };
}

export function createGame(): GameState {
  return {
    version: saveVersion,
    coins: economy.startingCoins,
    garage: [],
    selectedId: null,
    progress: { casesOpened: 0, racesCompleted: 0 },
    career: createCareerProgress(),
    timing: createTiming(),
    races: [],
    upgrades: [],
    pendingCase: null,
    pendingRace: null,
    pendingUpgrade: null,
  };
}

function requireIdle(state: GameState): void {
  if (state.pendingCase || state.pendingRace) throw new Error('Finish the current case or race first.');
  if (state.pendingUpgrade) throw new Error('Finish the current upgrade first.');
}

function requireOwnedCar(state: GameState, id: string | null): OwnedCar {
  const car = state.garage.find((candidate) => candidate.id === id);
  if (!car) throw new Error('Choose a car from your garage first.');
  return car;
}

export function openCase(state: GameState, id: CaseId = 'junkyard', seed?: number, now = gameClockNow(), unlimited = false): GameState {
  requireIdle(state);
  const price = unlimited ? 0 : casePrice(id);
  if (state.coins < price) throw new Error('You do not have enough coins for this case.');
  const casesOpened = state.progress.casesOpened + 1;
  const reward = drawCaseReward(id, seed, id === 'junkyard' && state.garage.length === 0);
  const owned = { id: `car-${casesOpened}`, carId: reward.id, locked: false };
  const lastSeenAt = Math.max(state.timing.lastSeenAt, now);

  // Commit the debit, ownership and pending reveal together before animation.
  return {
    ...state,
    coins: state.coins - price,
    garage: [...state.garage, owned],
    selectedId: state.selectedId ?? owned.id,
    progress: { ...state.progress, casesOpened },
    timing: { ...state.timing, lastSeenAt },
    pendingCase: owned.id,
    pendingCaseType: id,
  };
}

export function finishCase(state: GameState, action: 'keep' | 'sell'): GameState {
  if (!state.pendingCase) return state;
  const resolved = { ...state, pendingCase: null };
  delete resolved.pendingCaseType;
  return action === 'sell' ? sellCar(resolved, state.pendingCase) : resolved;
}

export function startUpgrade(state: GameState, selection: UpgradeSelection, seed?: number): GameState {
  requireIdle(state);
  const quote = quoteUpgrade(state.garage, selection, state.career);
  if (!quote.valid || selection.targetId === null) throw new Error(quote.reason);

  const sourceIds = new Set(selection.sourceIds);
  const sourceCarIds = state.garage.filter(({ id }) => sourceIds.has(id)).map(({ carId }) => carId);
  const garage = state.garage.filter(({ id }) => !sourceIds.has(id));
  const selectedId = state.selectedId !== null && !sourceIds.has(state.selectedId) ? state.selectedId : garage[0].id;
  const id = `upgrade-${state.upgrades.length + 1}`;
  const rollBps = selection.mode !== 'trade' ? rollUpgrade(seed) : null;
  const success = rollBps === null || rollBps < quote.chanceBps;
  const result: UpgradeResult = {
    id, mode: selection.mode, sourceCarIds, targetId: selection.targetId, chanceBps: quote.chanceBps, rollBps, success,
  };
  if (success) garage.push({ id, carId: result.targetId, locked: false });

  // The reveal only presents the committed history and inventory.
  return { ...state, garage, selectedId, upgrades: [...state.upgrades, result], pendingUpgrade: result };
}

export function finishUpgrade(state: GameState): GameState {
  return state.pendingUpgrade ? { ...state, pendingUpgrade: null } : state;
}

export function selectCar(state: GameState, id: string): GameState {
  requireIdle(state);
  requireOwnedCar(state, id);
  return { ...state, selectedId: id };
}

export function toggleLock(state: GameState, id: string): GameState {
  requireIdle(state);
  const car = requireOwnedCar(state, id);
  return { ...state, garage: state.garage.map((item) => item.id === id ? { ...car, locked: !car.locked } : item) };
}

export function sellCar(state: GameState, id: string): GameState {
  requireIdle(state);
  const owned = requireOwnedCar(state, id);
  if (owned.locked) throw new Error('This car is locked. Unlock it before selling.');
  if (state.garage.length <= 1) throw new Error('You cannot sell your last car.');
  const car = carById.get(owned.carId);
  if (!car) throw new Error('This car cannot be sold.');

  const garage = state.garage.filter((item) => item.id !== id);
  return {
    ...state,
    coins: state.coins + car.resaleValue,
    garage,
    selectedId: state.selectedId === id ? garage[0].id : state.selectedId,
  };
}

export function raceRewardPreview(state: GameState, careerEventId?: CareerEventId, now = gameClockNow()) {
  const competition = careerEventId && careerEvents[careerEventId];
  const rewards = competition ? economy.career[competition.leagueId] : undefined;
  const firstWin = competition && canEnter(state.career, competition)
    && !state.career.completed.includes(competition.id) ? rewards?.firstWin ?? 0 : 0;
  return {
    firstWin,
    replayWin: rewards?.replayWin ?? economy.freeRaceWin,
    remainingMs: cooldownRemainingMs(state.timing.raceRewardedAt, economy.raceRewardCooldownMs, now),
  };
}

export function startRace(state: GameState, eventId: EventId, tactic: Tactic, seed?: number, now = gameClockNow(), shifts?: number[]): GameState {
  return raceSession(state, eventId, tactic, seed, now, undefined, shifts);
}

export function startCareerRace(state: GameState, id: CareerEventId, tactic: Tactic, seed?: number, now = gameClockNow(), shifts?: number[]): GameState {
  if (!isCareerEventId(id)) throw new Error('Choose a valid career competition.');
  const event = careerEvents[id];
  if (!canEnter(state.career, event)) throw new Error('This career league is locked.');
  return raceSession(state, event.eventId, tactic, seed, now, event, shifts);
}

function raceSession(state: GameState, eventId: EventId, tactic: Tactic, seed: number | undefined, now: number, competition?: CareerEvent, shifts?: number[]): GameState {
  requireIdle(state);
  const owned = requireOwnedCar(state, state.selectedId);
  const car = carById.get(owned.carId);
  if (!car) throw new Error('The selected car is unavailable.');
  if (!Object.hasOwn(events, eventId) || !tactics.includes(tactic)) throw new Error('Choose a valid race and tactic.');
  const opponent = competition && carById.get(competition.rivalCarId);
  if (competition && !opponent) throw new Error('The career rival is unavailable.');
  const rival = competition && opponent
    ? {
      opponent,
      name: competition.rivalName,
      paceRatio: competition.paceRatio,
      volatility: competition.rivalVolatility,
    }
    : undefined;
  const racesCompleted = state.progress.racesCompleted + 1;
  const result = simulateRace(`race-${racesCompleted}`, eventId, tactic, car, seed, rival, shifts);
  const payout = raceRewardPreview(state, competition?.id, now);
  let reward = economy.lossReward;
  let rewardReason: NonNullable<RaceResult['rewardReason']> = 'loss';
  if (result.won) {
    if (payout.firstWin > 0) {
      reward = payout.firstWin;
      rewardReason = 'first-clear';
    } else if (payout.remainingMs === 0) {
      reward = payout.replayWin;
      rewardReason = 'win';
    } else {
      rewardReason = 'cooldown';
    }
  }
  const mask = competition && result.won ? objectives(competition, tactic, result.playerScore - result.opponentScore) : 0;
  const { progress: career, award } = competition && result.won
    ? completeCareerEvent(state.career, competition.id, mask)
    : { progress: state.career, award: undefined };
  const prize = award && leagues[award].prize;
  const race: RaceResult = {
    ...result, reward, rewardReason,
    ...(competition ? { careerEventId: competition.id, objectives: mask } : {}),
    ...(award ? { careerAward: award, prizeId: prize?.id } : {}),
  };
  const lastSeenAt = Math.max(state.timing.lastSeenAt, now);

  // Commit the result, wallet and career progression before showing the reveal.
  return {
    ...state,
    garage: prize ? [...state.garage, { id: prize.id, carId: prize.id, locked: true }] : state.garage,
    coins: state.coins + race.reward,
    progress: { ...state.progress, racesCompleted },
    career,
    timing: {
      ...state.timing,
      lastSeenAt,
      raceRewardedAt: rewardReason === 'win' ? lastSeenAt : state.timing.raceRewardedAt,
    },
    races: [...state.races, race],
    pendingRace: race,
  };
}

export function finishRace(state: GameState): GameState {
  return state.pendingRace ? { ...state, pendingRace: null } : state;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isNumberInRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}

function isCarId(value: unknown): value is string {
  return typeof value === 'string' && carById.has(value);
}

function isOwnedCar(value: unknown): value is OwnedCar {
  return isObject(value) && typeof value.id === 'string' && (/^(car|upgrade)-[1-9]\d*$/.test(value.id)
      || leagueIds.some(id => leagues[id].prize.id === value.id && value.id === value.carId))
    && isCarId(value.carId) && typeof value.locked === 'boolean';
}

function isRacePhase(value: unknown): value is RacePhase {
  return isObject(value) && isNumberInRange(value.player, 100) && isNumberInRange(value.opponent, 100);
}

function isScoreDelta(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 120;
}

function isValidBreakdown(value: unknown): boolean {
  if (!isObject(value)) return false;
  const { stats: gaps, tacticDelta, playerVariation, rivalPaceDelta, rivalVariation } = value;
  return isObject(gaps) && stats.every((stat) => isScoreDelta(gaps[stat]))
    && [tacticDelta, playerVariation, rivalPaceDelta, rivalVariation].every(isScoreDelta);
}

function isRaceResult(value: unknown): value is RaceResult {
  return isObject(value) && typeof value.id === 'string' && /^race-[1-9]\d*$/.test(value.id)
    && typeof value.eventId === 'string' && Object.hasOwn(events, value.eventId)
    && tactics.some((tactic) => tactic === value.tactic)
    && isCarId(value.playerCarId) && isCarId(value.opponentCarId) && typeof value.won === 'boolean'
    && isCount(value.reward) && isNumberInRange(value.playerScore, 120) && isNumberInRange(value.opponentScore, 120)
    && (value.shifts === undefined || (value.eventId === 'drag' && Array.isArray(value.shifts)
      && value.shifts.length === 3 && value.shifts.every(shift => isNumberInRange(shift, 1))))
    && typeof value.explanation === 'string'
    && Array.isArray(value.phases) && value.phases.length >= 2 && value.phases.every(isRacePhase);
}

function hasValidCaseMetadata(value: Record<string, unknown>): boolean {
  return value.pendingCaseType === undefined || (value.pendingCase !== null
    && typeof value.pendingCaseType === 'string' && Object.hasOwn(cases, value.pendingCaseType));
}

function isUpgradeResult(value: unknown): value is UpgradeResult {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.success !== 'boolean' || !isCarId(value.targetId)
    || !Array.isArray(value.sourceCarIds) || !value.sourceCarIds.length || !value.sourceCarIds.every(isCarId)) return false;
  if (value.mode === 'trade') return value.sourceCarIds.length > 1 && value.rollBps === null && value.chanceBps === 10_000 && value.success;
  return (value.mode === 'chance' || (value.mode === 'double' && value.chanceBps === 5000)) && value.sourceCarIds.length === 1
    && isCount(value.chanceBps) && value.chanceBps > 0 && value.chanceBps < 10_000
    && isCount(value.rollBps) && value.rollBps < 10_000 && value.success === (value.rollBps < value.chanceBps);
}

type StoredGame = Omit<GameState, 'career' | 'version' | 'timing' | 'upgrades' | 'pendingUpgrade'> & { timing?: unknown } & (
  { version: 1 | 2 } | ({ version: 3 | typeof saveVersion } & Pick<GameState, 'upgrades' | 'pendingUpgrade'>)
);

function isSave(value: unknown): value is StoredGame {
  if (!isObject(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== saveVersion) || !isCount(value.coins)) return false;
  if (!isObject(value.progress) || !isCount(value.progress.casesOpened) || !isCount(value.progress.racesCompleted)) return false;
  if (!Array.isArray(value.garage) || !value.garage.every(isOwnedCar)) return false;
  if (!Array.isArray(value.races) || !value.races.every(isRaceResult)) return false;
  const garageIds = new Set(value.garage.map(({ id }) => id));
  const { casesOpened, racesCompleted } = value.progress;
  const upgrades: UpgradeResult[] = (value.version === 3 || value.version === saveVersion) && Array.isArray(value.upgrades) ? value.upgrades : [];
  if ((value.version === 3 || value.version === saveVersion) && (!Array.isArray(value.upgrades)
    || upgrades.some((result, index) => !isUpgradeResult(result) || result.id !== `upgrade-${index + 1}`))) return false;
  if (garageIds.size !== value.garage.length || value.garage.some(({ id, carId }) => {
    if (id.startsWith('car-')) return Number(id.slice(4)) > casesOpened;
    if (id.startsWith('edition-')) return false;
    const upgrade = upgrades[Number(id.slice('upgrade-'.length)) - 1];
    return !upgrade?.success || upgrade.targetId !== carId;
  })) return false;
  if ((value.version === 3 || value.version === saveVersion) && value.pendingUpgrade !== null) {
    const last = upgrades.at(-1);
    if (!isObject(value.pendingUpgrade) || !last || value.pendingUpgrade.id !== last.id
      || value.pendingCase !== null || value.pendingRace !== null
      || (last.success && !garageIds.has(last.id))) return false;
  }
  if (casesOpened > 0 && value.garage.length === 0) return false;
  if (value.garage.length ? typeof value.selectedId !== 'string' || !garageIds.has(value.selectedId) : value.selectedId !== null) return false;
  if (value.pendingCase !== null && (typeof value.pendingCase !== 'string' || !garageIds.has(value.pendingCase))) return false;
  if (!hasValidCaseMetadata(value)) return false;
  if (value.races.length !== racesCompleted || value.races.some(({ id }, index) => id !== `race-${index + 1}`)) return false;
  return value.pendingRace === null || (value.pendingCase === null && isRaceResult(value.pendingRace)
    && value.pendingRace.id === value.races.at(-1)?.id);
}

function recoverTiming(timing: unknown, now: number, clockStartedAt: number): EconomyTiming {
  if (!isObject(timing) || !isCount(timing.lastSeenAt)) return createTiming();
  const recordedAt = timing.lastSeenAt;
  // A clock correction between page loads must not create a wait longer than
  // the original cooldown. Rebase against the current page's monotonic clock.
  const shiftedAt = recordedAt > now ? Math.min(now, clockStartedAt) : recordedAt;
  const recoverTimestamp = (timestamp: unknown) => isCount(timestamp) && timestamp <= recordedAt
    ? Math.max(0, timestamp - (recordedAt - shiftedAt))
    : null;
  return {
    lastSeenAt: shiftedAt,
    raceRewardedAt: recoverTimestamp(timing.raceRewardedAt),
  };
}

function parseSave(raw: string | null): unknown {
  try {
    return raw === null ? null : JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function readSave(
  storage: Pick<Storage, 'getItem'>, key = storageKey, now = gameClockNow(), clockStartedAt = gameClockStartedAt,
): GameState {
  try {
    const value = parseSave(storage.getItem(key));
    if (isObject(value) && !hasValidCaseMetadata(value)) delete value.pendingCaseType;
    if (!isSave(value)) return createGame();
    // Recorded wins are authoritative so old saves and corrupted career metadata
    // can be restored without changing the wallet or handing out awards again.
    let career = createCareerProgress();
    const races = value.races.map(({ careerEventId, careerAward: _award, ...race }): RaceResult => {
      if (race.breakdown !== undefined && !isValidBreakdown(race.breakdown)) delete race.breakdown;
      if (!isCareerEventId(careerEventId) || careerEvents[careerEventId].eventId !== race.eventId) return race;
      const mask = objectives(careerEvents[careerEventId], race.tactic, race.playerScore - race.opponentScore);
      const completion = race.won ? completeCareerEvent(career, careerEventId, mask, race.objectives === undefined) : { progress: career, award: undefined };
      career = completion.progress;
      return { ...race, careerEventId, ...(completion.award ? { careerAward: completion.award } : {}) };
    });
    return {
      ...value,
      version: saveVersion,
      timing: value.version === 1 ? createTiming() : recoverTiming(value.timing, now, clockStartedAt),
      career,
      races,
      upgrades: (value.version === 3 || value.version === saveVersion) ? value.upgrades : [],
      pendingRace: value.pendingRace ? races.at(-1) ?? null : null,
      pendingUpgrade: (value.version === 3 || value.version === saveVersion) && value.pendingUpgrade ? value.upgrades.at(-1) ?? null : null,
    };
  } catch {
    return createGame();
  }
}

export function writeSave(
  storage: Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem'>>,
  state: GameState,
  key = storageKey,
): void {
  const existing = parseSave(storage.getItem?.(key) ?? null);
  if (isObject(existing) && isCount(existing.version) && existing.version > saveVersion) {
    throw new Error('This save belongs to a newer version of Car Case League.');
  }
  storage.setItem(key, JSON.stringify(state));
}
