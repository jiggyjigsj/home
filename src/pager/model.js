import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BW, BD, chips, services, slots, workers, cans, prs, fleetPos, thread } from './layout.js';
import { paintBoard, label, batteryWrap, busy, mulberry } from './paint.js';
import { LCD, COLS, ROWS } from './lcd.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();

// Rounded-rectangle outline with a fixed point count, so outlines of any size can be lofted together.
function outline({ w, h, r, cz = 0 }, K = 14, L = 6) {
  const p = [], x = w / 2 - r, z = h / 2 - r;
  const c = [[x, z, 0], [-x, z, 1], [-x, -z, 2], [x, -z, 3]];
  c.forEach(([cx, czz, q], i) => {
    for (let k = 0; k <= K; k++) { const a = (q + k / K) * Math.PI / 2; p.push([cx + Math.cos(a) * r, czz + Math.sin(a) * r + cz]); }
    const last = p.at(-1), n = c[(i + 1) % 4], a = (q + 1) * Math.PI / 2, nx = [n[0] + Math.cos(a) * r, n[1] + Math.sin(a) * r + cz];
    for (let l = 1; l < L; l++) p.push([last[0] + (nx[0] - last[0]) * l / L, last[1] + (nx[1] - last[1]) * l / L]);
  });
  return p;
}
function loft(rings) {
  const o = rings.map(r => outline(r)), n = o[0].length, pos = [], idx = [];
  o.forEach((ps, i) => ps.forEach(([x, z]) => pos.push(x, rings[i].y, z)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const inset = (b, d, y) => ({ ...b, w: b.w - d * 2, h: b.h - d * 2, r: Math.max(.02, b.r - d), y });
function fillet(b, y, r, dir, n = 8) { return [...Array(n + 1)].map((_, i) => { const a = i / n * Math.PI / 2; return inset(b, r * (1 - Math.cos(a)), y + dir * r * Math.sin(a)); }); }

export class Batch {
  constructor(geo, mat, max, { cast = true, colors = false } = {}) {
    this.m = new THREE.InstancedMesh(geo, mat, max); this.m.castShadow = cast; this.m.receiveShadow = true; this.m.frustumCulled = false; this.n = 0;
    if (colors) this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  }
  set(i, x, y, z, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) { M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); this.m.setMatrixAt(i, M4); }
  add(...a) { this.set(this.n++, ...a); return this; }
  done() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true; return this.m; }
}

export function buildPager(px) {
  const root = new THREE.Group(), mats = {};
  const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o);

  mats.case = phys({ color: 0x8fe9e2, transmission: .97, roughness: .1, thickness: .3, ior: 1.38, attenuationColor: new THREE.Color('#54d8d0'), attenuationDistance: 2.2, emissive: new THREE.Color('#0fb3b4'), emissiveIntensity: .2, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7 });
  // Edge-lit plastic: light pools where the wall turns away from the viewer.
  mats.case.onBeforeCompile = m => { m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\nvarying float vYo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvYo = position.y;'); m.fragmentShader = m.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vYo;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rimF = 1. - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance *= mix(vec3(.4,.5,.52), vec3(1.05,1.5,1.55), pow(rimF, 1.3)) * mix(1.45, .8, smoothstep(-1.3, 1.2, vYo));'); };
  mats.epoxy = std({ color: 0x15171f, roughness: .5, metalness: .05 });
  mats.lead = std({ color: 0xcfd4dc, roughness: .24, metalness: 1 });
  mats.gold = std({ color: 0xe9b75a, roughness: .24, metalness: 1 });
  mats.nickel = std({ color: 0xc9cdd6, roughness: .32, metalness: 1 });
  mats.copper = std({ color: 0xd98350, roughness: .3, metalness: 1 });
  mats.ceramic = std({ color: 0xb58b62, roughness: .55 });
  mats.rubber = std({ color: 0xff5a4a, roughness: .58 });
  mats.white = std({ color: 0xf2f4fb, roughness: .45 });

  /* ---- case ---- */
  const body = { w: 8.4, h: 5.8, r: 1.05 }, win = { w: 6.25, h: 2.78, r: .3, cz: -.62 };
  const front = new THREE.Group();
  const fr = [inset(body, .3, .26), inset(body, .04, .26), inset(body, 0, .31), { ...body, y: .7 }, ...fillet(body, .78, .5, 1, 10)];
  const lip = { ...win, w: win.w + .22, h: win.h + .22, r: .41 };
  fr.push({ ...lip, w: lip.w + .1, h: lip.h + .1, r: .46, y: 1.28 }, { ...lip, y: 1.27 }, { ...lip, w: lip.w - .08, h: lip.h - .08, r: .37, y: 1.22 }, { ...win, y: 1.1 }, { ...win, y: 1.02 }, { ...lip, w: lip.w + .3, h: lip.h + .3, r: .5, y: 1.0 }, inset(body, .75, 1.0), inset(body, .34, .74), inset(body, .3, .26));
  const shell = new THREE.Mesh(loft(fr), mats.case); shell.castShadow = true; front.add(shell);

  const btnGeo = (w, h, r) => { const b = { w, h, r }; return loft([{ ...b, y: 0 }, { ...b, y: .13 }, ...fillet(b, .13, .09, 1, 6), { w: .02, h: .02, r: .01, y: .235 }]); };
  const buttons = {};
  const glyph = (t, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: label([t], { w: 512, h: 256, size: 150, weight: 800, color: '#fff', align: 'center', stretch: 'expanded' }), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .24; return m; };
  for (const [k, x, w, t, mat] of [['prev', -2.62, .92, '<', mats.rubber], ['next', -1.52, .92, '>', mats.rubber], ['read', 2.05, 2.0, 'Read', mats.white]]) {
    const g = new THREE.Group(), m = new THREE.Mesh(btnGeo(w, .74, .37), mat); m.castShadow = true; g.add(m);
    const gl = glyph(t, 1.0); if (k === 'read') gl.material.color.set('#2a0f3c'); g.add(gl); g.position.set(x, 1.24, 1.68); g.userData.y = 1.24; g.userData.hit = m; front.add(g); buttons[k] = g;
  }
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new RoundedBoxGeometry(.075, .05, .5, 4, .024), mats.epoxy); s.position.set(-.42 + i * .19, 1.275, 1.68); front.add(s); }
  root.add(front);

  const back = new THREE.Group();
  const br = [inset(body, .3, .24), inset(body, .04, .24), inset(body, 0, .2), { ...body, y: -.85 }, ...fillet(body, -.85, .5, -1, 10), { w: .04, h: .04, r: .02, y: -1.36 }, { w: .04, h: .04, r: .02, y: -1.2 }, inset(body, .7, -1.2), inset(body, .36, -.95), inset(body, .3, -.7), inset(body, .3, .24)];
  const tub = new THREE.Mesh(loft(br.reverse()), mats.case); tub.castShadow = true; back.add(tub);
  root.add(back);

  /* ---- display ---- */
  const lcd = new LCD(), lcdG = new THREE.Group();
  const lcdTex = new THREE.CanvasTexture(lcd.canvas); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 16;
  mats.lcd = std({ map: lcdTex, emissiveMap: lcdTex, emissive: 0xffffff, emissiveIntensity: .2, roughness: .36, metalness: 0 });
  const frame = new THREE.Mesh(new RoundedBoxGeometry(6.6, .22, 3.15, 4, .07), mats.epoxy); frame.position.set(0, .83, -.62); frame.castShadow = frame.receiveShadow = true;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.95, 5.95 * ROWS / COLS), mats.lcd); panel.rotation.x = -Math.PI / 2; panel.position.set(0, .945, -.62); panel.receiveShadow = true;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.75), phys({ color: 0xffffff, transparent: true, opacity: .07, roughness: .04, metalness: 0, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false })); glass.rotation.x = -Math.PI / 2; glass.position.set(0, .985, -.62);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(2.4, .02, .5), mats.copper); ribbon.position.set(0, .72, .95); ribbon.rotation.x = .5;
  lcdG.add(frame, panel, glass, ribbon); root.add(lcdG);

  /* ---- circuit board ---- */
  const board = new THREE.Group(), p = paintBoard(px);
  const sh = new THREE.Shape(); { const w = BW / 2, h = BD / 2, r = .5; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.absarc(w - r, -h + r, r, -Math.PI / 2, 0); sh.lineTo(w, h - r); sh.absarc(w - r, h - r, r, 0, Math.PI / 2); sh.lineTo(-w + r, h); sh.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); sh.lineTo(-w, -h + r); sh.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); }
  const pg = new THREE.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: false, curveSegments: 16 });
  { const uv = pg.attributes.uv, ps = pg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / BW + .5, ps.getY(i) / BD + .5); }
  mats.pcb = std({ map: p.map, roughnessMap: p.rm, metalnessMap: p.rm, metalness: 1, roughness: 1, bumpMap: p.bump, bumpScale: 1.6 });
  mats.edge = std({ color: 0x8a5ab0, roughness: .7 });
  const pcb = new THREE.Mesh(pg, [mats.pcb, mats.edge]); pcb.rotation.x = -Math.PI / 2; pcb.position.y = -.16; pcb.receiveShadow = pcb.castShadow = true; board.add(pcb);

  const pinGeo = (() => { const g = new RoundedBoxGeometry(.022, .02, .1, 1, .006); return g; })();
  const chip = (w, lines, { h = .1, d = w, pins = 'quad', mat = mats.epoxy, ink } = {}) => {
    const g = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, .014), mat); b.position.y = h / 2 + .03; b.castShadow = b.receiveShadow = true; g.add(b);
    const n = pins === 'quad' ? Math.round(w / .055) : 4, B = new Batch(pinGeo, mats.lead, n * 4), o = w / 2 + .04;
    for (let i = 0; i < n; i++) {
      const t = pins === 'quad' ? (i - (n - 1) / 2) * (w * .92 / n) : (i - 1.5) * .055, od = d / 2 + .035;
      B.add(t, .018, -od).add(t, .018, od); if (pins === 'quad') B.add(-o, .018, t, { ry: Math.PI / 2 }).add(o, .018, t, { ry: Math.PI / 2 });
    }
    g.add(B.done());
    if (lines) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w * .94, d * .94), new THREE.MeshStandardMaterial({ map: label(lines, { h: Math.round(512 * d / w), size: 512 * .15, color: ink }), transparent: true, roughness: .6, depthWrite: false })); l.rotation.x = -Math.PI / 2; l.position.y = h + .032; g.add(l); }
    g.userData.h = h + .03; return g;
  };
  const put = (g, { x, z }, y = 0) => { g.position.set(x, y, z); board.add(g); return g; };

  const parts = {};
  parts.cpu = put(chip(chips.cpu.w, [['Kubernetes', 72], ['control plane', 58], ['API, scheduler,', 44], ['controllers, etcd', 44]], { h: .13 }), chips.cpu);
  parts.router = put(chip(chips.router.w, ['Router'], { h: .09 }), chips.router);
  parts.stable = put(chip(chips.stable.w, [['Stable', 100], ['v1', 76]]), chips.stable);
  parts.canary = put(chip(chips.canary.w, [['Canary', 100], ['v2', 76]]), chips.canary);
  parts.queue = put(chip(chips.queue.w, ['Broker']), chips.queue);
  parts.app = put(chip(chips.app.w, [['App', 110], ['pods', 76]], { h: .11 }), chips.app);

  // database: the live socket and the clone beside it, each with an old and a new engine
  const engine = v => chip(chips.db.w, [['Postgres', 74], ['', 34], [v, 104]], { h: .12 });
  parts.db = [put(engine('14'), chips.db), put(engine('18'), chips.db), put(engine('14'), chips.clone), put(engine('18'), chips.clone)];
  parts.db.forEach(g => { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .012, .03), new THREE.MeshBasicMaterial({ toneMapped: false })); l.position.set(.18, .156, -.18); g.add(l); g.userData.led = l; });

  // fleet: 200 individually addressable clusters
  mats.fleet = std({ color: 0xffffff, roughness: .48 });
  parts.fleet = new Batch(new RoundedBoxGeometry(.09, .034, .09, 2, .007), mats.fleet, 200, { colors: true });
  mats.led = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  parts.fleetLed = new Batch(new THREE.BoxGeometry(.03, .006, .012), mats.led, 200, { cast: false, colors: true });
  for (let i = 0; i < 200; i++) { const [x, z] = fleetPos(i); parts.fleet.add(x, .022, z); parts.fleetLed.add(x, .042, z); }
  board.add(parts.fleet.done(), parts.fleetLed.done());

  // the 60 migrated services
  parts.services = new Batch(new RoundedBoxGeometry(.078, .05, .1, 2, .008), std({ color: 0xf2f4fb, roughness: .4 }), 60);
  for (let i = 0; i < 60; i++) { const [x, z] = services(i); parts.services.add(x, .025, z); } board.add(parts.services.done());

  // preview daughterboards
  parts.slots = slots.map((s, i) => {
    const sock = new THREE.Mesh(new RoundedBoxGeometry(1.36, .13, .13, 2, .02), mats.epoxy); sock.position.set(s.x, .065, s.z); sock.castShadow = sock.receiveShadow = true; board.add(sock);
    const g = new THREE.Group();
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.24, .56, .035, 2, .012), mats.white); b.castShadow = b.receiveShadow = true; g.add(b);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .56), new THREE.MeshStandardMaterial({ map: label([], { w: 1024, h: 462 }), transparent: true, roughness: .5, depthWrite: false })); t.position.z = .0185; g.add(t);
    ['Web', 'Worker', 'Postgres'].forEach((n, k) => { const c = chip(.24, [[n, n.length > 6 ? 92 : 112]], { h: .05 }); c.rotation.x = Math.PI / 2; c.position.set(-.36 + k * .36, -.03, .018); g.add(c); });
    const gp = new Batch(new THREE.BoxGeometry(.03, .07, .038), mats.gold, 20, { cast: false }); for (let k = 0; k < 20; k++) gp.add(-.55 + k * .058, -.25, 0); g.add(gp.done());
    const led = new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .02), new THREE.MeshBasicMaterial({ toneMapped: false })); led.position.set(.55, .215, .025); g.add(led);
    g.userData = { led, text: t, s }; board.add(g); return g;
  });

  // queue workers
  parts.workers = workers.map((w, i) => { const g = put(chip(.24, [[`W${i + 1}`, 150]], { d: .17, h: .08, pins: 'dual' }), w); const led = new THREE.Mesh(new THREE.BoxGeometry(.04, .01, .02), new THREE.MeshBasicMaterial({ toneMapped: false })); led.position.set(.08, .118, -.05); g.add(led); g.userData.led = led; return g; });

  // shield cans and loop antenna
  const can = (k, t) => {
    const g = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(cans[k].w, .24, cans[k].w, 4, .04), mats.nickel.clone()); b.position.y = .12; b.castShadow = b.receiveShadow = true; g.add(b); g.userData.mat = b.material;
    const holes = new Batch(new THREE.CylinderGeometry(.018, .018, .004, 12), mats.epoxy, 24, { cast: false }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) holes.add(-.2 + i * .08, .241, s * .25); g.add(holes.done());
    const l = new THREE.Mesh(new THREE.PlaneGeometry(.6, .3), new THREE.MeshStandardMaterial({ map: label(t, { h: 256, size: 72, align: 'center', color: '#2a0f3c' }), transparent: true, depthWrite: false })); l.rotation.x = -Math.PI / 2; l.position.y = .2415; g.add(l);
    return put(g, cans[k]);
  };
  parts.canOld = can('old', [['Old edge', 104]]); parts.canNew = can('new', [['Traefik', 104], ['Cloud Armor', 62]]);
  { const strap = new THREE.Shape(); const w = .82, h = .62, r = .2, t = .05; const rr = (P, w, h, r) => { P.moveTo(-w, 0); P.lineTo(-w, h - r); P.absarc(-w + r, h - r, r, Math.PI, Math.PI / 2, true); P.lineTo(w - r, h); P.absarc(w - r, h - r, r, Math.PI / 2, 0, true); P.lineTo(w, 0); }; rr(strap, w, h, r); strap.lineTo(w - t, 0); strap.lineTo(w - t, h - r); strap.absarc(w - r, h - r, r - t, 0, Math.PI / 2, false); strap.lineTo(-w + r, h - t); strap.absarc(-w + r, h - r, r - t, Math.PI / 2, Math.PI, false); strap.lineTo(-w + t, 0);
    const a = new THREE.Mesh(new THREE.ExtrudeGeometry(strap, { depth: .16, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 20 }), mats.gold); a.position.set(2.61, 0, -2.2); a.castShadow = a.receiveShadow = true; board.add(a); parts.antenna = a; }

  // passives scattered where the plan is free
  { const rnd = mulberry(21), bodyB = new Batch(new RoundedBoxGeometry(.07, .042, .046, 1, .006), std({ color: 0xffffff, roughness: .5 }), 520, { colors: true }), caps = new Batch(new RoundedBoxGeometry(.022, .046, .05, 1, .006), mats.lead, 1040, { cast: false }), taken = [];
    const col = [0xb58b62, 0x9c7550, 0x23252e, 0x23252e, 0xd6d9e6].map(c => new THREE.Color(c));
    const place = (x, z, ry) => { if (Math.abs(x) > BW / 2 - .15 || Math.abs(z) > BD / 2 - .15 || busy(x, z) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < .115) || bodyB.n >= 500) return; taken.push([x, z]);
      bodyB.m.setColorAt(bodyB.n, col[Math.floor(rnd() * 5)]); bodyB.add(x, .023, z, { ry }); const dx = Math.cos(ry) * .034, dz = -Math.sin(ry) * .034; caps.add(x + dx, .023, z + dz, { ry }).add(x - dx, .023, z - dz, { ry }); };
    for (let i = 0; i < 150; i++) { const x = (rnd() - .5) * BW, z = (rnd() - .5) * BD, ry = rnd() > .5 ? 0 : Math.PI / 2, n = 2 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) place(x + (ry ? k * .12 : 0), z + (ry ? 0 : k * .12), ry); }
    board.add(bodyB.done(), caps.done());
    // tall parts: crystal, electrolytics, coils
    const cyl = (x, z, r, h, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), m); c.position.set(x, h / 2, z); c.castShadow = c.receiveShadow = true; board.add(c); return c; };
    for (const [x, z] of [[-.72, .42], [1.34, 1.24], [1.34, 1.54], [-.88, 1.9]]) { cyl(x, z, .11, .26, mats.nickel); cyl(x, z, .116, .04, mats.epoxy); const top = new THREE.Mesh(new THREE.CircleGeometry(.1, 32, 0, Math.PI), mats.rubber); top.rotation.x = -Math.PI / 2; top.position.set(x, .2615, z); board.add(top); }
    const xt = new THREE.Mesh(new RoundedBoxGeometry(.44, .16, .19, 6, .08), mats.nickel); xt.position.set(-3.3, .08, 1.16); xt.castShadow = true; board.add(xt);
    for (const [x, z] of [[-.95, -.3], [3.4, .02]]) { const cv = new THREE.CatmullRomCurve3([...Array(90)].map((_, i) => { const a = i / 89 * Math.PI * 2 * 7; return new THREE.Vector3((i / 89 - .5) * .38, .09 + Math.cos(a) * .075, Math.sin(a) * .075); })); const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 260, .02, 8), mats.copper); m.position.set(x, 0, z); m.rotation.y = z < -.1 ? 0 : Math.PI / 2; m.castShadow = true; board.add(m); }
  }

  // pick-and-place heads
  parts.heads = prs.map((q, i) => {
    const g = new THREE.Group(), noz = new THREE.Group();
    const cyl = (r1, r2, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 40), m); c.position.y = y; c.castShadow = true; noz.add(c); return c; };
    cyl(.05, .035, .16, .08, mats.epoxy); cyl(.085, .05, .1, .21, mats.lead); cyl(.05, .05, .3, .4, mats.nickel); const ring = cyl(.135, .135, .05, .57, new THREE.MeshBasicMaterial({ toneMapped: false })); cyl(.16, .16, .34, .77, mats.white); cyl(.165, .165, .06, .97, std({ color: 0xff5a4a, roughness: .4 })); cyl(.16, .16, 3, 2.5, mats.white);
    const c = chip(q.w, [[`PR ${i + 1}`, 120], [['Cache fix', 'Dashboard', 'Migration', 'Alert rule'][i], 72]]); g.add(noz, c); g.userData = { noz, chip: c, ring }; board.add(g); return g;
  });
  root.add(board);

  /* ---- battery and motor, under the board ---- */
  const power = new THREE.Group();
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(.49, .49, 4.1, 64, 1, true), std({ map: batteryWrap(), roughness: .32 })); cell.rotation.z = Math.PI / 2; cell.castShadow = true;
  const capA = new THREE.Mesh(new THREE.CylinderGeometry(.47, .47, 4.24, 64), mats.nickel); capA.rotation.z = Math.PI / 2; const nub = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .16, 32), mats.nickel); nub.rotation.z = Math.PI / 2; nub.position.x = 2.18;
  power.add(cell, capA, nub); power.position.set(-.9, -.68, 1.55); root.add(power);
  const motor = new THREE.Group();
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .95, 48), mats.nickel); mb.rotation.z = Math.PI / 2; mb.castShadow = true;
  const ax = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .5, 16), mats.lead); ax.rotation.z = Math.PI / 2; ax.position.x = .7;
  const wt = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .34, 40, 1, false, 0, Math.PI), mats.gold); wt.rotation.z = Math.PI / 2; const spin = new THREE.Group(); spin.add(wt); spin.position.x = .82; wt.castShadow = true;
  motor.add(mb, ax, spin); motor.position.set(2.3, -.68, 1.55); root.add(motor);

  /* ---- the thread: light that runs ahead of the camera, from one place to the next ---- */
  { const cv = new THREE.CatmullRomCurve3(thread.map(([x, z]) => new THREE.Vector3(x, .03, z)), false, 'catmullrom', .08), ln = [0]; thread.forEach((q, i) => i && ln.push(ln[i - 1] + Math.hypot(q[0] - thread[i - 1][0], q[1] - thread[i - 1][1])));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 0 }, c: { value: new THREE.Color('#7ff5ff') }, o: { value: 1 } }, vertexShader: 'varying float u;void main(){u=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float u;uniform float h,o;uniform vec3 c;void main(){float d=h-u;if(d<0.)discard;gl_FragColor=vec4(c*(.75+5.*exp(-d*95.)),o*(.62+.38*exp(-d*30.)));}' });
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 900, .017, 6), mat); m.frustumCulled = false; board.add(m);
    parts.thread = { m, at(T) { let i = 1; while (i < thread.length - 1 && thread[i][2] < T) i++; const a = thread[i - 1], b = thread[i], k = Math.min(1, Math.max(0, (T - a[2]) / (b[2] - a[2]))); mat.uniforms.h.value = (ln[i - 1] + (ln[i] - ln[i - 1]) * k) / ln.at(-1); } }; }

  /* ---- packets: light travelling along copper ---- */
  const packets = new Batch(new THREE.CapsuleGeometry(.02, .024, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), 260, { cast: false, colors: true }); board.add(packets.done());

  return { root, front, back, lcdG, board, power, motor, spin, buttons, parts, packets, lcd, lcdTex, mats, panel };
}
