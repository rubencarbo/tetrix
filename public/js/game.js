// Lógica del juego: no sabe nada de Three.js. Tablero 10x22 (20 filas visibles), y hacia arriba.
const COLS = 10, ROWS = 22, VISIBLE = 20;
// Orden de tipos: I O T S Z J L
const SHAPES = [
  { n: 4, c: [[0, 2], [1, 2], [2, 2], [3, 2]] },
  { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { n: 3, c: [[0, 1], [1, 1], [2, 1], [1, 2]] },
  { n: 3, c: [[0, 1], [1, 1], [1, 2], [2, 2]] },
  { n: 3, c: [[1, 1], [2, 1], [0, 2], [1, 2]] },
  { n: 3, c: [[0, 1], [1, 1], [2, 1], [0, 2]] },
  { n: 3, c: [[0, 1], [1, 1], [2, 1], [2, 2]] },
];
const ROT = SHAPES.map(({ n, c }) => {
  const out = [c];
  for (let i = 0; i < 3; i++) out.push(out[i].map(([x, y]) => [y, n - 1 - x]));
  return out;
});
// Desplazamientos de rotación (SRS) en sentido horario; el antihorario es el inverso.
const KICK = [[[-1, 0], [-1, 1], [0, -2], [-1, -2]], [[1, 0], [1, -1], [0, 2], [1, 2]], [[1, 0], [1, 1], [0, -2], [1, -2]], [[-1, 0], [-1, -1], [0, 2], [-1, 2]]];
const KICK_I = [[[-2, 0], [1, 0], [-2, -1], [1, 2]], [[-1, 0], [2, 0], [-1, 2], [2, -1]], [[2, 0], [-1, 0], [2, 1], [-1, -2]], [[1, 0], [-2, 0], [1, -2], [-2, 1]]];

// Azar con semilla: en un duelo los dos jugadores reciben la misma secuencia de piezas
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const JUNK = 7; // tipo de los bloques de basura
const ATTACK = [0, 0, 1, 2, 4]; // líneas que se envían al rival según las completadas

class Game {
  constructor(on = () => {}, seed) { this.on = on; this.rand = seed === undefined ? Math.random : seeded(seed); this.reset(); }
  reset() {
    this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = []; this.queue = []; this.hold = null; this.held = false;
    this.score = 0; this.lines = 0; this.level = 1; this.combo = -1; this.over = false;
    this.pending = 0; this.sent = 0; this.rush = 0; // duelo: basura en camino, total enviado y nivel mínimo por tiempo
    while (this.queue.length < 4) this.queue.push(this.draw());
    this.spawn();
  }
  draw() {
    if (!this.bag.length) {
      this.bag = [0, 1, 2, 3, 4, 5, 6];
      for (let i = 6; i > 0; i--) { const j = this.rand() * (i + 1) | 0; [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
    }
    return this.bag.pop();
  }
  spawn(type) {
    if (type === undefined) { type = this.queue.shift(); this.queue.push(this.draw()); }
    const n = SHAPES[type].n;
    this.cur = { type, r: 0, x: n === 2 ? 4 : 3, y: n === 2 ? 18 : 17, cells: [0, 1, 2, 3].map(() => ({ type })) };
    this.fall = 0; this.lockT = 0; this.resets = 0;
    if (!this.fits(this.cur)) { this.over = true; this.on('over'); }
  }
  fits({ type, r, x, y }) {
    return ROT[type][r].every(([a, b]) => {
      const X = x + a, Y = y + b;
      return X >= 0 && X < COLS && Y >= 0 && (Y >= ROWS || !this.board[Y][X]);
    });
  }
  cellsOf(p = this.cur) { return ROT[p.type][p.r].map(([a, b]) => [p.x + a, p.y + b]); }
  ghostY() { const p = { ...this.cur }; while (this.fits({ ...p, y: p.y - 1 })) p.y--; return p.y; }
  touch() { if (this.lockT > 0 && this.resets < 15) { this.lockT = 0; this.resets++; } }
  move(d) {
    if (this.over || !this.fits({ ...this.cur, x: this.cur.x + d })) return false;
    this.cur.x += d; this.touch(); this.on('move'); return true;
  }
  rotate(d = 1) {
    if (this.over) return false;
    const p = this.cur;
    if (p.type === 1) { this.on('rotate'); return true; }
    const r = (p.r + d + 4) % 4, table = (p.type === 0 ? KICK_I : KICK)[d > 0 ? p.r : r], s = d > 0 ? 1 : -1;
    for (const [a, b] of [[0, 0], ...table]) {
      const q = { ...p, r, x: p.x + a * s, y: p.y + b * s };
      if (this.fits(q)) { p.r = r; p.x = q.x; p.y = q.y; this.touch(); this.on('rotate'); return true; }
    }
    return false;
  }
  down(soft) {
    if (this.over || !this.fits({ ...this.cur, y: this.cur.y - 1 })) return false;
    this.cur.y--; this.fall = 0; this.lockT = 0; if (soft) this.score++;
    return true;
  }
  drop() {
    if (this.over) return;
    const y = this.ghostY(), d = this.cur.y - y;
    this.cur.y = y; this.score += d * 2; this.lock(d);
  }
  swap() {
    if (this.over || this.held) return;
    const h = this.hold; this.hold = this.cur.type;
    this.spawn(h === null ? undefined : h); this.held = true; this.on('hold');
  }
  lock(dist = 0) {
    const at = this.cellsOf();
    at.forEach(([x, y], i) => { if (y < ROWS) this.board[y][x] = this.cur.cells[i]; });
    this.on('lock', { at, dist, type: this.cur.type });
    if (at.every(([, y]) => y >= VISIBLE)) { this.over = true; this.on('over'); return; }
    const rows = []; this.board.forEach((r, y) => r.every(Boolean) && rows.push(y));
    if (rows.length) {
      const cells = rows.flatMap(y => this.board[y]);
      this.board = this.board.filter((_, y) => !rows.includes(y));
      while (this.board.length < ROWS) this.board.push(Array(COLS).fill(null));
      this.combo++;
      const pts = ([0, 100, 300, 500, 800][rows.length] + 50 * this.combo) * this.level;
      this.score += pts; this.lines += rows.length;
      const lv = 1 + (this.lines / 10 | 0), up = lv > this.level; this.level = lv;
      this.on('clear', { rows, cells, pts, combo: this.combo, up });
      const atk = ATTACK[rows.length], cancel = Math.min(atk, this.pending); this.pending -= cancel;
      if (atk > cancel) { this.sent += atk - cancel; this.on('attack', atk - cancel); }
    } else {
      this.combo = -1;
      if (this.pending) { const n = Math.min(this.pending, 8); this.pending -= n; if (!this.junk(n)) { this.over = true; this.on('over'); return; } }
    }
    this.held = false; this.spawn();
  }
  // Sube n filas de basura con un hueco; falso si la pila se sale por arriba
  junk(n) {
    const hole = Math.random() * COLS | 0, out = this.board.slice(ROWS - n).some(r => r.some(Boolean));
    this.board = [...Array.from({ length: n }, () => Array.from({ length: COLS }, (_, x) => x === hole ? null : { type: JUNK })), ...this.board.slice(0, ROWS - n)];
    this.on('junk', n); return !out;
  }
  tick(dt) {
    if (this.over) return;
    const l = Math.min(Math.max(this.level, this.rush), 18) - 1, step = Math.pow(0.8 - l * 0.007, l);
    if (this.fits({ ...this.cur, y: this.cur.y - 1 })) {
      this.fall += dt;
      while (this.fall >= step) { const f = this.fall - step; if (!this.down()) break; this.fall = f; }
    } else if ((this.lockT += dt) > 0.5) this.lock();
  }
  // Estado en JSON para conservar la partida si la página se recarga
  save() {
    const { queue, bag, hold, held, score, lines, level, combo, cur } = this;
    return { b: this.board.map(r => r.map(c => c ? c.type : -1)), queue: [...queue], bag: [...bag], hold, held, score, lines, level, combo, type: cur.type };
  }
  load(s) {
    for (const k of ['queue', 'bag', 'hold', 'score', 'lines', 'level', 'combo']) this[k] = s[k];
    this.over = false; this.board = s.b.map(r => r.map(t => t < 0 ? null : { type: t })); this.spawn(s.type); this.held = s.held;
  }
}

// Jugador automático para la portada: deja crecer la pila y limpia cuando se acerca a media altura.
class Bot {
  constructor(game) { this.g = game; this.t = 0; this.plan = null; }
  best() {
    const g = this.g; let top = null;
    for (let r = 0; r < 4; r++) for (let x = -2; x < COLS; x++) {
      const p = { type: g.cur.type, r, x, y: g.cur.y };
      if (!g.fits(p)) continue;
      while (g.fits({ ...p, y: p.y - 1 })) p.y--;
      const set = new Set(g.cellsOf(p).map(([a, b]) => a + b * COLS)), full = (a, b) => g.board[b][a] || set.has(a + b * COLS);
      let lines = 0, holes = 0, sum = 0, bump = 0, prev = -1, max = 0;
      for (let b = 0; b < ROWS; b++) { let k = 0; for (let a = 0; a < COLS; a++) if (full(a, b)) k++; if (k === COLS) lines++; }
      for (let a = 0; a < COLS; a++) {
        let h = 0;
        for (let b = ROWS - 1; b >= 0; b--) if (full(a, b)) h = h || b + 1; else if (h) holes++;
        sum += h; max = Math.max(max, h); if (prev >= 0) bump += Math.abs(h - prev); prev = h;
      }
      const v = lines * (max > 9 ? 3 : -1.5) - holes * 1.6 - sum * .3 - bump * .25 + Math.random() * .05;
      if (!top || v > top.v) top = { v, r, x };
    }
    return top || { r: 0, x: g.cur.x };
  }
  instant(n) { while (n-- > 0 && !this.g.over) { const b = this.best(); this.g.cur.r = b.r; this.g.cur.x = b.x; this.g.drop(); } }
  tick(dt) {
    const g = this.g;
    if (g.over) { g.reset(); this.instant(20); this.plan = null; }
    if (this.plan?.cur !== g.cur) this.plan = { ...this.best(), cur: g.cur, w: 0 };
    if ((this.t += dt) < .11) return;
    this.t = 0;
    const p = this.plan;
    if (g.cur.r !== p.r) { if (g.rotate(1)) return; }
    else if (g.cur.x !== p.x) { if (g.move(Math.sign(p.x - g.cur.x))) return; }
    if (++p.w > 7) g.drop(); else g.down();
  }
}
