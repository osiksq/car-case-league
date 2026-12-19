import { canEnter, careerEvents, leagueIds, leagues, starCount, type LeagueId } from '../game/career';
import { events } from '../game/config';
import { raceRewardPreview, type GameState } from '../game/save';
import { carClipPath } from './race-car-art';
import { carImage, icon, money } from './components';

function stars(mask: number) {
  const count = starCount(mask);
  return `<span class="road-stars" aria-label="${count} of 3 stars"><b>${'★'.repeat(count)}</b>${'★'.repeat(3 - count)}</span>`;
}

export function careerScreen(game: GameState, selected?: LeagueId): string {
  const progress = game.career;
  const current = progress.unlocked.at(-1)!;
  const focus = selected ?? current;
  const league = leagues[focus];
  const boss = careerEvents[league.bossId];
  const won = (id: string) => progress.completed.includes(id);
  const available = progress.unlocked.includes(focus);
  const total = Object.values(progress.stars).reduce((sum, mask) => sum + starCount(mask), 0);
  const remaining = league.eventIds.slice(0, -1).filter(id => !won(id)).length;
  const next = leagueIds[leagueIds.indexOf(focus) + 1];
  const canChallenge = canEnter(progress, boss);
  return `<section class="road" data-league-theme="${focus}" aria-labelledby="screen-title">
    <div class="road-title"><div><small>Road to Glory</small><h1 id="screen-title" tabindex="-1">Career</h1></div>
      <div><strong data-testid="career-current-league">${leagues[current].name}</strong>
      <p>${progress.completed.length}/60 wins　<b>★ ${total}/180</b></p></div></div>
    <div class="road-map" role="group" aria-label="League map">
      ${leagueIds.map((id, i) => {
        const route = leagues[id];
        const wins = route.eventIds.filter(won).length;
        const open = progress.unlocked.includes(id);
        return `<button data-action="league" data-id="${id}" data-testid="career-league" data-league-id="${id}"
          aria-pressed="${focus === id}" data-league-theme="${id}">
          <small>0${i + 1}　${wins === 10 ? 'Completed' : open ? wins + '/10' : 'Locked'}</small>
          <strong>${route.name}</strong><progress value="${wins}" max="10" aria-label="${route.name} wins"></progress></button>`;
      }).join('')}
    </div>
    <section class="road-boss panel">
      <div><small>Boss battle　/　${events[boss.eventId].name}</small>
        <h2>${boss.rivalName}</h2>
        <p>${!available ? 'Beat the previous boss to unlock this league.' : won(boss.id) ? league.badge + ' earned' : remaining ? 'Win ' + remaining + ' more to challenge the boss' : next ? 'Win to reach ' + leagues[next].name : 'Win the championship'}</p>
        <button class="button button-primary" data-action="career-event" data-id="${boss.id}" ${canChallenge ? '' : 'disabled'}>
          ${icon(canChallenge ? 'races' : 'lock')}${won(boss.id) ? 'Replay' : 'Challenge'} · ${boss.name}</button>
      </div>
      <div class="road-prize" style="--outline:${carClipPath(league.prize.artIndex)}">${carImage(league.prize, true)}<div><small>${won(boss.id) ? 'Claimed' : 'Exclusive prize'}</small>
        <strong>${league.prize.name}</strong>${stars(progress.stars[boss.id])}</div></div>
    </section>
    <div class="road-caption"><h2>Race schedule</h2><p>★ Win　 ★ Match tactic　 ★ Win by 1+ point</p></div>
    <div class="road-events">${league.eventIds.slice(0, -1).map((id, i) => {
      const entry = careerEvents[id];
      const reward = raceRewardPreview(game, id);
      return `<button class="career-event panel" data-action="career-event" data-id="${id}" aria-label="${entry.name}" ${available ? '' : 'disabled'}>
        <span class="road-num">${won(id) ? '✓' : '0' + (i + 1)}</span>
        <span><strong>${entry.name}</strong><span>${events[entry.eventId].name} · ${entry.tactic}</span></span>
        <span>${stars(progress.stars[id])}<span>${!available ? 'Locked' : won(id) ? 'Replay' : '+' + money(reward.firstWin) + ' coins'}</span></span>
      </button>`;
    }).join('')}</div>
  </section>`;
}

export function careerAward(id: LeagueId, prize: boolean): string {
  const next = leagueIds[leagueIds.indexOf(id) + 1];
  return `<section class="career-award panel" data-testid="career-award" data-league-theme="${id}" aria-label="Career reward">
    ${icon('career')}<div><h3>${leagues[id].badge} earned</h3>
      <p>${prize ? leagues[id].prize.name + ' added to your garage. ' : ''}${!prize && id === 'elite' ? 'Defeat Vera Frost to enter Master League.' : next ? leagues[next].name + ' unlocked.' : 'Champion of the league series.'}</p>
    </div></section>`;
}
