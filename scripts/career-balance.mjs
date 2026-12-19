import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
try {
  const { tactics } = await vite.ssrLoadModule('/src/game/config.ts');
  const { allCars, careerEvents, leagueIds, leagues } = await vite.ssrLoadModule('/src/game/career.ts');
  const { simulateRace } = await vite.ssrLoadModule('/src/game/race.ts');
  const get = id => allCars.find(car => car.id === id);
  const runs = 1024;
  for (const [level, id] of leagueIds.entries()) {
    const models = [
      ['bravik-110', 'petrel-s1'], ['edition-rookie', 'thalven-gt'], ['edition-street', 'kairox-r'],
      ['edition-pro', 'vantesso-corsa'], ['edition-elite', 'orvane-eclipse'], ['vantesso-corsa', 'edition-master'],
    ][level];
    const route = leagues[id].eventIds.map(key => careerEvents[key]);
    console.log(id, 'Pace factors', route.map(event => +event.paceRatio.toFixed(4)));
    for (const model of models) {
      const rates = route.map(event => {
        const rival = { opponent: get(event.rivalCarId), name: event.rivalName, paceRatio: event.paceRatio, volatility: event.rivalVolatility };
        return Math.max(...tactics.map(tactic => {
          let wins = 0;
          for (let seed = 0; seed < runs; seed++) {
            if (simulateRace('sim', event.eventId, tactic, get(model), seed, rival).won) wins++;
          }
          return Math.round(1000 * wins / runs) / 10;
        }));
      });
      console.log(model, rates.join(' / '));
    }
  }
} finally {
  await vite.close();
}
