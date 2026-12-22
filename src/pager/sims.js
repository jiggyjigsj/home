import * as THREE from 'three';
import { routes, lane, Path, fleetPos, workers, slots, cans, prs, chips } from './layout.js';
import { label } from './paint.js';

const C = { amber: new THREE.Color('#ff86cf').multiplyScalar(1.7), ok: new THREE.Color('#7dffe0').multiplyScalar(1.5), bad: new THREE.Color('#ff3a1c').multiplyScalar(2.2), white: new THREE.Color('#dfe6ff').multiplyScalar(1.6), off: new THREE.Color('#20263f') };
const CHIP = { idle: new THREE.Color('#262a38'), done: new THREE.Color('#11131b'), out: new THREE.Color('#4a5170') };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* ---- small DOM kit ---- */
const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : k === 'class' ? e.className = a[k] : a[k] === true ? e.setAttribute(k, '') : a[k] !== false && e.setAttribute(k, a[k]); e.append(...kids); return e; };
let uid = 0;
const seg = (legend, opts, cur, on) => { const n = 'seg' + uid++; return el('fieldset', { class: 'seg' }, el('legend', {}, legend), el('div', {}, ...opts.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: n, value: v, checked: v === cur, onchange: () => on(v) }), el('span', {}, t))))); };
const btn = (t, on, cls = '') => el('button', { type: 'button', class: 'btn ' + cls, onclick: on }, t);
const stats = defs => { const m = {}, d = el('dl', { class: 'stats' }, ...Object.entries(defs).map(([k, t]) => el('div', {}, el('dt', {}, t), m[k] = el('dd', {}, '0')))); d.set = (k, v) => { v = String(v); if (m[k].textContent !== v) m[k].textContent = v; }; return d; };
const live = t => { const p = el('p', { class: 'result', 'aria-live': 'polite' }, t); p.say = t => { if (p.textContent !== t) p.textContent = t; }; return p; };
const row = (...k) => el('div', { class: 'row' }, ...k);

