import { caseIds, casePool, cases } from '../src/game/cases';
import { cars, rarities, type Rarity } from '../src/game/config';
import { createRandom } from '../src/game/random';
import { quoteUpgrade, tradeCounts, upgradeValues, type UpgradeMode } from '../src/game/upgrader';

const junkyard = cases.junkyard.odds;
const commonRate = junkyard.Common / 100;
const uncommonRate = junkyard.Uncommon / 100;
if (junkyard.Common + junkyard.Uncommon !== 100 || !commonRate || !uncommonRate) {
  throw new Error('The balance model expects Junkyard to supply Common and Uncommon cars.');
}
const sampleCount = 2_048;
const firstSeed = 505_000;
const openingSeconds = { full: 8, skip: 4 };

const carsByTier = rarities.map((rarity) => cars.filter((car) => car.rarity === rarity));
const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const display = (value: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);

const tiers = rarities.flatMap((source, index) => {
  if (source === 'Exotic') return [];
  const target = rarities[index + 1];
  const required = tradeCounts[source];
  if (required === undefined) throw new Error(`Missing trade inputs for ${source}`);
  const sourceCar = carsByTier[index][0];
  const targetCar = carsByTier[index + 1][0];
  const garage = Array.from({ length: required + 1 }, (_, n) => ({
    id: `car-${n + 1}`, carId: sourceCar.id, locked: false,
  }));
  const chance = quoteUpgrade(garage, { mode: 'chance', sourceIds: [garage[0].id], targetId: targetCar.id });
  const trade = quoteUpgrade(garage, { mode: 'trade', sourceIds: garage.slice(1).map((car) => car.id), targetId: targetCar.id });
  if (!chance.valid || !trade.valid) throw new Error(`Invalid simulator quote for ${source} → ${target}`);
  return [{ source, target, required, chance: chance.chanceBps / 10_000, multiplier: chance.multiplier }];
});

const resalePerDrop = rarities.reduce((sum, tier) => {
  const eligible = casePool('junkyard').filter((car) => car.rarity === tier);
  if (!eligible.length) return sum;
  return sum + junkyard[tier] / 100 * average(eligible.map((car) => car.resaleValue));
}, 0);

// Number of independent trials needed for the next success, including the successful trial.
function geometric(probability: number, random: () => number): number {
  if (probability === 1) return 1;
  return 1 + Math.floor(Math.log1p(-random()) / Math.log1p(-probability));
}

function simulateChance(targetRank: number, random: () => number) {
  let needed = 1;
  let attempts = 0;
  for (let rank = targetRank - 1; rank > 0; rank--) {
    let inputs = 0;
    for (let n = 0; n < needed; n++) inputs += geometric(tiers[rank].chance, random);
    attempts += inputs;
    needed = inputs;
  }
  const uncommonOutput = uncommonRate + commonRate * tiers[0].chance;
  let drops = 1; // Keep the starter for racing.
  for (let n = 0; n < needed; n++) {
    const trials = geometric(uncommonOutput, random);
    drops += trials;
    // A failed output here is necessarily a Common fed into an unsuccessful attempt.
    attempts += trials - Number(random() < uncommonRate / uncommonOutput);
  }
  return { drops, upgradeSeconds: { full: attempts * 5, skip: attempts * 3 } };
}

function simulateTrade(targetRank: number, random: () => number) {
  let needed = 1;
  let tradeSeconds = 0;
  for (let rank = targetRank - 1; rank > 0; rank--) {
    const { required } = tiers[rank];
    tradeSeconds += needed * (4 + required * .35);
    needed *= required;
  }
  let drops = 1; // Keep the starter for racing.
  let commons = 0;
  let commonsUsed = 0;
  const batch = tiers[0].required;
  while (needed > 0) {
    const commonRun = geometric(uncommonRate, random) - 1;
    const used = Math.min(commonRun, needed * batch - commons);
    drops += used;
    commons += used;
    const trades = Math.floor(commons / batch);
    commons -= trades * batch;
    commonsUsed += trades;
    needed -= trades;
    if (needed > 0) {
      drops++; // A direct Uncommon drop fills one slot in the same material bank.
      needed--;
    }
  }
  tradeSeconds += commonsUsed * (4 + batch * .35);
  return { drops, upgradeSeconds: { full: tradeSeconds, skip: tradeSeconds } };
}

