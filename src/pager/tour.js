// The self-driving tour: moves the scrollbar from stop to stop and operates each demo along the way.
import { el } from './sims.js';

const TRAVEL = 4.6; // seconds between stops
const DRIFT = .1; // the camera keeps creeping while it lingers, so it never freezes
const soft = u => u * u * (3 - 2 * u);

// stay: seconds at the stop. acts: [seconds after arriving, what to do].
export const makeTour = ({ scenes, sections, position, moveTo, plans }) => {
  let on = false, stop = 0, t = 0, leg = 'stay', from = 0, done = 0, expected = -1;
  const label = el('span', {}), bar = el('i', {}), pill = el('button', { type: 'button', id: 'tour', hidden: '' }, bar, label);
  const last = scenes.length - 1, stay = i => plans[scenes[i].id]?.stay ?? 5;
  const show = () => { label.textContent = on ? 'Pause' : 'Carry on'; pill.setAttribute('aria-label', on ? 'Pause the tour' : 'Carry on with the tour'); pill.classList.toggle('on', on); };
  const pause = () => { if (!on) return; on = false; show(); };
  const start = () => {
    const p = position(); on = true; done = 0; t = 0; expected = -1; pill.hidden = false;
    stop = p > last - .15 ? 0 : Math.round(p); from = p > last - .15 ? 0 : p;
    if (p > last - .15) moveTo(0);
    leg = Math.abs(from - stop) > .02 ? 'join' : 'stay'; show();
  };
  const press = text => { const b = [...sections[stop].querySelectorAll('button, .seg label')].find(b => b.textContent.trim() === text && !b.disabled); b?.click(); };
  pill.onclick = () => on ? pause() : start();
  // Any sign that the visitor wants the wheel hands it straight back.
  const yours = e => { if (!pill.contains(e.target) && !e.target.closest?.('[data-tour]')) pause(); };
  for (const e of ['wheel', 'touchmove', 'pointerdown']) addEventListener(e, yours, { passive: true });
  addEventListener('keydown', e => { if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return; if ((e.key === 'Enter' || e.key === ' ') && (pill.contains(e.target) || e.target.closest?.('[data-tour]'))) return; pause(); });
  document.body.append(pill);
  return {
    start, pause, get on() { return on; }, get stop() { return stop; },
    update(dt) {
      if (!on) return;
      if (expected >= 0 && Math.abs(position() - expected) > .12) return pause();
      t += dt; let p;
      if (leg === 'join') { p = from + (stop - from) * soft(Math.min(1, t / 1.6)); if (t >= 1.6) { leg = 'stay'; t = 0; } }
      else if (leg === 'stay') {
        const acts = plans[scenes[stop].id]?.acts || []; while (done < acts.length && acts[done][0] <= t) { const a = acts[done++][1]; typeof a === 'string' ? press(a) : a(); }
        p = stop + DRIFT * Math.min(1, t / stay(stop));
        if (stop === last && t > 2) { on = false; pill.hidden = true; return; }
        if (t >= stay(stop)) { leg = 'go'; t = 0; }
      } else {
        const u = Math.min(1, t / TRAVEL); p = stop + DRIFT + (1 - DRIFT) * soft(u);
        if (u === 1) { stop++; done = 0; leg = 'stay'; t = 0; }
      }
      p = Math.min(last, p); moveTo(p); expected = p;
      bar.style.transform = `scaleX(${Math.min(1, p / last).toFixed(4)})`;
    },
  };
};