export function makeSims(P) {
  const { parts, packets } = P;
  const pk = { begin() { packets.n = 0; }, put(x, z, a, c, y = .03, s = 1) { if (packets.n < 260) { packets.m.setColorAt(packets.n, c); packets.set(packets.n++, x, y, z, { ry: a, sx: s, sy: s, sz: s }); } }, end() { packets.done(); packets.m.instanceColor.needsUpdate = true; } };

  /* ================= fleet ================= */
  const fleet = (() => {
    const N = 200, st = new Float32Array(N).fill(-1), done = new Uint8Array(N);  // st: progress of this cluster's patch, -1 idle
    let batch = 10, next = 0, wave = 0, running = false, low = 100, seen = false, start = 0, clock = 0;
    const S = stats({ done: 'Patched', now: 'Serving now', low: 'Lowest point' }), R = live('Ready to patch 200 clusters.');
    const go = () => { st.fill(-1); done.fill(0); next = 0; wave = 0; low = 100; running = true; start = clock; R.say(`Patching ${batch} at a time.`); };
    const paint = () => { let busy = 0, d = 0;
      for (let i = 0; i < N; i++) { const u = st[i], act = u >= 0 && u < 1, [x, z] = fleetPos(i); if (act) busy++; if (done[i]) d++;
        const h = act ? Math.sin(Math.PI * u) : 0; parts.fleet.set(i, x, .022 + h * .2, z, { rx: act ? smooth(u) * Math.PI * 2 : 0 }); parts.fleetLed.set(i, x, .042 + h * .2, z, { sx: act ? .001 : 1 });
        parts.fleet.m.setColorAt(i, act ? CHIP.out : done[i] ? CHIP.done : CHIP.idle); parts.fleetLed.m.setColorAt(i, done[i] ? C.ok : C.amber); }
      for (const b of [parts.fleet, parts.fleetLed]) { b.m.instanceMatrix.needsUpdate = true; b.m.instanceColor.needsUpdate = true; }
      const now = Math.round((N - busy) / 2); low = Math.min(low, now); S.set('done', `${d} of 200`); S.set('now', now + '%'); S.set('low', low + '%'); };
    paint();
    return { ui: () => [row(seg('Clusters at once', [['10', '10'], ['50', '50'], ['100', '100']], '10', v => batch = +v), btn('Patch the fleet', go, 'primary')), S, R],
      update(dt, on) { clock += dt; if (on && !seen) { seen = true; setTimeout(go, 500); } if (!running) return;
        let act = 0; for (let i = 0; i < next; i++) if (st[i] < 1) { st[i] = Math.min(1, st[i] + dt / .5); if (st[i] >= 1) done[i] = 1; else if (st[i] >= 0) act++; else act++; }
        if (!act) { if (next >= N) { running = false; paint(); R.say(`Finished in ${wave} waves. ${low}% of the fleet was serving at the lowest point.`); return; }
          for (let k = 0; k < batch && next < N; k++, next++) st[next] = -k * .004; wave++; }
        paint(); },
      tags: () => [], busy: () => running, go };
  })();

  /* ================= delivery ================= */
  const delivery = (() => {
    const pa = new Path(routes.inStable), pb = new Path(routes.inCanary); let pks = [], acc = 0, w = 0, plan = 'canary', build = 'bad', phase = 'idle', t = 0, errs = 0, served = 0, flash = 0; const last = {};
    const S = stats({ w: 'Traffic on new build', err: 'Errors people saw' }), R = live('Version 1 is taking all the traffic.');
    const go = () => { errs = 0; t = 0; phase = 'roll'; w = plan === 'canary' ? .1 : 1; R.say(plan === 'canary' ? 'New build is live for 10% of requests.' : 'New build is live for everyone.'); };
    const cmp = () => last.canary != null && last.all != null ? ` Canary: ${last.canary} errors. All at once: ${last.all}.` : '';
    return { ui: () => [row(seg('Build', [['good', 'Good'], ['bad', 'Bad']], 'bad', v => build = v), seg('Release', [['canary', 'Canary'], ['all', 'All at once']], 'canary', v => plan = v)), row(btn('Ship it', go, 'primary'), S), R],
      update(dt, on) { if (!on) return; t += dt; flash = Math.max(0, flash - dt * 3);
        if (phase === 'roll') {
          if (errs >= 3 && !this.tr) this.tr = t + (plan === 'canary' ? .3 : 1.4);
          if (this.tr && t > this.tr) { w = 0; this.tr = 0; phase = 'drain'; t = 0; R.say('Errors crossed the limit. Rolling back.'); }
          else if (build === 'good' && plan === 'canary') { if (t > 7 && w < 1) { w = 1; R.say('Healthy at 50%. Moving to everyone.'); } else if (t > 3.5 && w < .5) { w = .5; R.say('Healthy at 10%. Moving to 50%.'); } if (t > 10) { phase = 'idle'; R.say('Version 2 is live. No errors along the way.'); } }
          else if (build === 'good' && t > 4) { phase = 'idle'; R.say('Version 2 is live. This time the build was good.'); }
        }
        if (phase === 'drain' && !pks.some(p => p.c)) { phase = 'idle'; last[plan] = errs; R.say(`Back on version 1 after ${errs} failed requests.${cmp()}`); }
        acc += dt * 16; while (acc > 1) { acc--; pks.push({ u: 0, c: Math.random() < w, bad: build === 'bad' && phase === 'roll' }); }
        pk.begin(); for (const p of pks) { p.u += dt / 1.7; const [x, z, a] = (p.c ? pb : pa).at(p.u); if (p.u >= 1) { served++; if (p.c && p.bad) { errs++; flash = 1; } } pk.put(x, z, a, p.c ? (p.bad && p.u > .82 ? C.bad : C.amber) : C.white); } pk.end(); pks = pks.filter(p => p.u < 1);
        parts.canary.position.y = flash * .03 * Math.sin(t * 60);
        S.set('w', Math.round(w * 100) + '%'); S.set('err', errs); },
      tags: () => [['Current version', [-1.6, .2, .05]], ['New build', [-1.6, .2, 1.05], w > 0 ? 'hot' : '']], busy: () => true };
  })();

  /* ================= previews ================= */
  const previews = (() => {
    const names = ['Faster search', 'New cart', 'Fix login', 'Bigger photos', 'Store hours', 'Saved lists']; let n = 101, seen = false;
    const s = parts.slots.map(() => ({ on: false, a: 0, t: 0, n: 0 })); const S = stats({ open: 'Environments running', wk: 'Pods running' }), R = live('No pull requests open.');
    const paint = i => { const g = parts.slots[i], c = label([], { w: 1024, h: 462 }), x = c.image.getContext('2d'); x.clearRect(0, 0, 1024, 462); x.fillStyle = '#2a0f3c'; x.fontStretch = 'expanded'; x.font = '800 58px "Mona Sans Variable"'; x.fillText(`PR ${s[i].n}`, 40, 84); x.fontStretch = 'normal'; x.font = '500 46px "Mona Sans Variable"'; x.fillText(names[(s[i].n - 101) % names.length], 330, 82); g.userData.text.material.map?.dispose(); g.userData.text.material.map = c; c.needsUpdate = true; };
    const open = (i = s.findIndex(q => !q.on && q.a < .05)) => { if (i < 0) return R.say('All four sockets are in use. Merge one to free it.'); Object.assign(s[i], { on: true, t: 0, n: n++ }); paint(i); R.say(`PR ${s[i].n} is starting: namespace, seeded database, web and worker.`); };
    const merge = (i = s.reduce((b, q, k) => q.on && (b < 0 || q.n < s[b].n) ? k : b, -1)) => { if (i < 0 || !s[i].on) return R.say('Nothing to merge yet.'); s[i].on = false; R.say(`PR ${s[i].n} merged. Its whole environment is gone.`); };
    return { ui: () => [row(btn('Open a pull request', () => open(), 'primary'), btn('Merge the oldest', () => merge())), S, R], open, merge, toggle: i => s[i].on ? merge(i) : open(i),
      update(dt, on, near) { if (on && !seen) { seen = true; setTimeout(() => open(0), 300); setTimeout(() => open(1), 1300); }
        let o = 0; s.forEach((q, i) => { const g = parts.slots[i], p = slots[i]; q.t += dt; q.a = clamp(q.a + (q.on ? 1 : -1.3) * dt / 1.1); const e = q.on ? 1 - Math.pow(1 - q.a, 3) : smooth(q.a); g.visible = near && q.a > .001; g.position.set(p.x, .4 + (1 - e) * 1.9, p.z); g.rotation.x = (1 - e) * -.5; const ready = q.on && q.t > 2; if (q.on) o++; g.userData.led.material.color.copy(ready ? C.ok : C.amber); if (q.on && ready && !q.said) { q.said = 1; R.say(`PR ${q.n} is ready to review.`); } if (!q.on) q.said = 0; });
        S.set('open', o); S.set('wk', o * 3); },
      tags: () => [], busy: () => s.some(q => q.on ? q.a < 1 || q.t < 2.1 : q.a > 0) };
  })();

  /* ================= scaling ================= */
  const scaling = (() => {
    const L = new Path(lane), wp = workers.map(w => new Path([[.5, -2.02], [.57, -1.95], [.57, w.z], [w.x, w.z]])); const gap = .1;
    let jobs = [], fly = [], sig = 'queue', want = 1, poll = 0, cool = 0, acc = 0, burst = 0, clock = 0, seen = false; const last = {}, a = new Float32Array(8), work = new Float32Array(8), busy = new Uint8Array(8); a[0] = 1;
    const S = stats({ q: 'Jobs waiting', w: 'Workers', cpu: 'CPU per worker' }), R = live('One worker is keeping up.');
    const go = () => { for (let i = 0; i < 60; i++) jobs.push({ s: -i * gap * .8 }); burst = clock; R.say('60 jobs just arrived.'); };
    return { ui: () => [row(seg('Scale on', [['queue', 'Queue depth'], ['cpu', 'CPU']], 'queue', v => sig = v), btn('Send 60 jobs', go, 'primary')), S, R],
      update(dt, on, near) { if (!on) { for (let i = 0; i < 8; i++) { a[i] = i < want ? 1 : 0; const g = parts.workers[i]; g.visible = near && a[i] > 0; g.position.y = 0; g.rotation.y = 0; } return; } clock += dt; if (!seen) { seen = true; setTimeout(go, 700); }
        acc += dt * (burst ? .15 : .7); if (acc > 1) { acc--; jobs.push({ s: 0 }); }
        const lag = jobs.length; poll -= dt;
        if (poll <= 0) { poll = .7; const t = sig === 'queue' ? clamp(Math.ceil(lag / 6), 1, 8) : clamp(Math.ceil(want * 22 / 70), 1, 8); if (t > want) { want = Math.min(t, want + 3); cool = 2.5; } else if (t < want) { cool -= .7; if (cool <= 0) want--; } }
        jobs.forEach((j, i) => { const goal = L.len - i * gap; j.s = Math.min(goal, j.s + dt * 5); });
        for (let i = 0; i < 8; i++) { const up = i < want; a[i] = clamp(a[i] + (up ? dt / .7 : -dt / .7)); const g = parts.workers[i]; g.visible = near && a[i] > .01; const e = 1 - Math.pow(1 - a[i], 3); g.position.y = (1 - e) * .7; g.rotation.y = (1 - e) * .5; if (busy[i] === 2) { work[i] -= dt; if (work[i] <= 0) busy[i] = 0; } g.userData.led.material.color.copy(busy[i] ? C.ok : C.off); if (up && a[i] >= 1 && !busy[i] && jobs.length && jobs[0].s >= L.len - .02) { jobs.shift(); busy[i] = 1; fly.push({ i, u: 0 }); } }
        pk.begin(); for (const j of jobs) if (j.s >= 0) { const [x, z, r] = L.at(j.s / L.len); pk.put(x, z, r, C.amber); }
        for (const f of fly) { f.u += dt * 5 / wp[f.i].len; const [x, z, r] = wp[f.i].at(f.u); pk.put(x, z, r, C.ok, .03, f.u > .9 ? .01 : 1); if (f.u >= 1) { busy[f.i] = 2; work[f.i] = .3; } } fly = fly.filter(f => f.u < 1); pk.end();
        if (burst && jobs.length < 3) { last[sig] = Math.max(1, Math.round(clock - burst)); burst = 0; const b = last.queue && last.cpu ? ` Queue depth: ${last.queue} s. CPU: ${last.cpu} s.` : ''; R.say(`Backlog cleared in ${last[sig]} seconds.${b}`); }
        else if (burst && sig === 'cpu' && clock - burst > 4) R.say(`CPU looks fine, so nothing scales. ${Math.floor((clock - burst) / 5) * 5 || 4} seconds in, the queue is still there.`);
        S.set('q', jobs.length); S.set('w', want); S.set('cpu', jobs.length > 1 ? '22%' : '9%'); },
      tags: () => [['Broker', [-.72, .2, -1.45]], ['Workers', [.99, .32, -2.12]]], busy: () => true };
  })();

  /* ================= database ================= */
  const database = (() => {
    const pa = new Path([[1.5, -.38], [2.6, -.32]]); let mode = 'idle', t = 0, known = false, ver = 14, off = 0, clock = 0, acc = 0, pks = [], bu, br; const last = {}, y = [0, 3, 3, 3], goal = [0, 3, 3, 3], led = ['ok', 'ok', 'ok', 'ok'];
    const S = stats({ v: 'Live version', off: 'Minutes offline' }), R = live('Version 14 is live. The new engine is waiting.');
    const reset = () => { ver = 14; off = 0; goal[0] = 0; goal[1] = 3; goal[2] = goal[3] = 3; led.fill('ok'); };
    const rehearse = () => { if (mode !== 'idle') return; if (ver === 18) reset(); mode = 'clone'; t = 0; goal[2] = 0; R.say('Copying the database. Live traffic never touches this one.'); };
    const upgrade = () => { if (mode !== 'idle') return; reset(); if (known) goal[3] = 0; mode = 'live'; t = 0; R.say('Upgrading the live database now.'); };
    const end = x => { mode = 'idle'; R.say(x); };
    return { ui: () => { br = btn('Rehearse on a clone', rehearse, 'primary'); bu = btn('Upgrade live', upgrade); return [row(br, bu), S, R]; },
      update(dt, on, near) { clock += dt; t += dt;
        if (mode === 'clone') { if (t > 1.4) goal[2] = 3; if (t > 1.8) { goal[3] = t > 3.6 ? 0 : .3; if (t < 3.6) { led[3] = 'bad'; if (t > 2.2) R.say('An extension blocks the new version. Better here than live.'); } } if (t > 4.2) { led[3] = 'ok'; known = true; end('Fixed on the clone, and every check passes. Now upgrade the live one.'); } }
        if (mode === 'live') { const stop = known ? 1.5 : 6; goal[0] = 3; goal[1] = t < .7 ? 3 : !known && t < stop - .6 ? .3 : 0; off = Math.round(Math.min(t, stop) * 6); led[1] = !known && t < stop - .6 ? 'bad' : 'ok'; if (!known && t > 1.3 && t < stop) R.say('The same extension blocks it, and this time customers are waiting.'); if (t > stop) { ver = 18; last[known ? 'yes' : 'no'] = off; end(`Version 18 is live after ${off} minutes offline.` + (last.yes && last.no ? ` Without a rehearsal it took ${last.no}.` : known ? '' : ' Try rehearsing first.')); } }
        parts.db.forEach((g, i) => { y[i] = damp(y[i], goal[i], 5, dt); g.position.y = y[i] + (goal[i] > 0 && goal[i] < 1 ? Math.sin(clock * 5) * .015 : 0); g.rotation.y = Math.min(.5, y[i] * .3); g.visible = y[i] < .02 ? true : near && y[i] < 2.7; g.userData.led.material.color.copy(led[i] === 'bad' ? C.bad : C.ok); });
        if (!on) return; const up = mode !== 'live'; acc += dt * 9; while (acc > 1) { acc--; if (up) pks.push({ u: 0, back: Math.random() < .5 }); }
        pk.begin(); for (const p of pks) { p.u += dt / .8; const [x, z, a] = pa.at(p.back ? 1 - p.u : p.u); pk.put(x, z, a, p.back ? C.white : C.ok); } pk.end(); pks = pks.filter(p => p.u < 1);
        S.set('v', mode === 'live' ? 'Offline' : ver); S.set('off', off); br.disabled = bu.disabled = mode !== 'idle'; },
      tags: () => [['Live', [1.5, .26, -.62], mode === 'live' ? 'bad' : ''], ['Clone', [1.5, .26, .62]]], busy: () => true };
  })();

  /* ================= cutover ================= */
  const cutover = (() => {
    const pa = new Path(routes.old), pb = new Path(routes.new); let w = 0, share = 0, retired = false, pks = [], acc = 0, drop = 0, lift = 0, sent = 0; let out, rng, rb;
    const S = stats({ s: 'Using the new gateway', d: 'Requests dropped' }), R = live('DNS sends everyone to the old edge.');
    const say = () => R.say(retired ? (share < .985 ? 'The old edge is off, but some resolvers still point at it. Those requests fail.' : 'Old edge retired. Nobody noticed.') : w === 1 ? (share > .985 ? 'Everyone has moved. The old edge is safe to retire.' : 'Weight is at 100%. Waiting for cached DNS answers to expire.') : w > 0 ? 'Both edges are serving. Either one can take over.' : 'DNS sends everyone to the old edge.');
    const retire = () => { retired = !retired; if (retired) drop = 0; rb.textContent = retired ? 'Bring it back' : 'Retire the old edge'; };
    return { ui: () => { rng = el('input', { type: 'range', min: 0, max: 100, step: 5, value: 0, id: 'weight', oninput: () => { w = rng.value / 100; out.textContent = rng.value + '%'; } }); out = el('output', { for: 'weight' }, '0%'); rb = btn('Retire the old edge', retire); return [el('div', { class: 'range' }, el('label', { for: 'weight' }, 'DNS weight on the new gateway'), out, rng), row(rb, S), R]; },
      update(dt, on) { lift = damp(lift, retired ? 1 : 0, 6, dt); parts.canOld.position.y = lift * .05; parts.canOld.userData.mat.color.setScalar(.6 - lift * .42).add(new THREE.Color(.02, .02, .03)); if (!on) return;
        share = damp(share, w, .75, dt); if (Math.abs(share - w) < .012) share = w;
        acc += dt * 18; while (acc > 1) { acc--; sent++; pks.push({ u: 0, n: Math.random() < share }); }
        pk.begin(); for (const p of pks) { p.u += dt / 1.9; if (!p.n && retired && p.u > .4 && !p.x) { p.x = 1; drop++; } if (p.x) { p.f = (p.f || 0) + dt * 2; const [x, z, a] = pa.at(.4); if (p.f < 1) pk.put(x + (p.f * .12) * Math.sin(sent + p.f * 9), z, a, C.bad, .03 + p.f * .22, 1 - p.f); continue; } const [x, z, a] = (p.n ? pb : pa).at(p.u); const under = p.u > .43 && p.u < .74; pk.put(x, z, a, p.n ? C.ok : C.white, under ? .262 : .03); } pk.end();
        pks = pks.filter(p => p.u < 1 && !(p.f >= 1)); S.set('s', Math.round(share * 100) + '%'); S.set('d', drop); say(); },
      tags: () => [['Visitors arrive', [2.6, .72, -2.1]]], busy: () => true };
  })();

  /* ================= agents ================= */
  const agents = (() => {
    const names = ['Cache fix', 'Dashboard', 'Migration', 'Alert rule'], init = ['ready', 'ready', 'failing', 'ready']; const s = names.map((n, i) => ({ st: init[i], y: .62, h: 0, t: 0 })); let clock = 0; const rows = []; let again;
    const R = live('Three are ready. One is failing its checks.'); const word = { ready: 'Checks pass', failing: 'Checks fail', working: 'Fixing', placed: 'Merged' };
    const sync = () => { rows.forEach((r, i) => { const q = s[i]; r.st.textContent = word[q.st]; r.li.dataset.st = q.st; r.b.textContent = q.st === 'failing' ? 'Send back' : 'Approve'; r.b.setAttribute('aria-label', `${r.b.textContent}: ${names[i]}`); r.b.disabled = q.st === 'working' || q.st === 'placed'; }); const left = s.filter(q => q.st !== 'placed').length; again.hidden = left > 0; if (!left) R.say('Four changes merged, each one with your yes.'); };
    const act = i => { const q = s[i]; if (q.st === 'ready') { q.st = 'placed'; R.say(`${names[i]} merged.`); } else if (q.st === 'failing') { q.st = 'working'; q.t = 2.6; R.say(`${names[i]} went back to the agent with the failing check.`); } sync(); };
    return { act, ui: () => { const ul = el('ul', { class: 'prs' }, ...names.map((n, i) => { const st = el('span', { class: 'st' }), b = btn('Approve', () => act(i), 'small'), li = el('li', {}, el('span', {}, n), st, b); rows.push({ li, st, b }); return li; })); again = btn('Start again', () => { s.forEach((q, i) => { q.st = init[i]; }); R.say('Four new changes are waiting.'); sync(); }); setTimeout(sync); return [ul, R, again]; },
      update(dt, on, near, T) { clock += dt; const come = smooth((T - 7.45) / .5) * (1 - smooth((T - 8.12) / .5));
        s.forEach((q, i) => { const g = parts.heads[i], { noz, chip, ring } = g.userData, p = prs[i], placed = q.st === 'placed'; if (q.st === 'working') { q.t -= dt; if (q.t <= 0) { q.st = 'ready'; R.say(`${names[i]} is fixed and passing.`); sync(); } }
          q.y = damp(q.y, placed ? 0 : .5 + Math.sin(clock * 1.1 + i * 1.7) * .035, placed ? 7 : 4, dt); q.h = damp(q.h, placed && q.y < .02 ? 1 : 0, 3.2, dt);
          const j = q.st === 'working' ? .05 : 0, off = (1 - come) * 5; g.position.set(p.x + Math.sin(clock * 7 + i) * j, 0, p.z + Math.cos(clock * 5 + i) * j); chip.position.y = q.y + (placed ? 0 : off); chip.visible = near && (placed || come > .01); chip.rotation.y = placed ? 0 : Math.sin(clock * .6 + i) * .05 + (q.st === 'working' ? Math.sin(clock * 4) * .4 : 0); noz.position.y = q.y + chip.userData.h + q.h * 1.5 + off; noz.visible = near && come > .01;
          ring.material.color.copy(q.st === 'failing' ? C.bad : q.st === 'working' ? C.white : placed ? C.ok : C.amber); }); },
      tags: () => s.map((q, i) => [names[i], [prs[i].x, q.st === 'placed' ? .18 : .3 + q.y, prs[i].z + .3], q.st === 'failing' ? 'bad' : q.st === 'placed' ? 'ok' : '']), busy: () => true };
  })();

  return { fleet, delivery, previews, scaling, database, cutover, agents, pk };
}
export { el, damp, clamp, smooth };
