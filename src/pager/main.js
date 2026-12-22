import './style.css';
import * as THREE from 'three';
import { scenes, parts as PARTS, messages, links, more, roles, hobbies as HOBBIES, notes as NOTES } from './content.js';
import { Stage } from './stage.js';
import { buildPager } from './model.js';
import { makeSims, el, damp, clamp, smooth } from './sims.js';
import { centre, COLS } from './lcd.js';
import { FONT, label } from './paint.js';
import { setSky } from './palette.js';
import { makeTour } from './tour.js';

const $ = s => document.querySelector(s), root = document.documentElement, N = scenes.length;
const params = new URLSearchParams(location.search), reduce = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
const V = (...a) => new THREE.Vector3(...a);

/* ---------- theme ---------- */
let theme = root.dataset.theme || 'auto', nightGoal = 0;
const applyTheme = () => { const n = theme === 'dark' || (theme === 'auto' && dark.matches); root.dataset.lit = n ? 'night' : 'day'; nightGoal = n ? 1 : 0; $('meta[name=theme-color]').content = n ? '#23103f' : '#f2a793'; document.querySelectorAll('#read img').forEach(i => i.src = i.dataset[n ? 'night' : 'day']); if (document.body.classList.contains('reading')) pageSky(); };
document.querySelectorAll('.theme input').forEach(i => { i.checked = i.value === theme; i.onchange = () => { theme = i.value; try { theme === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', theme); } catch {} applyTheme(); }; });
dark.addEventListener('change', applyTheme);

/* ---------- text version ---------- */
const contactLinks = () => el('div', { class: 'links row' }, el('a', { class: 'btn primary', href: links.email }, 'Email Jigar'), el('a', { class: 'btn', href: links.resume }, 'Résumé'), el('a', { class: 'btn', href: links.linkedin }, 'LinkedIn'), el('a', { class: 'btn', href: links.github }, 'GitHub'));
{
  const alt = ['', '', 'Rows of small black chips on a blue circuit board, one per cluster', 'Traffic routed to a stable chip and a canary chip', 'Small white boards plugged into sockets, one per pull request', 'A line of queued jobs feeding eight worker chips', 'A live database chip beside its clone', 'A gold antenna feeding two metal shields, the old edge and the new gateway', 'Four pick-and-place heads holding chips above the board'];
  $('#read').append(el('div', { class: 'intro' }, el('h1', {}, scenes[0].h.join(' ')), el('p', {}, scenes[0].p), contactLinks()),
    ...scenes.slice(2, 9).map((s, i) => el('article', {}, el('img', { alt: alt[i + 2], loading: 'lazy', width: 1200, height: 900, 'data-day': `/stills/day-${i + 2}.webp`, 'data-night': `/stills/night-${i + 2}.webp` }), el('div', {}, el('h2', {}, s.h.join(' ')), el('p', { class: 'where' }, s.where), el('p', {}, s.p)))),
    el('section', { class: 'list' }, el('h2', {}, 'What each part stands for'), el('dl', { class: 'work' }, ...Object.values(PARTS).map(p => el('div', {}, el('dt', {}, p.job), el('dd', {}, p.text.replace(' The next seven stops are on this board.', '')))))),
    el('section', { class: 'list' }, el('h2', {}, 'Off hours'), el('dl', { class: 'work' }, ...Object.values(HOBBIES).map(p => el('div', {}, el('dt', {}, p.name), el('dd', {}, p.text))))),
    el('section', { class: 'list' }, el('h2', {}, 'More work'), el('dl', { class: 'work' }, ...more.map(([t, d, w]) => el('div', {}, el('dt', {}, t), el('dd', {}, `${d} (${w})`))))),
    el('section', { class: 'list' }, el('h2', {}, 'Where I’ve worked'), el('table', {}, el('tbody', {}, ...roles.map(r => el('tr', {}, el('th', { scope: 'row' }, r[0]), el('td', {}, r[1]), el('td', {}, r[2])))))),
    el('section', { class: 'list' }, el('h2', {}, scenes[N - 1].h.join(' ')), el('p', {}, scenes[N - 1].p), contactLinks()));
}
applyTheme();
let reading = false;
const pageSky = () => root.style.setProperty('--bg', '#' + setSky(4, root.dataset.lit === 'night' ? 1 : 0).getHexString());
const setReading = (v, focus) => { reading = v; document.body.classList.toggle('reading', v); $('#read').hidden = !v; $('#mode').textContent = v ? 'Film version' : 'Text version'; if (v) { pageSky(); scrollTo(0, 0); if (focus) $('#read').focus({ preventScroll: true }); } else { if (!film) startFilm(); layout(); } };
$('#mode').onclick = () => { const go = !reading; film?.tour?.pause(); setReading(go, true); history.replaceState(null, '', go ? '#read' : location.pathname + location.search); };
$('#skip').onclick = e => { e.preventDefault(); setReading(true, true); };
$('.name').onclick = e => { e.preventDefault(); if (reading) scrollTo({ top: 0 }); else goTo(0); };

/* ---------- scroll to T ---------- */
let film = null, H = innerHeight, W = innerWidth, segLen = 1, goalT = 0, T = 0, small = false;
const PER = 2.15; // viewport heights of scroll per scene
const layout = () => {
  W = innerWidth; H = innerHeight; small = W <= 820 || W / H <= 1; segLen = H * PER; $('#track').style.height = segLen * (N - 1) + H + 'px';
  if (film) { film.stage.size(W, H, Math.min(devicePixelRatio, small ? 2 : 1.75)); film.dirty = 3; }
};
const readT = () => { const s = clamp(scrollY / segLen, 0, N - 1), i = Math.min(N - 2, Math.floor(s)); return i + ease(s - i); };
// Slows at each stop and lingers a little halfway between, but never stands still.
const ease = u => u - .45 * Math.sin(Math.PI * 2 * u) / (Math.PI * 2) - .4 * Math.sin(Math.PI * 4 * u) / (Math.PI * 4);
const goTo = (i, instant) => scrollTo({ top: i * segLen, behavior: instant || reduce.matches ? 'instant' : 'smooth' });

/* ---------- camera ---------- */
// pos, target, fov, blur, focus range, shadow half-size. shift is the subject offset as a fraction of the viewport.
const SHOTS = [
  { p: [3.7, 15.2, 17.4], t: [0, 0, .1], f: 27, b: 1.4, r: 10, sh: 8, x: .235, m: 1.42 },
  { p: [13, 7, 23.6], t: [0, 2.05, 0], f: 30, b: 1, r: 14, sh: 9, x: .21, m: 1.42 },
  { p: [-3.3, 2.75, 1.35], t: [-2.24, 0, -1.4], f: 35, b: 3.4, r: 1.9, sh: 2.6, x: -.2, m: 1.15 },
  { p: [-3.9, 3.0, 3.5], t: [-2.25, .05, .72], f: 35, b: 3.4, r: 2.1, sh: 2.8, x: -.2, m: 1.15 },
  { p: [1.75, 1.95, 5.1], t: [.3, .3, 1.2], f: 32, b: 3.6, r: 1.9, sh: 2.6, x: .2, m: 1.1 },
  { p: [-.75, 2.75, .75], t: [.18, .05, -1.5], f: 34, b: 3.4, r: 1.9, sh: 2.6, x: -.2, m: 1.15 },
  { p: [.72, 2.35, 2.35], t: [1.6, .05, -.08], f: 34, b: 3.4, r: 1.9, sh: 2.6, x: .2, m: 1.34 },
  { p: [3.85, 2.2, 2.0], t: [2.6, .12, -1.2], f: 35, b: 3.4, r: 1.9, sh: 2.6, x: .2, m: 1.12 },
  { p: [4.2, 2.15, 4.7], t: [2.5, .42, 1.1], f: 35, b: 3.4, r: 2, sh: 2.8, x: .2, m: 1.12 },
  { p: [2.3, 13.4, 9.2], t: [0, .9, -.35], f: 31, b: 1.6, r: 6, sh: 7, x: .255, m: 1.24 },
  { p: [-2.9, 14.9, 18.7], t: [0, 0, .1], f: 27, b: 1.4, r: 10, sh: 8, x: .235, m: 1.42 },
];
// Waypoints between stops: low, close to the board, already looking at the next place.
const VIA = { 1: { p: [2.2, 5.6, 8.4], t: [-1.1, .3, -.5] }, 2: { p: [-4.1, 1.75, 2.6], t: [-2.5, .1, -.2] }, 3: { p: [-1.75, 1.35, 3.75], t: [-.5, .25, 1.2] }, 4: { p: [1.15, 1.75, 2.75], t: [.35, .15, -.5] }, 5: { p: [-.35, 1.95, 1.35], t: [1.0, .05, -.8] }, 6: { p: [2.05, 1.6, 2.3], t: [2.15, .1, -.75] }, 7: { p: [4.45, 1.6, 3.2], t: [2.65, .2, .1] }, 8: { p: [4.1, 6.4, 8.6], t: [1.2, .9, .5] } };
const KEYS = SHOTS.flatMap((s, i) => VIA[i] ? [{ at: i, ...s }, { at: i + .5, ...VIA[i] }] : [{ at: i, ...s }]);
// One Catmull-Rom curve through every stop and waypoint, so speed and direction never break.
const curve = (list, get) => T => {
  let i = 0; while (i < list.length - 2 && list[i + 1].at < T) i++;
  const a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(list.length - 1, i + 2)], h = c.at - b.at, u = clamp((T - b.at) / h), u2 = u * u, u3 = u2 * u;
  const A = get(a), B = get(b), C = get(c), D = get(d), m = (p, q, x, y) => x === y ? 0 : (q - p) / (y - x) * h;
  return B.map((v, j) => { const m1 = m(A[j], C[j], a.at, c.at), m2 = m(B[j], D[j], b.at, d.at); return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * C[j] + (u3 - u2) * m2; });
};
// Copy pushes the subject aside at each stop; between stops it drifts back to centre.
const glide = (T, min) => T > 1 && T < 9 ? min + (1 - min) * Math.cos(Math.PI * T) ** 2 : 1;
const cPos = curve(KEYS, k => k.p), cTgt = curve(KEYS, k => k.t), cLens = curve(SHOTS.map((s, at) => ({ at, ...s })), k => [k.f, Math.log(k.b), Math.log(k.r), Math.log(k.sh), k.x, k.m]);
const shot = T => { const [f, b, r, sh, sx, m] = cLens(T); return { pos: V(...cPos(T)), tgt: V(...cTgt(T)), fov: f, blur: Math.exp(b), range: Math.exp(r), sh: Math.exp(sh), sx: sx * glide(T, .3), m, T }; };

const fit = s => {
  const z = small ? s.m * clamp(.78 / (W / H) * .78, 1, 1.55) : clamp(1.6 / (W / H), .92, 1.35); s.pos.sub(s.tgt).multiplyScalar(z).add(s.tgt);
  if (small) { s.sx = 0; const T1 = s.T; s.sy = (-.235 + .07 * clamp(1 - Math.min(Math.abs(T1 - 1), T1 < 1 ? 0 : 9) * 1.6) * clamp(T1 * 1.4)) * glide(T1, .12); } else { s.sy = 0; if (film.still) s.sx = 0; }
  return s;
};

/* ---------- film ---------- */
async function startFilm() {
  film = { dirty: 3 };
  let part = 'display', read = () => {}, buzz = () => {}; const secs = [mkSec(0)]; showHero(secs[0]);
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  await Promise.race([Promise.all([600, 800, 900].flatMap(w => ['', 'expanded'].map(s => document.fonts.load(`${s} ${w} 40px ${FONT}`)))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  let stage; try { stage = new Stage($('#gl')); } catch (e) { console.warn('WebGL unavailable, showing the text version.', e); film = null; $('#mode').hidden = true; return setReading(true); }
  const maxTex = stage.r.capabilities.maxTextureSize, P = buildPager(Math.min(552, (small ? 2960 : maxTex) / 7.4)), sims = makeSims(P);
  stage.scene.add(P.root); film.stage = stage; film.P = P; film.sims = sims; if (import.meta.env.DEV) window.__film = film;
  $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); setReading(true); });

  /* --- copy --- */
  const partBox = el('div', { class: 'part', 'aria-live': 'polite' }), picks = {};
  const pickPart = k => { part = k; partBox.replaceChildren(el('h3', {}, PARTS[k].job), el('p', {}, PARTS[k].text)); for (const j in picks) picks[j].setAttribute('aria-pressed', j === k); film.dirty = 3; };
  let hobby = 'kept', hobbyAt = 0; const hobbyBox = el('div', { class: 'part', 'aria-live': 'polite' }), hpicks = {};
  const pickHobby = k => { hobby = k; hobbyAt = clock; hobbyBox.replaceChildren(el('h3', {}, HOBBIES[k].job), el('p', {}, HOBBIES[k].text)); for (const j in hpicks) hpicks[j].setAttribute('aria-pressed', j === k); film.dirty = 3; };
  const turnHobby = d => { const ks = Object.keys(HOBBIES); pickHobby(ks[(ks.indexOf(hobby) + d + ks.length) % ks.length]); };
  for (let i = 1; i < N; i++) secs.push(mkSec(i));
  pickPart(part); hobbyBox.append(el('h3', {}, HOBBIES.kept.job), el('p', {}, HOBBIES.kept.text)); hpicks.kept.setAttribute('aria-pressed', true);
  const rail = scenes.map((s, i) => { const b = el('button', { type: 'button', 'aria-label': s.nav, onclick: () => goTo(i) }, el('span', {}, s.nav)); $('#rail').append(b); return b; });

  function mkSec(i) {
    const s = scenes[i], h = el(i ? 'h2' : 'h1', {}, ...s.h.map((l, j) => el('span', {}, l + (j < s.h.length - 1 ? ' ' : ''))));
    const x = el('section', { class: 'scene', id: 's-' + s.id, 'data-side': s.side, 'aria-label': s.nav }, h, el('p', { class: 'p' }, s.p));
    if (s.where) x.append(el('p', { class: 'where' }, s.where));
    if (i === 0) x.append(el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', 'data-tour': '', title: 'About two and a half minutes. Scroll any time to take over.', onclick: () => tour.start() }, 'Walk me through it'), el('button', { class: 'btn', type: 'button', onclick: () => read() }, 'Read my messages'), el('button', { class: 'btn', type: 'button', onclick: () => buzz() }, 'Page me')));
    if (i === 1) x.append(el('div', { class: 'pick' }, ...Object.entries(PARTS).map(([k, p]) => picks[k] = el('button', { class: 'btn', type: 'button', onclick: () => pickPart(k) }, p.name))), partBox);
    if (film.sims?.[s.id]) x.append(el('p', { class: 'try' }, s.try), el('div', { class: 'ctl' }, ...film.sims[s.id].ui(), el('p', { class: 'note' }, 'A simplified model, not production data.')));
    if (i === 9) x.append(el('div', { class: 'pick' }, ...Object.entries(HOBBIES).map(([k, p]) => hpicks[k] = el('button', { class: 'btn', type: 'button', onclick: () => pickHobby(k) }, p.name))), hobbyBox);
    if (i === N - 1) x.append(contactLinks());
    $('#story').append(x); return { x, lines: [...h.children], rest: [...x.children].slice(1) };
  }
  function showHero(q) { if (readT() < .3) { q.x.style.visibility = 'visible'; q.lines.forEach(l => l.style.fontStretch = '112%'); } }
  /* --- pager display --- */
  let msg = -1, msgAt = -9, shake = 0; const press = { prev: 0, next: 0, read: 0 };
  read = (d = 1) => { msg = msg < 0 ? 0 : (msg + d + messages.length) % messages.length; msgAt = clock; press[d < 0 ? 'prev' : 'next'] = 1; film.dirty = 3; };
  buzz = () => { shake = 1.3; msg = -1; msgAt = clock; film.dirty = 3; };
  const lcd = () => {
    const d = new Date(), night = root.dataset.lit === 'night', time = theme === 'auto' ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') : night ? '3:00 AM' : '3:00 PM', L = [{ t: time, x: 3, y: 2 }];
    if (T > 8.4 && T < 9.6) L.push(...hobbyArt(hobby, clock - hobbyAt));
    else if (T >= 9.6) L.push({ t: 'INBOX', x: 62, y: 2 }, centre('NO PAGES', 18, 2), centre('ALL QUIET', 39));
    else if (msg < 0) L.push({ t: 'INBOX', x: 62, y: 2 }, centre(shake > 0 && Math.sin(shake * 22) > 0 ? '' : '1 NEW', 18, 2), centre('PRESS READ', 39));
    else { L.push({ t: `${msg + 1}/${messages.length}`, x: 74, y: 2 }); let left = Math.floor((clock - msgAt) * 70); messages[msg].forEach((t, i) => { L.push({ t: t.slice(0, Math.max(0, left)), x: 3, y: 12 + i * 9 }); left -= t.length; }); }
    if (P.lcd.draw(L)) { P.lcdTex.needsUpdate = true; film.dirty = Math.max(film.dirty, 1); }
  };

  // Dot-matrix drawings, stepped at eight frames a second like the real panel.
  const hobbyArt = (k, t) => {
    const f = Math.floor(t * 8), px = [], ln = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) px.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); }, box = (x, y, w, h) => { ln(x, y, x + w, y); ln(x, y + h, x + w, y + h); ln(x, y, x, y + h); ln(x + w, y, x + w, y + h); };
    if (k === 'kept') { const a0 = -Math.PI / 2, n = 60, p = f % 90 / 90; for (let i = 0; i < n; i++) if (i / n > p || i % 5 === 0) { const a = a0 + i / n * Math.PI * 2; px.push([22 + Math.cos(a) * 15.5, 31 + Math.sin(a) * 15.5]); } for (const r of [0, 1, 2, 3, 4]) px.push([22 + r, 31], [22 - r, 31], [22, 31 + r], [22, 31 - r]); const a = a0 + p * Math.PI * 2; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) px.push([21.5 + Math.cos(a) * 15.5 + x, 30.5 + Math.sin(a) * 15.5 + y]); return [{ x: 0, y: 0, px }, { t: 'NEXT MEETING', x: 47, y: 18 }, { t: `${Math.max(1, 45 - Math.floor(p * 45))} MIN`, x: 47, y: 28, s: 2 }]; }
    if (k === 'homelab') { for (let r = 0; r < 4; r++) { const y = 14 + r * 9; box(4, y, 40, 7); for (let i = 0; i < 6; i++) if ((f * 7 + i * 13 + r * 29) % 5) px.push([8 + i * 3, y + 3], [8 + i * 3, y + 4]); ln(30, y + 3, 40, y + 3); } return [{ x: 0, y: 0, px }, { t: '40 SERVICES', x: 52, y: 18 }, { t: 'BACKUPS', x: 52, y: 29 }, { t: f % 8 < 5 ? 'CHECKED' : '', x: 52, y: 38 }]; }
    const h = f % 70, R = 9, cx = 24; for (let y = 0; y <= Math.min(h / 2.6, R * 2); y++) { const w = Math.sqrt(Math.max(0, R * R - (y - R) ** 2)); for (let x = -Math.floor(w); x <= w; x++) if ((x + y) % 2 === 0 || Math.abs(x) > w - 1.2) px.push([cx + x, 46 - y]); } const top = 46 - Math.min(h / 2.6, R * 2) - 3, nx = cx + Math.round(Math.sin(f * 1.1) * 7); ln(5, 48, 43, 48); ln(5, 12, 5, 48); ln(43, 12, 43, 48); ln(5, top - 5, 43, top - 5); box(nx - 3, top - 6, 6, 4); ln(nx, top - 2, nx, top); return [{ x: 0, y: 0, px }, { t: 'HUNGRY HIPPOS', x: 48, y: 18 }, { t: 'BALL', x: 48, y: 29 }, { t: `${Math.floor(f / 70) % 50 + 1} OF 50`, x: 48, y: 38 }];
  };

  /* --- pointer --- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9), look = { x: 0, y: 0 }, rot = { x: 0, y: 0, vx: 0, vy: 0 }; let drag = null, hover = null;
  const slabs = { display: P.lcdG, antenna: P.parts.antenna, board: P.board, battery: P.power, motor: P.motor };
  const targets = i => i === 0 || i >= 9 ? Object.entries(P.buttons).map(([k, g]) => [g.userData.hit, () => { press[k] = 1; i === 9 ? turnHobby(k === 'prev' ? -1 : 1) : read(k === 'prev' ? -1 : 1); }])
    : i === 1 ? [[P.lcdG, () => pickPart('display')], [P.parts.antenna, () => pickPart('antenna')], [P.power, () => pickPart('battery')], [P.motor, () => pickPart('motor')], [P.board, () => pickPart('board')]]
    : i === 2 ? [[P.parts.fleet.m, () => sims.fleet.go()]] : i === 4 ? P.parts.slots.map((g, k) => [g, () => sims.previews.toggle(k)]) : i === 8 ? P.parts.heads.map((g, k) => [g, () => sims.agents.act(k)]) : [];
  const pickAt = () => { if (Math.abs(T - Math.round(T)) > .1) return null; ray.setFromCamera(ptr, stage.cam); let best = null; for (const [o, f] of targets(Math.round(T))) { if (!o.visible) continue; if (o.isInstancedMesh) o.boundingSphere = null; const h = ray.intersectObject(o, true)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, f, o }; } return best; };
  const cv = $('#gl'), setPtr = e => ptr.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2);
  addEventListener('pointermove', e => { setPtr(e); if (e.pointerType === 'mouse') { look.x = ptr.x; look.y = ptr.y; } if (drag) { rot.y += (e.clientX - drag.x) * .006; rot.x = clamp(rot.x + (e.clientY - drag.y) * .004, -.5, .5); drag.m += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; } film.moved = true; }, { passive: true });
  cv.addEventListener('pointerdown', e => { setPtr(e); drag = { x: e.clientX, y: e.clientY, m: 0 }; });
  addEventListener('pointerup', e => { if (drag && drag.m < 8 && e.target === cv) pickAt()?.f(); drag = null; }); addEventListener('pointercancel', () => drag = null);

  /* --- tags --- */
  let ch = 0;
  const tags = [...Array(6)].map(() => { const t = el('span', { class: 'tag' }); $('#tags').append(t); return t; }), tv = V();
  const partAnchor = { display: () => [3.3, P.lcdG.position.y + .85, -.6], antenna: () => [2.6, P.board.position.y + .62, -2.1], board: () => [3.7, P.board.position.y, .8], battery: () => [-3.1, P.power.position.y, 1.75], motor: () => [3.0, P.motor.position.y, 1.75] };
  const drawTags = near => {
    const i = Math.round(T), list = Math.abs(T - i) > .12 ? [] : i === 1 ? Object.keys(PARTS).map(k => [PARTS[k].name, partAnchor[k](), k === part ? 'hot' : '']) : sims[scenes[i].id]?.tags() || [];
    tags.forEach((t, k) => { const d = list[k]; if (!d) { t.style.opacity = 0; return; } P.root.localToWorld(tv.set(...d[1])).project(stage.cam); const x = (tv.x + 1) / 2 * W, y = (1 - tv.y) / 2 * H; const ok = tv.z < 1 && x > 40 && x < W - 40 && y > 60 && y < (small ? H - ch - 6 : H * .96); if (t.textContent !== d[0]) t.textContent = d[0]; t.className = 'tag ' + (d[2] || ''); t.style.opacity = ok ? 1 : 0; t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-130%)`; });
  };

  /* --- stories hanging in the world between stops --- */
  const noteMesh = NOTES.map(n => {
    const c = document.createElement('canvas'), w = 2048, h = 560; c.width = w; c.height = h; const g = c.getContext('2d'); g.save(); g.scale(1, h / w); const pool = g.createRadialGradient(w / 2, w * .54, 0, w / 2, w * .54, w / 2); pool.addColorStop(0, 'rgba(26,6,42,.9)'); pool.addColorStop(.5, 'rgba(26,6,42,.72)'); pool.addColorStop(1, 'rgba(26,6,42,0)'); g.fillStyle = pool; g.fillRect(0, 0, w, w); g.restore(); g.fillStyle = '#fff'; g.shadowColor = 'rgba(26,6,42,.85)'; g.shadowBlur = 46; g.textAlign = 'center'; g.fontStretch = 'expanded'; let z = 250; do { g.font = `800 ${z}px ${FONT}`; z -= 6; } while (g.measureText(n.big).width > w * .84); g.fillText(n.big, w / 2, 290); g.fontStretch = 'normal'; z = 80; do { g.font = `650 ${z}px ${FONT}`; z -= 2; } while (g.measureText(n.small).width > w * .8); g.fillText(n.small, w / 2, 430);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, h / w), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = 20; m.userData = n; stage.scene.add(m); return m;
  });
  let hungW = 0;
  const hang = () => { hungW = W * 1e4 + H; noteMesh.forEach(m => { const s = shot(m.userData.at); fit(s); const dir = V().subVectors(s.tgt, s.pos), d = dir.length() * .92, width = 2 * Math.tan(s.fov * Math.PI / 360) * d * W / H * (small ? 1.12 : .74); m.position.copy(s.pos).addScaledVector(dir.normalize(), d); m.up.set(0, 1, 0); m.lookAt(s.pos); m.scale.setScalar(width); }); };
  const drawNotes = () => { if (hungW !== W * 1e4 + H) hang(); for (const m of noteMesh) { const d = Math.abs(T - m.userData.at), o = smooth((.3 - d) / .16); m.visible = o > 0; m.material.opacity = o; } };
  let bgWas = '';
  const paintSky = () => { const c = '#' + stage.sky(T, .5 + .26 * Math.cos(T * 1.05), .56 + .12 * Math.sin(T * 1.4)).getHexString(); if (c !== bgWas) { bgWas = c; root.style.setProperty('--bg', c); } };

  /* --- pose: everything below is a pure function of T --- */
  const pose = () => {
    const e = T < 1 ? smooth(T) : 1 - smooth((T - 1) / .75), lift = T <= 1 ? smooth(T) : 1 + smooth((T - 1) / .8) * 3.4, close = smooth((T - 8.12) / .72), away = T > 4 ? (1 - close) * 4.4 : lift;
    P.front.position.y = away * 3.3; P.lcdG.position.y = away * 1.85; P.front.visible = P.lcdG.visible = away < 4.2;
    P.root.position.y = e * 2.5; P.back.position.y = -e * 2.5; P.power.position.y = -.68 - e * 1.15; P.motor.position.y = -.68 - e * 1.15;
    P.power.position.z = 1.55 + e * .2; P.motor.position.z = 1.55 + e * .2;
    const c = 1 - smooth((T - 1.05) / .6) + smooth((T - 8.3) / .5); film.near = c < .95; for (const w of P.parts.workers) if (!film.near) w.visible = false;
  };
  const copy = () => {
    let best = 0, sx = 0, s = 0;
    secs.forEach(({ x, lines, rest }, i) => {
      const d = T - i, w = clamp(1 - Math.abs(d) / .3); if (Math.abs(d) > .34) { if (x.style.visibility !== 'hidden') x.style.visibility = 'hidden'; return; } x.style.visibility = 'visible';
      lines.forEach((l, j) => { const q = smooth(clamp(w * 1.5 - j * .16)); l.style.opacity = q; l.style.transform = `translateY(${((1 - q) * (d < 0 ? 26 : -26)).toFixed(1)}px)`; l.style.fontStretch = (78 + q * 34).toFixed(1) + '%'; });
      rest.forEach((l, j) => { const q = smooth(clamp(w * 1.7 - .35 - j * .06)); l.style.opacity = q; l.style.transform = `translateY(${((1 - q) * (d < 0 ? 18 : -18)).toFixed(1)}px)`; });
      s += w * (i > 1 && i < 9 ? 1 : small ? .8 : .0); sx += w * (scenes[i].side === 'right' ? 100 : 0); best += w;
    });
    const st = $('#scrim').style; if (small) { const q = secs[Math.round(T)]; ch = H - q.lines[0].offsetTop; st.setProperty('--ch', ch + 'px'); } st.setProperty('--s', clamp(s)); st.setProperty('--sx', best ? sx / best + '%' : '0%'); root.style.setProperty('--m', (smooth((T - 1.2) / .4) * (1 - smooth((T - 8.4) / .3)) * .9).toFixed(2)); $('#cue').style.opacity = clamp(1 - T * 6);
    const cur = Math.round(T); rail.forEach((b, i) => i === cur ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  };

  /* --- the tour --- */
  const slide = v => () => { const r = $('#weight'); r.value = v; r.dispatchEvent(new Event('input')); };
  const approve = i => () => sims.agents.act(i);
  const tour = makeTour({ scenes, sections: secs.map(q => q.x), position: () => scrollY / segLen, moveTo: p => scrollTo({ top: p * segLen, behavior: 'instant' }), plans: {
    pager: { stay: 1.6, acts: [[.1, () => { press.read = 1; read(); }]] },
    parts: { stay: 11, acts: Object.keys(PARTS).map((k, i) => [i * 2.2, () => pickPart(k)]) },
    fleet: { stay: 9, acts: [[2, '50'], [2.4, 'Patch the fleet']] },
    delivery: { stay: 11, acts: [[2.5, 'Ship it']] },
    previews: { stay: 9, acts: [[1.5, 'Open a pull request'], [3.2, 'Open a pull request'], [6.6, 'Merge the oldest']] },
    scaling: { stay: 10, acts: [[2.2, 'Send 60 jobs']] },
    database: { stay: 13, acts: [[2, 'Rehearse on a clone'], [7.6, 'Upgrade live']] },
    cutover: { stay: 14.5, acts: [...[10, 25, 50, 75, 100].map((v, i) => [2 + i * 1.1, slide(v)]), [11.8, 'Retire the old edge']] },
    agents: { stay: 9, acts: [[2.4, approve(0)], [4, approve(1)], [5.6, approve(3)]] },
    offhours: { stay: 13, acts: Object.keys(HOBBIES).map((k, i) => [i * 4.3, () => pickHobby(k)]) },
  } });
  film.tour = tour;

  /* --- loop --- */
  let last = performance.now(), clock = 0, slow = 0, night = -1, hoverT = 0; const lk = { x: 0, y: 0 }, glow = {};
  T = goalT = readT();
  const frame = now => {
    requestAnimationFrame(frame); if (reading || document.hidden) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; clock += dt; film.dirty = Math.max(0, film.dirty - 1);
    tour.update(Math.min(raw, .1)); goalT = readT(); const pT = T; T = film.lock ?? damp(T, goalT, 9, dt); if (Math.abs(T - goalT) < .0004) T = film.lock ?? goalT; if (T !== pT) film.dirty = 3;
    if (night < 0) { night = nightGoal; stage.setNight(night); } else if (night !== nightGoal) { night = Math.abs(night - nightGoal) < .01 ? nightGoal : damp(night, nightGoal, 6, dt); stage.setNight(night); film.dirty = 3; }
    P.mats.lcd.emissiveIntensity = damp(P.mats.lcd.emissiveIntensity, nightGoal ? .95 : .16, 6, dt); P.mats.case.emissiveIntensity = damp(P.mats.case.emissiveIntensity, nightGoal ? .5 : .62, 6, dt); P.mats.lcd.emissive.set(nightGoal ? '#8cffd2' : '#ffffff'); P.mats.lcd.color.set(nightGoal ? '#7fcfb4' : '#ffffff');
    lk.x = damp(lk.x, look.x, 4, dt); lk.y = damp(lk.y, look.y, 4, dt); if (Math.abs(lk.x - look.x) + Math.abs(lk.y - look.y) > .002) film.dirty = 3;
    pose(); lcd();
    const cur = Math.round(T), here = Math.abs(T - cur) < .22;
    sims.pk.begin(); sims.pk.end();
    for (const s of scenes) { const m = sims[s.id]; if (!m) continue; const on = here && scenes[cur].id === s.id; m.update(dt, on, film.near, T); if (on && m.busy()) film.dirty = 3; }
    // physical buttons, buzz and turntable
    for (const k in press) { press[k] = Math.max(0, press[k] - dt * 4); P.buttons[k].position.y = P.buttons[k].userData.y - Math.sin(Math.PI * press[k]) * .12; if (press[k]) film.dirty = 3; }
    if (shake > 0) { shake -= dt; const on = Math.sin(shake * 9.6) > -.2 ? 1 : 0; P.spin.rotation.x += dt * 60 * on; P.root.position.x = Math.sin(clock * 190) * .025 * on; P.root.position.z = Math.cos(clock * 170) * .02 * on; film.dirty = 3; } else P.root.position.x = P.root.position.z = 0;
    const turn = Math.max(clamp(1 - T * 1.2), smooth((T - 8.7) / .3), clamp(1 - Math.abs(T - 1) * 1.5)); if (!drag) { rot.x = damp(rot.x, 0, 2.2, dt); rot.y = damp(rot.y, 0, 2.2, dt); } if (Math.abs(rot.x) + Math.abs(rot.y) > .001) film.dirty = 3;
    P.root.rotation.set(rot.x * turn, rot.y * turn, 0);
    // part highlight
    for (const k in slabs) { const g = glow[k] = damp(glow[k] || 0, k === part ? 1 : 0, 8, dt); slabs[k].position[k === 'antenna' ? 'y' : 'x'] = (k === 'battery' ? -.9 : k === 'motor' ? 2.3 : k === 'antenna' ? 0 : 0) + (k === 'antenna' ? g * .35 : g * .35) * clamp(1 - Math.abs(T - 1) * 4); if (cur === 1 && Math.abs(g - (k === part)) > .01) film.dirty = 3; }
    copy(); P.parts.thread.at(T); P.parts.thread.m.visible = T > 1.3 && T < 8.9; drawNotes(); paintSky();
    const s = shot(T), macro = T > 1.5 && T < 7.5 ? 1 : 0, dist = s.pos.distanceTo(s.tgt), rgt = V().subVectors(s.tgt, s.pos).cross(V(0, 1, 0)).normalize();
    s.pos.addScaledVector(rgt, lk.x * dist * .035); s.pos.y += lk.y * dist * .025;
    fit(s);
    stage.aim(s);
    hoverT -= dt; if (film.moved && hoverT < 0 && !drag) { hoverT = .08; film.moved = false; hover = matchMedia('(hover:hover)').matches ? pickAt() : null; cv.style.cursor = hover ? 'pointer' : (cur === 0 || cur >= 9 || cur === 1) ? 'grab' : ''; }
    if (drag) cv.style.cursor = 'grabbing';
    if (film.dirty) { stage.render(dt); drawTags(); film.frames = (film.frames || 0) + 1; if (raw > .034 && raw < .2) { if (++slow > 50 && stage.q > .56 && !params.has('hq')) { slow = 0; stage.drop(); } } else slow = Math.max(0, slow - 2); }
    film.ms = raw * 1000; film.T = T;
  };
  layout(); root.classList.add('ready');
  const hash = scenes.findIndex(s => '#' + s.id === location.hash); if (hash > 0) { goTo(hash, true); T = goalT = readT(); }
  if (T < .1) setTimeout(() => T < .3 && buzz(), 1400);
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { const i = scrollY / segLen; const h = H; layout(); if (!reading && Math.abs(innerHeight - h) > 120) scrollTo({ top: i * segLen, behavior: 'instant' }); });
addEventListener('hashchange', () => { const i = scenes.findIndex(s => '#' + s.id === location.hash); if (i >= 0 && !reading) goTo(i); });
layout();
if (location.hash === '#read' || (reduce.matches && !params.has('film'))) setReading(true); else startFilm();
