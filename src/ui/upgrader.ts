import { allCars } from '../game/career';
import { cars, rarities, type Car } from '../game/config';
import type { GameState, OwnedCar } from '../game/save';
import { upgradeTargets, upgradeUnlock } from '../game/double';
import { quoteUpgrade, upgradeValues, type UpgradeResult, type UpgradeSelection } from '../game/upgrader';
import { runForegroundAnimation } from './animation-clock';
import { carImage, carStyle, escapeHtml, icon, money, rarityBadge } from './components';

export const upgradeGaragePageSize = 12;
const carById = new Map(allCars.map((car) => [car.id, car]));
const chanceText = (bps: number) => `${(bps / 100).toFixed(2)}%`;

function slot(side: 'source' | 'target', car: Car | undefined, count = 0) {
  const source = side === 'source';
  const label = source ? 'Your input' : 'Target reward';
  return `<section class="upg-slot upg-slot-${side} ${car ? carStyle(car) : 'upg-slot-empty'}" aria-label="${label}">
    <div class="upg-slot-cap"><span>${source ? 'INPUT' : 'TARGET'}</span>${car ? rarityBadge(car.rarity) : ''}</div>
    <div class="upg-slot-art">${car ? carImage(car, true) : `<div class="upg-placeholder" aria-hidden="true">${icon(source ? 'garage' : 'upgrader')}</div>`}</div>
    <div class="upg-slot-caption">
      <h2>${car ? escapeHtml(car.name) : source ? 'Select a car' : 'Select a target'}</h2>
      <p>${car && count > 1 ? `${count} cars selected`
        : car ? `${money(upgradeValues[car.rarity])} upgrade pts · ${money(car.resaleValue)} coins resale`
          : source ? 'From your garage' : 'From the catalog' }</p>
    </div>
  </section>`;
}

function dial(chance: number | null, trade: boolean, result: UpgradeResult | undefined, animating: boolean) {
  const roll = result?.rollBps;
  // Place the pointer at the center of the selected basis-point segment.
  const angle = roll === null || roll === undefined ? 0 : (roll + .5) * .036;
  const text = chance !== null ? chanceText(chance) : '—';
  const isPendingChance = result?.mode === 'chance' || result?.mode === 'double';
  return `<div class="upg-gauge">
    <div class="upg-dial" style="--upg-arc:${trade && animating ? 0 : (chance ?? 0) / 100}%;--upg-angle:${animating ? 0 : angle}deg" data-upg-dial>
      <span class="upg-ticks" aria-hidden="true"></span>
      <span class="upg-arc" aria-hidden="true"></span>
      <span class="upg-dial-index" aria-hidden="true"></span>
      ${isPendingChance ? '<span class="upg-needle" data-upg-needle aria-hidden="true"></span>' : ''}
      <div class="upg-dial-center"><span>${trade ? 'EXCHANGE' : 'SUCCESS CHANCE'}</span><strong data-testid="upg-odds">${text}</strong>
      ${trade && chance !== null ? '<span class="upg-guarantee">GUARANTEED</span>'
        : animating ? '<span class="upg-rolling">ROLLING</span>' : ''}</div>
    </div>
    ${trade ? '' : '<div class="upg-legend"><span><i></i>Success</span><span><i></i>Failure</span></div>'}
  </div>`;
}

function carOption(car: Car, action: 'upg-source' | 'upg-target', id: string, selected: boolean, status = '', disabled = false) {
  const source = action === 'upg-source';
  return `<button class="upg-option ${carStyle(car)}" type="button" data-action="${action}" data-id="${escapeHtml(id)}"
      data-testid="${source ? 'upg-source-option' : 'upg-target-option'}" aria-pressed="${selected}"${disabled ? ' disabled' : ''}>
    <span class="upg-option-art">${carImage(car)}${selected ? `<span class="upg-option-check" aria-hidden="true">${icon('check')}</span>` : ''}</span>
    <span class="upg-option-body"><strong>${escapeHtml(car.name)}</strong>
      <span class="upg-option-meta">${rarityBadge(car.rarity)}<span>${money(upgradeValues[car.rarity])} pts</span></span>
      ${status ? `<span class="upg-option-status">${status}</span>` : ''}
    </span>
  </button>`;
}

function garageOption(
  owned: OwnedCar, car: Car, picked: boolean, last: boolean, requiredRarity: Car['rarity'] | undefined, batchFull: boolean,
) {
  const status = owned.locked ? 'Locked' : last ? 'Last car' : car.rarity === 'Exotic' ? 'Top tier'
    : requiredRarity && car.rarity !== requiredRarity ? 'Other rarity' : batchFull && !picked ? 'Batch full' : '';
  return carOption(car, 'upg-source', owned.id, picked, status, Boolean(status));
}

