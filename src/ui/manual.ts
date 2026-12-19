import type { Car } from '../game/config';
import type { RaceCue } from './race-scene';
import { carImage } from './components';
import { runForegroundAnimation } from './animation-clock';

export function manualDrag(car: Car, sound: { cue(event: RaceCue): void; stop(): void }, finish: (inputs: number[]) => void) {
  const panel = document.createElement('dialog');
  panel.className = 'shift-desk panel';
  panel.setAttribute('aria-label', 'Manual Drag Race');
  panel.innerHTML = `<small>DRAG RACE　 /　 MANUAL</small>
    ${carImage(car, true)}
    <h2>Gear 1</h2><p aria-live="polite">Shift in green · 72–90%</p>
    <div class="rev-track"><i></i></div>
    <button class="button button-primary">Shift up</button>
    <p>Space or tap · Three shifts · ±1 point each</p>`;
  document.body.append(panel);
  const title = panel.querySelector('h2')!;
  const feedback = panel.querySelector('p')!;
  const needle = panel.querySelector('i')!;
  const button = panel.querySelector('button')!;
  const inputs: number[] = [];
  let rpm = 0;
  let elapsed = 0;
  let last = 0;
  const durations = [1800, 2050, 2300];
  const shift = () => {
    if (inputs.length >= 3 || rpm < .08) return;
    inputs.push(rpm);
    last = elapsed;
    sound.cue({ type: 'shift' });
    feedback.textContent = rpm < .72 ? 'Early  −1' : rpm > .9 ? 'Late  −1' : 'Perfect  +1';
    rpm = 0;
    button.disabled = inputs.length === 3;
  };
  panel.addEventListener('keydown', event => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) shift();
    }
  });
  button.onclick = shift;
  panel.showModal();
  sound.cue({ type: 'start' });
  const stop = runForegroundAnimation(panel, time => {
    elapsed = time;
    if (inputs.length === 3) return time - last >= 500;
    rpm = Math.min(1, Math.round(100 * (time - last) / durations[inputs.length]) / 100);
    title.textContent = 'Gear ' + (inputs.length + 1) + '　 /　' + Math.round(100 * rpm) + '%';
    needle.style.left = rpm * 100 + '%';
    sound.cue({ type: 'engine', pace: .2 + rpm * .8 });
    if (rpm === 1) shift();
    return false;
  }, () => {
    close();
    finish(inputs);
  });
  function close() {
    stop();
    sound.stop();
    panel.remove();
  }
  panel.oncancel = close;
  return close;
}
