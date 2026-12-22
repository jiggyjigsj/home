// Dot-matrix LCD drawn cell by cell onto a canvas.
const F = {
  ' ':'0000000000','!':'00005F0000','$':'242A7F2A12','%':'2313086462',"'":'0005030000','+':'08083E0808',',':'0050300000','-':'0808080808','.':'0060600000','/':'2010080402',':':'0036360000','@':'324979413E','?':'0201510906','>':'0041221408','<':'0814224100',
  0:'3E5149453E',1:'00427F4000',2:'4261514946',3:'2141454B31',4:'1814127F10',5:'2745454539',6:'3C4A494930',7:'0171090503',8:'3649494936',9:'064949291E',
  A:'7E1111117E',B:'7F49494936',C:'3E41414122',D:'7F4141221C',E:'7F49494941',F:'7F09090901',G:'3E4149497A',H:'7F0808087F',I:'00417F4100',J:'2040413F01',K:'7F08142241',L:'7F40404040',M:'7F020C027F',N:'7F0408107F',O:'3E4141413E',P:'7F09090906',Q:'3E4151215E',R:'7F09192946',S:'4649494931',T:'01017F0101',U:'3F4040403F',V:'1F2040201F',W:'3F4038403F',X:'6314081463',Y:'0708700807',Z:'6151494543',
};
export const COLS = 126, ROWS = 52, CELL = 10;

export class LCD {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = COLS * CELL; this.canvas.height = ROWS * CELL;
    this.g = this.canvas.getContext('2d');
    this.key = '';
  }
  // lines: [{t, x, y, s}] in dot units
  draw(lines, { bars = 4, inverse = false } = {}) {
    const key = JSON.stringify(lines) + bars + inverse;
    if (key === this.key) return false;
    this.key = key;
    const on = new Uint8Array(COLS * ROWS);
    const set = (x, y) => { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) on[y * COLS + x] = 1; };
    for (const { t = '', x, y, s = 1, px } of lines) {
      px?.forEach(([a, b]) => set(Math.round(a), Math.round(b)));
      [...t].forEach((c, i) => {
        const h = F[c] || F['?'];
        for (let col = 0; col < 5; col++) {
          const b = parseInt(h.substr(col * 2, 2), 16);
          for (let r = 0; r < 7; r++) if (b >> r & 1)
            for (let a = 0; a < s; a++) for (let d = 0; d < s; d++) set(x + (i * 6 + col) * s + a, y + r * s + d);
        }
      });
    }
    for (let b = 0; b < 4; b++) for (let r = 0; r < (b < bars ? 2 + b * 2 : 1); r++) { set(COLS - 16 + b * 3, 8 - r); set(COLS - 15 + b * 3, 8 - r); }
    const g = this.g, W = COLS * CELL, H = ROWS * CELL;
    g.fillStyle = '#b4c19a'; g.fillRect(0, 0, W, H);
    // unlit segments are faintly visible, as on a real STN panel
    for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) {
      const v = on[yy * COLS + xx] ^ (inverse ? 1 : 0);
      if (v) { g.fillStyle = 'rgba(40,52,38,.22)'; g.fillRect(xx * CELL + 3.5, yy * CELL + 4, CELL - 1.4, CELL - 1.4); }
    }
    for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) {
      const v = on[yy * COLS + xx] ^ (inverse ? 1 : 0);
      g.fillStyle = v ? '#1c2620' : 'rgba(60,76,52,.055)';
      g.fillRect(xx * CELL + .7, yy * CELL + .7, CELL - 1.4, CELL - 1.4);
    }
    return true;
  }
}
export const centre = (t, y, s = 1) => ({ t, s, y, x: Math.round((COLS - (t.length * 6 - 1) * s) / 2) });