function simulateUpgrades(mode: UpgradeMode, targetRank: number) {
  const simulation = mode === 'chance' ? simulateChance : simulateTrade;
  const samples = Array.from({ length: sampleCount }, (_, sample) => (
    simulation(targetRank, createRandom(firstSeed + targetRank * 10_000 + sample))
  ));
  const drops = samples.map((sample) => sample.drops).sort((a, b) => a - b);
  const p90 = drops[Math.ceil(sampleCount * .9) - 1];
  return {
    mean: average(drops),
    p90,
    full: average(samples.map((sample) => sample.drops * openingSeconds.full + sample.upgradeSeconds.full)) / 60,
    skip: average(samples.map((sample) => sample.drops * openingSeconds.skip + sample.upgradeSeconds.skip)) / 60,
  };
}

function tierPrices(rarity: Rarity, modelId?: string) {
  return caseIds.flatMap((id) => {
    const entry = cases[id];
    const rate = entry.odds[rarity] / 100;
    if (!entry.price || !rate) return [];
    const pool = casePool(id).filter((car) => car.rarity === rarity);
    if (modelId && !pool.some((car) => car.id === modelId)) return [];
    const probability = modelId ? rate / pool.length : rate;
    return [{ name: entry.name, probability, expectedCoins: entry.price / probability }];
  }).sort((a, b) => a.expectedCoins - b.expectedCoins || b.probability - a.probability);
}

export function reportUpgraderBalance(): string {
  const lines = [
    `The Upgrader calibration uses ${sampleCount} fixed seeds per rarity and strategy. The first Junkyard opening is reserved.`,
    '',
    '| Rarity | Models | Resale min / mean / max | Upgrade value |',
    '| --- | ---: | ---: | ---: |',
  ];
  for (const [index, rarity] of rarities.entries()) {
    const values = carsByTier[index].map((car) => car.resaleValue);
    lines.push(`| ${rarity} | ${values.length} | ${display(Math.min(...values))} / ${display(average(values))} / ${display(Math.max(...values))} | ${display(upgradeValues[rarity])} |`);
  }
  lines.push('', '| Transition | Target value multiplier | Chance | Trade inputs | Best chance resale per input | Guaranteed resale per input |',
    '| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const [index, tier] of tiers.entries()) {
    const maxTarget = Math.max(...carsByTier[index + 1].map((car) => car.resaleValue));
    lines.push(`| ${tier.source} → ${tier.target} | ${tier.multiplier.toFixed(2)}× | ${(tier.chance * 100).toFixed(2)}% | ${tier.required} | ${display(tier.chance * maxTarget)} | ${display(maxTarget / tier.required)} |`);
  }
  for (const mode of ['chance', 'trade'] as const) {
    lines.push('', `### ${mode === 'chance' ? 'Chance' : 'Guaranteed trade'}`, '',
      '| Target tier | Mean Junkyard openings | P90 openings | Mean minutes (full) | Mean minutes (Skip) |',
      '| --- | ---: | ---: | ---: | ---: |');
    for (let rank = 1; rank < rarities.length; rank++) {
      const stats = simulateUpgrades(mode, rank);
      lines.push(`| ${rarities[rank]} | ${display(stats.mean)} | ${display(stats.p90)} | ${display(stats.full)} | ${display(stats.skip)} |`);
    }
  }
  lines.push('', '| Target | Cheapest paid case by gross mean coins | Odds | Mean coins | Junkyard sales to fund, mean |',
    '| --- | --- | ---: | ---: | ---: |');
  for (const rarity of rarities) {
    const best = tierPrices(rarity)[0];
    if (best) lines.push(`| Any ${rarity} | ${best.name} | ${display(best.probability * 100)}% | ${display(best.expectedCoins)} | ${display(best.expectedCoins / resalePerDrop)} |`);
  }
  for (const model of ['bramlock-900', 'calderon-lm64']) {
    const car = cars.find((candidate) => candidate.id === model);
    if (!car) continue;
    const best = tierPrices(car.rarity, car.id)[0];
    if (best) lines.push(`| ${car.name} | ${best.name} | ${display(best.probability * 100)}% | ${display(best.expectedCoins)} | ${display(best.expectedCoins / resalePerDrop)} |`);
  }
  return lines.join('\n');
}
