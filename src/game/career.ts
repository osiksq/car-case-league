import { cars, type Car, type EventId, type Tactic } from './config';

export const leagueIds = ['rookie', 'street', 'pro', 'elite', 'master', 'legend'] as const;
export type LeagueId = typeof leagueIds[number];
export type CareerEventId = string;

export interface CareerEvent {
  id: CareerEventId;
  name: string;
  leagueId: LeagueId;
  eventId: EventId;
  rivalName: string;
  rivalCarId: string;
  difficulty: string;
  paceRatio: number;
  rivalVolatility: number;
  tactic: Tactic;
  boss: boolean;
}

interface Route {
  title: string;
  boss: string;
  edition: string;
  cars: string[];
  names: string[];
  // One fixed multiplier per rival in schedule order.
  pace: number[];
  finale: EventId;
}

const routes: Record<LeagueId, Route> = {
  rookie: {
    title: 'Rookie', boss: 'Juno Pike', edition: 'Dockside', finale: 'street',
    cars: ['petrel-s1', 'bravik-110', 'norwyn-kite', 'elden-boxer', 'merovar-sprint'],
    names: ['Depot Sprint', 'Foundry Loop', 'Freight Line', 'Market Square', 'Rain Check', 'Night Watch', 'Rail Split', 'Old Mill', 'Pier Run', 'Dockside Duel'],
    pace: [0.975, 1, 0.88, 0.997, 0.93, 1.034, 0.907, 1.014, 0.933, 0.785],
  },
  street: {
    title: 'Street', boss: 'Kira West', edition: 'Neon', finale: 'drag',
    cars: ['kestovan-rx', 'merovar-sprint', 'issara-twin', 'narvik-rally', 'thalven-gt'],
    names: ['Neon Straight', 'Harbor Loop', 'Bypass 9', 'After Hours', 'Blue Rain', 'Dock Shift', 'Signal Run', 'Tunnel Vision', 'Port Express', 'Neon Rush'],
    pace: [0.975, 0.985, 0.9884, 0.906, 1.2126, 1.005, 0.9624, 0.945, 0.9524, 0.8408],
  },
  pro: {
    title: 'Pro', boss: 'Silas Reed', edition: 'Summit', finale: 'circuit',
    cars: ['thalven-gt', 'kairox-r', 'krayden-t6', 'tavren-cup', 'nivaro-gtx'],
    names: ['Apex Sprint', 'Ridge Circuit', 'Skyline', 'Stone Steps', 'Cloudburst', 'Mountain Pass', 'Redline', 'Switchback', 'Upper Ridge', 'Summit Clash'],
    pace: [1.025, 0.95, 0.99, 0.988, 1.105, 0.99, 0.997, 1.04, 1.07, 1.016],
  },
  elite: {
    title: 'Elite', boss: 'Vera Frost', edition: 'Crown', finale: 'highway',
    cars: ['veldris-zenith', 'orvane-eclipse', 'nivaro-gtx', 'sorevik-t9', 'vantesso-corsa'],
    names: ['Crown Sprint', 'Summit Circuit', 'Glass Mile', 'City Lights', 'Silver Storm', 'Overnight', 'Ember Strip', 'Marble Bend', 'Royal Road', 'Crown Chase'],
    pace: [0.935, 0.97, 1.03, 0.957, 1.04, 0.91, 1.0458, 0.978, 0.8626, 0.9808],
  },
  master: {
    title: 'Master', boss: 'Rook Tan', edition: 'Tempest', finale: 'wet-circuit',
    cars: ['bramlock-900', 'vantesso-corsa', 'sorevik-t9', 'veldris-zenith', 'orvane-eclipse'],
    names: ['Jet Strip', 'Infield', 'Crosswind', 'Last Exit', 'Low Visibility', 'Long Haul', 'Full Boost', 'Hangar Ring', 'Slipstream', 'Tempest Run'],
    pace: [0.9806, 0.9569, 0.9841, 0.983, 1.51, 0.977, 1.0155, 1.0024, 1.041, 1.026],
  },
  legend: {
    title: 'Legend', boss: 'Ash Vega', edition: 'Eclipse', finale: 'endurance',
    cars: ['nythera-rift', 'orvane-eclipse', 'vantesso-corsa', 'veldris-zenith', 'nythera-rift'],
    names: ['Solar Flare', 'Gravity Well', 'Horizon', 'Midnight Grid', 'Monsoon', 'Dark Hours', 'Ignition', 'Orbit', 'First Light', 'Final Eclipse'],
    pace: [0.947, 0.96, 1.034, 1.018, 1.063, 0.99, 1.055, 1.04, 0.9413, 1.081],
  },
};