function history(game: GameState) {
  const entries = game.upgrades.slice(-20).reverse();
  return `<section class="upg-history panel" aria-labelledby="upg-history-title" data-testid="upg-history">
    <div class="upg-panel-head"><h2 id="upg-history-title">${game.upgrades.length > 20 ? 'Recent history' : 'Upgrade history'}</h2></div>
    ${entries.length ? `<ul class="upg-history-list">${entries.map((entry) => {
      const target = carById.get(entry.targetId);
      const type = entry.mode === 'trade' ? 'Exchange' : chanceText(entry.chanceBps) + ' chance';
      return `<li><span class="upg-history-outcome${entry.success ? ' upg-history-success' : ''}">${entry.success ? 'Success' : 'Failed'}</span>
        <strong>${target ? escapeHtml(target.name) : 'Vehicle'}</strong>
        <span>${entry.sourceCarIds.length} ${entry.sourceCarIds.length === 1 ? 'car' : 'cars'} · ${type}</span></li>`;
    }).join('')}</ul>` : '<p class="upg-empty-note">Your completed operations will appear here.</p>'}
  </section>`;
}

function resultScreen(result: UpgradeResult, animating: boolean) {
  const source = carById.get(result.sourceCarIds[0]);
  const target = carById.get(result.targetId);
  const trade = result.mode === 'trade';
  const title = animating ? trade ? 'Exchanging' : 'Upgrading'
    : trade ? 'Exchange Complete' : result.success ? 'Upgrade Complete' : 'Upgrade Failed';
  const count = result.sourceCarIds.length;
  const details = animating ? 'The result is saved.' : result.success
    ? `${target ? escapeHtml(target.name) : 'The car'} was added to your garage.`
    : 'Your input car was consumed.';
  return `<section class="upg-screen" aria-labelledby="screen-title" data-testid="upg-result">
    <header class="upg-header"><div><p class="eyebrow">UPGRADER</p><h1 id="screen-title" tabindex="-1">${title}</h1></div></header>
    <div class="upg-stage panel${!animating && result.success ? ' upg-stage-success' : ''}" data-testid="upg-stage">
      <div class="upg-pair">
        ${slot('source', source, count)}
        ${dial(result.chanceBps, trade, result, animating)}
        ${slot('target', target)}
      </div>
      <div class="upg-controls">
        <p class="upg-result-detail">${details}${!animating && result.rollBps !== null
          ? ` <span>Roll ${chanceText(result.rollBps)} · Win below ${chanceText(result.chanceBps)}</span>` : ''}</p>
        <button class="button ${animating ? 'button-secondary' : 'button-primary'} upg-primary" type="button" data-action="${animating ? 'skip' : 'upg-continue'}">
          ${animating ? 'Skip Animation' : 'Continue'}
        </button>
      </div>
    </div>
  </section>`;
}

