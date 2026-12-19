import type { LeagueId } from './career';

export const economy = {
  startingCoins: 60,
  raceRewardCooldownMs: 60_000,
  freeRaceWin: 18,
  lossReward: 0,
  career: {
    rookie: { firstWin: 190, replayWin: 48 },
    street: { firstWin: 575, replayWin: 105 },
    pro: { firstWin: 1_700, replayWin: 190 },
    elite: { firstWin: 3_800, replayWin: 420 },
    master: { firstWin: 4_200, replayWin: 420 },
    legend: { firstWin: 4_600, replayWin: 420 },
  } satisfies Record<LeagueId, { firstWin: number; replayWin: number }>,
};

const timeOrigin = performance.timeOrigin;
export const gameClockStartedAt = Math.floor(Number.isFinite(timeOrigin) && timeOrigin > 0
  ? timeOrigin
  : Date.now() - performance.now());

export function gameClockNow(): number {
  return gameClockStartedAt + Math.floor(performance.now());
}

export function cooldownRemainingMs(lastAt: number | null, duration: number, now: number): number {
  if (lastAt === null) return 0;
  return Math.max(0, Math.min(duration, lastAt + duration - now));
}
