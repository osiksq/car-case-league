import '../upgrader.css';
import type { Car } from '../game/config';
import type { GameState } from '../game/save';
import { upgradeChance, upgradeModels, upgradeTargets, upgradeUnlock, type UpgradeResult } from '../game/upgrader';
import { carImage, carStyle, escapeHtml, icon, money, pageHeading, rarityBadge } from './components';

function vehicle(label: string, car?: Car) {
  return `<article class="upgrade-vehicle panel ${car ? carStyle(car) : ''}">
    <p class="eyebrow">${label}</p>
    ${car ? `<div class="upgrade-art">${carImage(car)}</div>
      <h2>${escapeHtml(car.name)}</h2>
      <div class="upgrade-meta">${rarityBadge(car.rarity)}<span>${money(car.resaleValue)} coins resale</span></div>`
    : '<div class="upgrade-placeholder">No car selected</div>'}
  </article>`;
}

function dial(showChance: boolean, result?: UpgradeResult, spinning = false) {
  const pointer = result
    ? `<span class="upgrade-pointer${spinning ? ' is-spinning' : ''}" style="--upgrade-stop:${result.roll * 360}deg"></span>`
    : '';
  return `<div class="upgrade-meter">
    <div class="upgrade-dial" style="--upgrade-zone:${upgradeChance * 100}%">
      ${pointer}
      <div class="upgrade-dial-label">
        <strong data-testid="upgrade-chance">${showChance ? upgradeChance * 100 + '%' : '×2'}</strong>
        <span>${showChance ? 'Success chance' : 'Upgrade mode'}</span>
      </div>
    </div>
    <div class="upgrade-legend"><span>Success</span><span>Miss</span></div>
  </div>`;
}

export function upgraderScreen(game: GameState, sourceId: string | null, targetId: string | null) {
  const owned = game.garage.find(car => car.id === sourceId && !car.locked);
  const source = game.garage.length > 1 && owned ? upgradeModels.get(owned.carId) : undefined;
  const targets = source ? upgradeTargets(source) : [];
  const target = targets.find(car => car.id === targetId && !upgradeUnlock(car, game.career));
  const history = game.upgradeHistory ?? [];
  const ratio = source && target ? (target.resaleValue / source.resaleValue).toFixed(2) + '×' : 'Up to 2×';
  const unavailable = game.garage.length < 2 ? 'Keep one car for racing. Get a spare car to unlock upgrades.'
    : !source ? 'Select an unlocked garage car below.'
    : targets.length === 0 ? 'No eligible target for this car. Choose a different garage car.'
    : !target ? 'Choose a target worth 1.5–2× your car’s resale value. Higher rarities unlock in Career.'
    : 'Your car is lost if the upgrade fails. No coins are charged.';
  return `<section class="upgrader" aria-labelledby="screen-title">
    ${pageHeading('GARAGE LAB', 'Upgrader ×2', 'Use a spare car for a chance at a more valuable model.')}
    <div class="upgrade-stage">${vehicle('Your car', source)}${dial(Boolean(target))}${vehicle('Target car', target)}</div>
    <div class="upgrade-controls panel">
      <label for="upgrade-target">Target car
        <select id="upgrade-target" data-filter="upgradeTarget"${targets.length ? '' : ' disabled'}>
          <option value="">Choose a target</option>
          ${targets.map(car => {
            const unlock = upgradeUnlock(car, game.career);
            return `<option value="${escapeHtml(car.id)}"${car === target ? ' selected' : ''}${unlock ? ' disabled' : ''}>${escapeHtml(car.name)} · ${car.rarity} · ${money(car.resaleValue)} coins${unlock ? ` · ${unlock}` : ''}</option>`;
          }).join('')}
        </select>
      </label>
      <div class="upgrade-ratio"><small>Resale ratio</small><strong>${ratio}</strong></div>
      <button class="button button-primary" type="button" data-action="start-upgrade" aria-describedby="upgrade-hint"${target ? '' : ' disabled'}>${icon('upgrader')} Upgrade</button>
      <p class="action-hint" id="upgrade-hint">${unavailable}</p>
    </div>
    <section class="upgrade-garage panel" aria-labelledby="upgrade-garage-title">
      <h2 id="upgrade-garage-title">Choose a garage car</h2>
      ${game.garage.length === 0 ? '<p class="action-hint">Open the free Junkyard Case to start your garage.</p>'
      : `<div class="upgrade-garage-grid">${game.garage.map(entry => {
        const car = upgradeModels.get(entry.carId);
        if (!car) return '';
        return `<button class="upgrade-choice ${carStyle(car)}" type="button" data-action="upgrade-source"
          data-id="${escapeHtml(entry.id)}" aria-pressed="${sourceId === entry.id}"${entry.locked || game.garage.length < 2 ? ' disabled' : ''}>
          ${carImage(car)}<span><strong>${escapeHtml(car.name)}</strong>
          <small>${money(car.resaleValue)} coins${entry.locked ? ' · Locked' : ''}</small></span>
        </button>`;
      }).join('')}</div>`}
    </section>
    ${history.length ? `<section class="upgrade-garage panel" aria-labelledby="upgrade-history-title">
      <h2 id="upgrade-history-title">Recent upgrades</h2>
      <ol class="upgrade-history">${history.slice().reverse().map(entry =>
        `<li><strong class="${entry.won ? 'upgrade-win' : 'upgrade-miss'}">${entry.won ? 'Won' : 'Missed'}</strong>
          <span>${escapeHtml(upgradeModels.get(entry.sourceCarId)?.name ?? '')} → ${escapeHtml(upgradeModels.get(entry.targetCarId)?.name ?? '')}</span></li>`).join('')}</ol>
    </section>` : ''}
  </section>`;
}

export function upgradeResultScreen(result: UpgradeResult, spinning: boolean) {
  const source = upgradeModels.get(result.sourceCarId);
  const target = upgradeModels.get(result.targetCarId);
  const title = spinning ? 'Upgrade in progress' : result.won ? 'Upgrade successful' : 'Upgrade failed';
  const detail = spinning ? 'The wheel reveals your saved result.'
    : result.won ? `${target?.name ?? 'Your new car'} replaced the original car in your garage.`
    : `${source?.name ?? 'Your car'} was lost. Your coins and other cars are unchanged.`;
  return `<section class="upgrader" aria-labelledby="screen-title">
    ${pageHeading('GARAGE LAB · UPGRADER ×2', title, escapeHtml(detail))}
    <div class="upgrade-stage">${vehicle('Your car', source)}${dial(true, result, spinning)}${vehicle('Target car', target)}</div>
    <div class="button-row upgrade-result-actions">
      ${spinning ? '<button class="button button-secondary" type="button" data-action="skip">Skip Animation</button>'
      : '<button class="button button-primary" type="button" data-action="upgrade-back">Back to Upgrader</button>'}
    </div>
  </section>`;
}