export function upgraderScreen(game: GameState, selection: UpgradeSelection, garagePage: number, animating: boolean) {
  if (game.pendingUpgrade) return resultScreen(game.pendingUpgrade, animating);
  const double = selection.mode === 'double';
  const trade = selection.mode === 'trade';
  const firstOwned = game.garage.find((owned) => owned.id === selection.sourceIds[0]);
  const source = firstOwned && carById.get(firstOwned.carId);
  const target = selection.targetId ? carById.get(selection.targetId) : undefined;
  const targets = source && double ? upgradeTargets(source) : source ? cars.filter((car) => car.rarity === rarities[rarities.indexOf(source.rarity) + 1]) : [];
  const quote = quoteUpgrade(game.garage, selection, game.career);
  const selected = new Set(selection.sourceIds);
  const batchFull = trade && quote.required > 0 && selected.size >= quote.required;
  const pageCount = Math.max(1, Math.ceil(game.garage.length / upgradeGaragePageSize));
  const page = Math.min(Math.max(0, garagePage), pageCount - 1);
  const pageStart = page * upgradeGaragePageSize;
  const garage = game.garage.slice(pageStart, pageStart + upgradeGaragePageSize);
  const multiplier = quote.multiplier > 0 && Number.isFinite(quote.multiplier) ? `${quote.multiplier.toFixed(2)}×` : '—';
  const chance = quote.chanceBps > 0 ? quote.chanceBps : null;
  return `<section class="upg-screen" aria-labelledby="screen-title">
    <header class="upg-header">
      <div><h1 id="screen-title" tabindex="-1">Upgrader</h1><p class="screen-description">${double ? '50% chance · Target resale 1.5–2× · No Collector targets' : 'Use spare cars to go up one rarity.'}</p></div>
      <div class="upg-mode" role="group" aria-label="Upgrade mode">
        <button type="button" data-action="upg-mode" data-id="chance" aria-pressed="${!trade && !double}">${icon('bolt')} Chance Upgrade</button>
        <button type="button" data-action="upg-mode" data-id="double" aria-pressed="${double}">×2 Resale</button>
        <button type="button" data-action="upg-mode" data-id="trade" aria-pressed="${trade}">${icon('check')} Guaranteed Exchange</button>
      </div>
    </header>
    <div class="upg-stage panel" id="upg-quote" tabindex="-1" data-testid="upg-stage">
      <div class="upg-pair">
        ${slot('source', source, selection.sourceIds.length)}
        ${dial(chance, trade, undefined, false)}
        ${slot('target', target)}
      </div>
      <div class="upg-controls">
        <dl class="upg-metrics">
          <div><dt>Input value</dt><dd>${quote.sourceValue > 0 ? `${money(quote.sourceValue)} ${double ? 'coins' : 'pts'}` : '—'}</dd></div>
          <div><dt>Target value</dt><dd>${quote.targetValue > 0 ? `${money(quote.targetValue)} ${double ? 'coins' : 'pts'}` : '—'}</dd></div>
          <div><dt>Value multiplier</dt><dd>${multiplier}</dd></div>
          ${trade ? `<div><dt>Cars selected</dt><dd>${selection.sourceIds.length} / ${quote.required || '—'}</dd></div>` : ''}
        </dl>
        <div class="upg-commit">
          <button class="button button-primary upg-primary" type="button" data-action="upg-start" aria-describedby="upg-disclosure"${quote.valid ? '' : ' disabled'}>
            ${icon(trade ? 'check' : 'upgrader')} ${trade ? 'Exchange' : 'Upgrade'}
          </button>
          <p id="upg-disclosure">${trade ? 'All selected cars are exchanged for the target car.' : 'Your chosen car is consumed on success or failure.'}</p>
        </div>
      </div>
      ${!quote.valid && selection.sourceIds.length && target && quote.reason ? `<p class="upg-validation">${escapeHtml(quote.reason)}</p>` : ''}
    </div>
    <div class="upg-choices">
      <section class="upg-inventory panel" aria-labelledby="upg-garage-title">
        <div class="upg-panel-head"><h2 id="upg-garage-title">Your garage</h2><span>${game.garage.length} ${game.garage.length === 1 ? 'car' : 'cars'}</span></div>
        ${trade && source ? `<div class="upg-pick-actions">
          <p class="upg-instruction">Select ${quote.required} unlocked ${source.rarity} cars.</p>
          <button type="button" class="button button-secondary" data-action="upg-clear">Clear selection</button>
        </div>` : ''}
        ${garage.length ? `<div class="upg-options">${garage.map((owned) => {
          const car = carById.get(owned.carId);
          return car ? garageOption(
            owned, car, selected.has(owned.id), game.garage.length === 1, trade ? source?.rarity : undefined, batchFull,
          ) : '';
        }).join('')}</div>` : '<p class="upg-empty-note">Open a Junkyard case to start building your garage.</p>'}
        ${pageCount > 1 ? `<div class="upg-pagination">
          <button type="button" class="button button-secondary" data-action="upg-page" data-id="prev"${page <= 0 ? ' disabled' : ''}>Previous</button>
          <span>Page ${page + 1} of ${pageCount}</span>
          <button type="button" class="button button-secondary" data-action="upg-page" data-id="next"${page >= pageCount - 1 ? ' disabled' : ''}>Next</button>
        </div>` : ''}
      </section>
      <section class="upg-inventory panel" aria-labelledby="upg-catalog-title">
        <div class="upg-panel-head"><h2 id="upg-catalog-title">Target catalog</h2>${targets.length && !double ? rarityBadge(targets[0].rarity) : ''}</div>
        ${targets.length ? `<div class="upg-options">${targets.map((car) => {
          const lock = double && upgradeUnlock(car, game.career);
          return carOption(car, 'upg-target', car.id, target?.id === car.id,
            lock || (double ? money(car.resaleValue) + ' coins' : ''), Boolean(lock));
        }).join('')}</div>`
          : '<p class="upg-empty-note">Choose a garage car with eligible targets.</p>'}
        ${quote.valid ? `<a class="button button-secondary upg-review" href="#upg-quote">Review ${trade ? 'exchange' : 'upgrade'}</a>` : ''}
      </section>
    </div>
    ${history(game)}
  </section>`;
}

export function animateUpgrade(root: HTMLElement, result: UpgradeResult, done: () => void): () => void {
  const gauge = root.querySelector<HTMLElement>('[data-upg-dial]');
  const guaranteed = result.mode === 'trade';
  const roll = result.rollBps ?? 0;
  const fullTurn = guaranteed ? 0 : 1080 + (roll + .5) * .036;
  const duration = guaranteed ? 700 : 2400;
  return runForegroundAnimation(gauge, (elapsed) => {
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    gauge?.style.setProperty('--upg-angle', `${fullTurn * eased}deg`);
    if (guaranteed) gauge?.style.setProperty('--upg-arc', `${eased * 100}%`);
    return progress === 1;
  }, done);
}
