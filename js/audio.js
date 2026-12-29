// Efectos de sonido sintetizados: cada mundo cambia timbre y tono.
const Sound = {
  on: true, ctx: null, v: { wave: 'sine', base: 220 },
  wake() {
    if (!this.on) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume()?.catch?.(() => {});
    } catch { this.on = false; }
  },
  tone(f, len = .08, vol = .08, when = 0, to = f) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = this.v.wave;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol * (this.v.vol || 1), t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len);
  },
  play(e, d) {
    const b = this.v.base, s = [0, 2, 4, 7, 9, 12, 14, 16], n = i => b * 2 ** (s[i % 8] / 12);
    if (e === 'move') this.tone(b * 2, .03, .03);
    if (e === 'rotate') this.tone(b * 3, .05, .04, 0, b * 3.6);
    if (e === 'hold') { this.tone(b * 2, .06, .05); this.tone(b * 3, .08, .05, .05); }
    if (e === 'lock') this.tone(b * .7, .13, .12, 0, b * .3);
    if (e === 'clear') for (let i = 0; i < 2 + d.rows.length * 2; i++) this.tone(n(i + Math.min(d.combo, 2)) * 2, .22, .07, i * .055);
    if (e === 'over') for (let i = 0; i < 5; i++) this.tone(n(5 - i), .35, .08, i * .13);
  },
};