const schedule: EventId[] = ['drag', 'circuit', 'highway', 'street', 'wet-circuit', 'endurance', 'drag', 'circuit', 'highway'];
const drivers = ['Mara Vale', 'Noah Flint', 'Inez Torres', 'Ada Mercer', 'Luca Rook', 'Rin Sato', 'Arden Knox', 'Sera Voss', 'Eli Wolf'];
const tactics: Tactic[] = ['Push', 'Safe', 'Balanced', 'Safe', 'Balanced', 'Safe', 'Balanced', 'Push', 'Push', 'Balanced'];
export const careerEvents: Record<string, CareerEvent> = {};
export const leagues = {} as Record<LeagueId, { name: string; badge: string; eventIds: string[]; prize: Car; bossId: string }>;

for (const [level, leagueId] of leagueIds.entries()) {
  const route = routes[leagueId];
  const base = cars.find(car => car.id === route.cars.at(-1))!;
  const prize = { ...base, id: 'edition-' + leagueId, name: base.name + ' · ' + route.edition,
    stats: { ...base.stats, reliability: base.stats.reliability + 3 } };
  const eventIds = route.names.map((name, i) => {
    const id = name.toLowerCase().replaceAll(' ', '-');
    const boss = i === schedule.length;
    const eventId = boss ? route.finale : schedule[i];
    const rival = boss ? prize : cars.find(car => car.id === route.cars[i % 4])!;
    const legacy = level < 4 && i < 2;
    careerEvents[id] = {
      id, name, leagueId, eventId, boss, rivalCarId: rival.id,
      rivalName: boss ? route.boss : drivers[(level * 2 + i) % drivers.length],
      difficulty: boss ? 'Boss Battle' : route.title, tactic: tactics[i],
      paceRatio: route.pace[i],
      rivalVolatility: legacy ? (level === 3 ? (i ? .065 : .09) : .02) : level < 3 ? .045 : .065,
    };
    return id;
  });
  leagues[leagueId] = { name: route.title + ' League', badge: route.title + ' Crest', eventIds, prize, bossId: eventIds[9] };
}

export const allCars = [...cars, ...leagueIds.map(id => leagues[id].prize)];

export interface CareerProgress {
  completed: string[];
  unlocked: LeagueId[];
  stars: Record<string, number>;
}

export function createCareerProgress(): CareerProgress {
  return { completed: [], unlocked: ['rookie'], stars: {} };
}

export function isCareerEventId(value: unknown): value is string {
  return typeof value === 'string' && Object.hasOwn(careerEvents, value);
}

export function canEnter(progress: CareerProgress, event: CareerEvent) {
  return progress.unlocked.includes(event.leagueId) && (!event.boss ||
    leagues[event.leagueId].eventIds.slice(0, -1).every(id => progress.completed.includes(id)));
}

// Each objective is independent. Replays accumulate objectives, never duplicate them.
export function objectives(event: CareerEvent, tactic: Tactic, margin: number) {
  return 1 | (event.tactic === tactic ? 2 : 0) | (Math.round(margin * 100) >= 100 ? 4 : 0);
}

export function nextCompetition(progress: CareerProgress, current: CareerEvent) {
  const index = leagueIds.indexOf(current.leagueId);
  return leagueIds.slice(index).flatMap(id => leagues[id].eventIds)
    .find(id => !progress.completed.includes(id) && canEnter(progress, careerEvents[id]));
}

export function starCount(mask = 0) {
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
}

export function completeCareerEvent(progress: CareerProgress, id: string, mask: number, legacy = false): {
  progress: CareerProgress; award?: LeagueId;
} {
  const event = careerEvents[id];
  if (!canEnter(progress, event)) return { progress };
  const { leagueId } = event;
  const completed = progress.completed.includes(id) ? progress.completed : [...progress.completed, id];
  const stars = { ...progress.stars, [id]: progress.stars[id] | mask };
  const promoted = !progress.completed.includes(id) && (event.boss || (legacy &&
    leagues[leagueId].eventIds.slice(0, 2).every(key => completed.includes(key))));
  const next = leagueIds[leagueIds.indexOf(leagueId) + 1];
  const unlocked = promoted && (event.boss || leagueId !== 'elite') && next && !progress.unlocked.includes(next)
    ? [...progress.unlocked, next] : progress.unlocked;
  return { progress: { completed, stars, unlocked }, award: promoted ? leagueId : undefined };
}
