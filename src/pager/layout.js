// Board plan in centimetres. x right, z towards the viewer. Shared by the painter and the 3D parts.
export const BW = 7.4, BD = 4.8;
export const fleet = { x0: -3.42, z0: -2.12, p: .118, nx: 20, nz: 10 };
export const fleetPos = i => [fleet.x0 + (i % 20 + .5) * fleet.p, fleet.z0 + (Math.floor(i / 20) + .5) * fleet.p];
export const chips = {
  cpu: { x: .2, z: -.12, w: .86 },
  router: { x: -3.05, z: .55, w: .42 },
  stable: { x: -1.6, z: .05, w: .5 },
  canary: { x: -1.6, z: 1.05, w: .5 },
  queue: { x: -.72, z: -1.45, w: .42 },
  app: { x: 2.6, z: -.32, w: .52 },
  db: { x: 1.5, z: -.38, w: .54 },
  clone: { x: 1.5, z: .36, w: .5 },
};
export const services = i => [-3.35 + (i % 20) * .12, 1.68 + Math.floor(i / 20) * .17];
export const slots = [0, 1, 2, 3].map(i => ({ x: .3, z: .68 + i * .42 }));
export const workers = [...Array(8)].map((_, i) => ({ x: .78 + (i % 2) * .42, z: -2.05 + Math.floor(i / 2) * .38 }));
export const cans = { old: { x: 2.05, z: -1.2, w: .68 }, new: { x: 3.12, z: -1.2, w: .68 } };
export const prs = [[2.05, .72], [2.98, .72], [2.05, 1.58], [2.98, 1.58]].map(([x, z]) => ({ x, z, w: .46 }));

// Signal routes the packets follow.
export const routes = {
  inStable: [[-3.7, .55], [-3.05, .55], [-2.55, .55], [-2.05, .05], [-1.6, .05]],
  inCanary: [[-3.7, .55], [-3.05, .55], [-2.55, .55], [-2.05, 1.05], [-1.6, 1.05]],
  old: [[2.6, -2.0], [2.6, -1.86], [2.05, -1.55], [2.05, -.78], [2.42, -.45], [2.6, -.32]],
  new: [[2.6, -2.0], [2.6, -1.86], [3.12, -1.55], [3.12, -.78], [2.78, -.45], [2.6, -.32]],
};
// The through-line. Third value is where in the journey the light gets there.
export const thread = [[-3.66, -.66, 1.5], [-2.3, -.66, 2.35], [-2.3, .42, 2.8], [-2.3, 1.42, 3.2], [-.52, 1.42, 3.6], [-.52, .6, 4.2], [-.52, -.72, 4.65], [.66, -.72, 5.4], [1.02, -.72, 5.6], [1.02, 0, 6.1], [1.94, 0, 6.45], [1.94, -.68, 6.75], [3.24, -.68, 7.2], [3.24, .28, 7.5], [2.52, .28, 7.75], [2.52, 2.02, 8.35], [3.66, 2.02, 8.6]];
// serpentine lane from the broker to the workers
export const lane = [[-.72, -1.45], [-.4, -1.45], [-.4, -2.02], [-.22, -2.02], [-.22, -1.0], [-.04, -1.0], [-.04, -2.02], [.14, -2.02], [.14, -1.0], [.32, -1.0], [.32, -2.02], [.5, -2.02]];

export class Path {
  constructor(pts) {
    this.p = pts; this.d = [0];
    for (let i = 1; i < pts.length; i++) this.d.push(this.d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.len = this.d.at(-1);
  }
  at(u) {
    const s = Math.max(0, Math.min(1, u)) * this.len; let i = 1;
    while (i < this.d.length - 1 && this.d[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], k = (s - this.d[i - 1]) / (this.d[i] - this.d[i - 1] || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(-(b[1] - a[1]), b[0] - a[0])];
  }
}
