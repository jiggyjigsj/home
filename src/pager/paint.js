import * as THREE from 'three';
import { BW, BD, fleet, chips, services, slots, workers, cans, prs, routes, lane, fleetPos, thread } from './layout.js';

export const FONT = '"Mona Sans Variable"';
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

// Paints solder mask, copper, pads and silkscreen. Returns colour, roughness/metalness and height maps.
export function paintBoard(px) {
  const W = Math.round(BW * px), H = Math.round(BD * px);
  const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const C = mk(), R = mk(), B = mk();
  const layers = [C, R, B].map(c => { const g = c.getContext('2d'); g.setTransform(px, 0, 0, px, W / 2, H / 2); g.lineJoin = g.lineCap = 'round'; return g; });
  const [c, r, b] = layers;
  const RM = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
  const mask = '#35104f', copper = '#6d2f96', gold = '#e6b65c', silk = '#fff3fb';
  c.fillStyle = mask; r.fillStyle = RM(.42, 0); b.fillStyle = '#666'; layers.forEach(g => g.fillRect(-BW / 2, -BD / 2, BW, BD));

  const all = f => layers.forEach(f);
  const line = (pts, w, off = 0) => {
    [[c, copper], [b, '#a8a8a8']].forEach(([g, s]) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x + off, z + off)); g.stroke(); });
  };
  const pad = (x, z, w, d = w, rad = .01) => {
    c.fillStyle = gold; r.fillStyle = RM(.28, 1); b.fillStyle = '#8c8c8c';
    all(g => { g.beginPath(); g.roundRect(x - w / 2, z - d / 2, w, d, rad); g.fill(); });
  };
  const via = (x, z, q = .028) => {
    c.fillStyle = gold; r.fillStyle = RM(.3, 1); b.fillStyle = '#999';
    all(g => { g.beginPath(); g.arc(x, z, q, 0, 7); g.fill(); });
    c.fillStyle = '#0d0314'; r.fillStyle = RM(.9, 0); b.fillStyle = '#000';
    all(g => { g.beginPath(); g.arc(x, z, q * .5, 0, 7); g.fill(); });
  };
  const text = (t, x, z, s, { align = 'left', w = 600, st = 100, rot = 0 } = {}) => {
    c.save(); c.translate(x, z); c.rotate(rot); c.scale(.01, .01);
    c.font = `${w} ${s * 100}px ${FONT}`; c.fontStretch = st > 110 ? 'expanded' : st < 90 ? 'condensed' : 'normal';
    c.textAlign = align; c.fillStyle = silk; c.fillText(t, 0, 0); c.restore();
  };
  const box = (x, z, w, d, rad = .03, lw = .012) => { c.strokeStyle = silk; c.lineWidth = lw; c.beginPath(); c.roundRect(x - w / 2, z - d / 2, w, d, rad); c.stroke(); };

  // Ground pour: a fine hatch that catches light at macro distance.
  c.save(); c.strokeStyle = 'rgba(214,130,255,.13)'; c.lineWidth = .008; c.beginPath();
  for (let i = -8; i < 8; i += .07) { c.moveTo(i, -BD / 2); c.lineTo(i + BD, BD / 2); }
  c.stroke(); c.restore();

  // Buses between regions and the control plane.
  const bus = (pts, n, gap = .036, w = .015) => { for (let i = 0; i < n; i++) line(pts, w, (i - (n - 1) / 2) * gap); };
  bus([[-1.02, -.78], [-.72, -.78], [-.3, -.36], [.2, -.36]], 8);
  bus([[-1.3, .05], [-.7, .05], [-.62, -.03], [.2, -.03]], 5);
  bus([[-1.3, 1.05], [-.92, 1.05], [-.46, .5], [-.1, .14], [.2, .14]], 4);
  bus([[.2, .1], [.2, .5]], 9);
  bus([[.05, -.1], [.05, -.84], [-.5, -.84], [-.72, -1.1], [-.72, -1.45]], 3);
  bus([[.2, -.2], [1.0, -.2], [1.0, -.6], [1.0, -.82]], 4);
  bus([[.2, -.05], [1.5, -.05], [1.8, -.32], [2.6, -.32]], 6);
  bus([[.2, .06], [1.35, .06], [1.62, .33], [1.62, 1.15], [2.05, 1.15], [3.3, 1.15]], 5);
  prs.forEach(p => bus([[p.x, p.z], [p.x, 1.15]], 3, .07));
  Object.values(routes).forEach(p => line(p, .06));
  line(lane, .05); line(thread, .05); line([[chips.db.x, chips.db.z], [chips.app.x, chips.app.z]], .05);
  workers.forEach(w => line([[.5, -2.02], [.57, -1.95], [.57, w.z], [w.x, w.z]], .02));
  slots.forEach(s => bus([[s.x - .5, s.z], [s.x - .8, s.z]], 2, .04));

  // Stray vias.
  const rnd = mulberry(7);
  for (let i = 0; i < 260; i++) {
    const x = (rnd() - .5) * (BW - .3), z = (rnd() - .5) * (BD - .3);
    if (busy(x, z)) continue; via(x, z, .017 + rnd() * .012);
  }

  // Fleet region: 200 landing pads.
  for (let i = 0; i < 200; i++) { const [x, z] = fleetPos(i); for (const dx of [-.02, .02]) for (const dz of [-.02, .02]) pad(x + dx, z + dz, .022, .022, .011); }
  box(fleet.x0 + 1.18, fleet.z0 + .59, 2.44, 1.26);
  text('FLEET', -3.45, -.77, .1, { w: 800, st: 125 }); text('U1 to U200, one per cluster', -2.98, -.77, .062);

  // Delivery.
  for (const k of ['router', 'stable', 'canary', 'cpu', 'queue', 'app', 'db', 'clone']) qfpPads(chips[k]);
  text('STABLE', -1.6, -.36, .085, { align: 'center', w: 800, st: 125 }); text('CANARY', -1.6, 1.5, .085, { align: 'center', w: 800, st: 125 });
  text('RELEASE', -3.42, .2, .1, { w: 800, st: 125 });
  for (let i = 0; i < 60; i++) { const [x, z] = services(i); pad(x - .032, z, .024, .07, .004); pad(x + .032, z, .024, .07, .004); }
  box(-2.21, 1.85, 2.5, .52); text('60 SERVICES', -3.42, 1.54, .08, { w: 800, st: 125 });

  // Preview sockets.
  slots.forEach((s, i) => { box(s.x, s.z, 1.42, .17, .02); text(`J${i + 1}`, s.x + .78, s.z + .03, .08, { w: 800 }); for (let k = 0; k < 22; k++) pad(s.x - .6 + k * .057, s.z + .055, .024, .04, .003); });
  text('PREVIEWS', -.42, 2.25, .1, { w: 800, st: 125 });

  // Scaling.
  workers.forEach((w, i) => { sop(w.x, w.z); text(`W${i + 1}`, w.x + (i % 2 ? .2 : -.2), w.z - .13, .05, { align: i % 2 ? 'left' : 'right', w: 700 }); });
  text('QUEUE', -.72, -1.76, .085, { align: 'center', w: 800, st: 125 });

  text('DATABASE', 1.5, -.76, .066, { align: 'center', w: 800, st: 125 }); text('CLONE', 1.5, .74, .066, { align: 'center', w: 800, st: 125 });
  // Edge.
  for (const [k, t] of [['old', 'OLD EDGE'], ['new', 'GATEWAY']]) { const q = cans[k]; box(q.x, q.z, q.w + .12, q.w + .12); }
  pad(1.86, -2.12, .16, .16); pad(3.36, -2.12, .16, .16); pad(2.6, -2.02, .12, .12, .06);

  // Agents.
  prs.forEach((p, i) => { qfpPads(p); text(`PR ${i + 1}`, p.x, p.z + (i < 2 ? -.37 : .42), .08, { align: 'center', w: 800, st: 125 }); });

  // Maker's mark.
  text('JIGGY', 1.62, 2.24, .2, { w: 900, st: 125 }); text('Rev 2026, Austin TX', 2.52, 2.24, .075, { w: 500 });
  text('CONTROL PLANE', .2, .47, .066, { align: 'center', w: 800, st: 125 });
  for (const [x, z] of [[-3.52, 2.22], [3.52, 2.22], [3.52, -2.22]]) { pad(x, z, .26, .26, .13); c.fillStyle = '#0d0314'; r.fillStyle = RM(1, 0); all(g => { g.beginPath(); g.arc(x, z, .07, 0, 7); g.fill(); }); }

  function qfpPads({ x, z, w }) {
    const n = Math.round(w / .055), o = w / 2 + .05;
    for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * (w * .92 / n); pad(x + t, z - o, .024, .09, .004); pad(x + t, z + o, .024, .09, .004); pad(x - o, z + t, .09, .024, .004); pad(x + o, z + t, .09, .024, .004); }
    pad(x, z, w * .45); c.strokeStyle = silk; c.lineWidth = .012;
    const q = w / 2 + .12; for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(x + a * q, z + d * (q - .08)); c.lineTo(x + a * q, z + d * q); c.lineTo(x + a * (q - .08), z + d * q); c.stroke(); }
    c.fillStyle = silk; c.beginPath(); c.arc(x - q - .04, z - q, .018, 0, 7); c.fill();
  }
  function sop(x, z) { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) pad(x + (i - 1.5) * .055, z + s * .11, .028, .06, .004); }

  return { map: tex(C), rm: tex(R, false), bump: tex(B, false) };
}
export function busy(x, z) {
  const inb = (cx, cz, w, d = w) => Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2;
  if (inb(-2.24, -1.45, 2.6, 1.5)) return true;
  if (inb(-2.21, 1.85, 2.65, .8) || inb(.3, 1.35, 1.8, 1.9) || inb(.45, -1.42, 2.1, 1.5)) return true;
  if (inb(2.52, 1.15, 1.9, 1.9) || inb(2.4, 2.2, 1.9, .3)) return true;
  if (Object.values(cans).some(q => inb(q.x, q.z, 1, 1.2))) return true;
  if (Object.values(chips).some(q => inb(q.x, q.z, q.w + .34))) return true;
  return [thread, ...Object.values(routes)].some(p => p.some((a, i) => i && seg(x, z, p[i - 1], a) < .09));
}
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Laser-marked or printed label on a transparent ground.
export function label(lines, { w = 512, h = 512, color = 'rgba(214,220,235,.82)', size = 74, weight = 600, bg, stretch = 'normal', align = 'left' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = color; g.textAlign = align; g.fontStretch = stretch;
  lines.forEach((t, i) => { const s = Array.isArray(t) ? t[1] : size; g.font = `${weight} ${s}px ${FONT}`; g.fillText(Array.isArray(t) ? t[0] : t, align === 'center' ? w / 2 : 48, h / 2 + (i - (lines.length - 1) / 2) * size * 1.18 + size * .34); });
  return tex(c);
}
export function batteryWrap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d');
  g.fillStyle = '#f3f5fb'; g.fillRect(0, 0, 1024, 768); g.fillStyle = '#2a0f3c'; g.fillRect(0, 0, 230, 768); g.fillStyle = '#ff5a4a'; g.fillRect(230, 0, 34, 768);
  g.fillStyle = '#2a0f3c'; g.fontStretch = 'expanded';
  for (const y of [170, 554]) { g.font = `900 120px ${FONT}`; g.fillText('AAA', 330, y); g.font = `600 44px ${FONT}`; g.fillText('1.5 V alkaline', 660, y - 6); g.fillStyle = '#fff'; g.font = `800 90px ${FONT}`; g.fillText('+', 80, y); g.fillStyle = '#2a0f3c'; }
  return tex(c);
}
