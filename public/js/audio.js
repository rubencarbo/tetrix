// Música y efectos sintetizados en directo con Web Audio. Las partituras están en songs.js.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus4: [0, 5, 7] };
const pitch = s => { const [, n, a, o] = /^([A-G])([#b]?)(\d)$/.exec(s); return PC[n] + (a === '#') - (a === 'b') + 12 * (+o + 1); };
const hz = m => 440 * 2 ** ((m - 69) / 12);
// Acorde → fundamental y notas colocadas en el registro medio, cerca unas de otras
function chord(name) {
  const [, n, a, q] = /^([A-G])([#b]?)(.*)$/.exec(name), root = (PC[n] + (a === '#') - (a === 'b') + 12) % 12;
  const notes = QUALITY[q].map(i => { let m = 48 + root + i; while (m < 55) m += 12; while (m > 67) m -= 12; return m; }).sort((x, y) => x - y);
  return { root: root + (root < 4 ? 36 : 24) + 12, tones: [...new Set(notes)] };
}
const tone = (c, i) => { const n = c.tones.length; return c.tones[((i % n) + n) % n] + 12 * Math.floor(i / n); };

// Instrumentos. Cada uno recibe instante, nota MIDI, duración, intensidad y salida.
class Synth {
  constructor(ctx) {
    this.c = ctx; this.strings = new Map();
    const n = this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const wave = h => ctx.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h]));
    const pulse = w => { const re = new Float32Array(24), im = new Float32Array(24); for (let k = 1; k < 24; k++) { re[k] = Math.sin(2 * Math.PI * k * w) / k; im[k] = (1 - Math.cos(2 * Math.PI * k * w)) / k; } return ctx.createPeriodicWave(re, im); };
    this.waves = { organ: wave([1, .55, .35, .3, 0, .12, 0, .16]), pulse: pulse(.25), pulse2: pulse(.125), warm: wave([1, .28, .16, .07, .04]) };
  }
  osc(type, f, t, end, out, det = 0) {
    const o = this.c.createOscillator(); if (this.waves[type]) o.setPeriodicWave(this.waves[type]); else o.type = type;
    o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(out); o.start(t); o.stop(end); return o;
  }
  gain(v, out) { const g = this.c.createGain(); g.gain.value = v; g.connect(out); return g; }
  // Envolvente percusiva (a=ataque, d=caída) o sostenida (hold)
  hit(t, a, v, d, out) { const g = this.gain(0, out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + .02); return g; }
  hold(t, a, v, dur, r, out) { const g = this.gain(0, out), e = Math.max(t + a, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, e); g.gain.setTargetAtTime(0, e, r / 4); return [g, e + r * 1.5]; }
  filter(type, f, q, out) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(out); return b; }
  hiss(type, f, q, t, a, v, d, out, to = f) { // ruido filtrado
    const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = this.filter(type, f, q, this.hit(t, a, v, d, out));
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + d); s.connect(b); s.start(t, Math.random() * 1.5); s.stop(t + a + d + .05);
  }
  fm(t, f, ratio, depth, v, d, out, dm = d * .4) { // timbre metálico o de campana
    const end = t + d + .05, c = this.osc('sine', f, t, end, this.hit(t, .003, v, d, out)), m = this.gain(0, c.frequency);
    m.gain.setValueAtTime(f * depth, t); m.gain.exponentialRampToValueAtTime(f * .001, t + dm); this.osc('sine', f * ratio, t, end, m);
  }
  string(t, m, v, out, bright, sus) { // cuerda pulsada (Karplus-Strong), calculada una vez por nota
    const key = `${m}|${bright}|${sus}`, sr = this.c.sampleRate; let b = this.strings.get(key);
    if (!b) {
      const N = Math.max(2, Math.floor(sr / hz(m) - .5)), len = Math.floor(sr * sus), r = new Float32Array(N); let lp = 0;
      for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; r[i] = lp; }
      const mean = r.reduce((a, x) => a + x, 0) / N, k = Math.pow(.001, 1 / (hz(m) * sus)); let peak = 0; for (let i = 0; i < N; i++) { r[i] -= mean; peak = Math.max(peak, Math.abs(r[i])); }
      b = this.c.createBuffer(1, len, sr); const d = b.getChannelData(0); // retardo de N + 1/2 muestras; playbackRate ajusta la afinación fina
      for (let i = 0; i < len; i++) d[i] = i < N ? r[i] / peak : k * .5 * (d[i - N] + (i > N ? d[i - N - 1] : 0));
      for (let i = 0; i < 800; i++) d[len - 1 - i] *= i / 800;
      b.rate = hz(m) * (N + .5) / sr; this.strings.set(key, b);
    }
    const s = this.c.createBufferSource(); s.buffer = b; s.playbackRate.value = b.rate; s.connect(this.gain(v, out)); s.start(t);
  }
  play(name, t, m, dur, v, out) { const f = hz(m), end = t + dur; this[`_${name}`](t, m, f, dur, v, out, end); }
  // --- Sostenidos ---
  _saw(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .5, v, dur, 1.1, out), l = this.filter('lowpass', 500, .6, g); l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(1250, t + dur * .6); l.frequency.linearRampToValueAtTime(600, t + dur); for (const d of [-7, 7]) this.osc('sawtooth', f, t, e, l, d); }
  _air(t, m, f, dur, v, out) { const [g, e] = this.hold(t, 1, v, dur, 2, out); for (const d of [-5, 5]) this.osc('triangle', f, t, e, g, d); this.osc('sine', f * 2, t, e, this.gain(.22, g), 3); }
  _choir(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .45, v, dur, 1.2, out), mix = this.gain(.6, g); const a = this.filter('bandpass', 650, 5, this.gain(1.6, g)), b = this.filter('bandpass', 1080, 7, this.gain(.9, g)), l = this.filter('lowpass', 420, .3, mix); for (const d of [-9, 8]) { const o = this.osc('sawtooth', f, t, e, a, d); o.connect(b); o.connect(l); } }
  _organ(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .05, v, dur * .96, .25, out); this.osc('organ', f, t, e, g, 0); this.osc('organ', f, t, e, this.gain(.4, g), 6); }
  _drone(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .8, v, dur, 2, out); this.osc('sine', f, t, e, g); this.osc('triangle', f * 2, t, e, this.gain(.35, g), 4); }
  _lead(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .04, v, dur * .95, .35, out), l = this.filter('lowpass', 1500, 1, g); l.frequency.setValueAtTime(2600, t); l.frequency.setTargetAtTime(1300, t, .25); for (const d of [-6, 6]) this.vib(this.osc('sawtooth', f, t, e, this.gain(.5, l), d), t, e, 5, 7, .25); }
  _whistle(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .03, v, dur * .85, .12, out), o = this.osc('sine', f, t, e, g); o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); this.vib(o, t, e, 5.5, 16, .12); this.osc('sine', f * 2, t, e, this.gain(.06, g)); this.hiss('bandpass', f * 2, 3, t, .02, v * .25, .1, out); }
  _flute(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .12, v, dur * .94, .4, out), o = this.osc('warm', f, t, e, g); o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .14); this.vib(o, t, e, 4.6, 18, .35); this.hiss('bandpass', f, 2, t, .06, v * .8, Math.min(1.6, dur), out); }
  vib(o, t, end, rate, cents, wait) { const g = this.gain(0, o.detune); g.gain.setValueAtTime(0, t + wait); g.gain.linearRampToValueAtTime(cents, t + wait + .4); this.osc('sine', rate, t, end, g); }
  // --- Pulsados ---
  _pluck(t, m, f, dur, v, out) { const g = this.hit(t, .004, v, .42, out), l = this.filter('lowpass', 900, 3, g); l.frequency.setValueAtTime(2800, t); l.frequency.exponentialRampToValueAtTime(500, t + .25); this.osc('sawtooth', f * 2, t, t + .5, l); }
  _keys(t, m, f, dur, v, out) { const d = Math.max(1.2, dur * 1.1); this.fm(t, f, 1, .9, v, d, out, d * .5); this.fm(t, f, 14, .16, v * .22, .3, out, .1); }
  _felt(t, m, f, dur, v, out) { const d = Math.max(1.4, Math.min(4, dur * 1.6)), l = this.filter('lowpass', Math.min(2600, f * 4.5), .3, out); this.osc('warm', f, t, t + d + .1, this.hit(t, .008, v, d, l), -2); this.osc('warm', f, t, t + d + .1, this.hit(t, .008, v * .5, d * .7, l), 3); this.osc('sine', f * 3.01, t, t + .4, this.hit(t, .003, v * .1, .35, l)); this.hiss('lowpass', 500, 1, t, .002, v * .25, .04, out); }
  _marimba(t, m, f, dur, v, out) { this.osc('sine', f, t, t + .7, this.hit(t, .002, v, .6, out)); this.osc('sine', f * 3.93, t, t + .2, this.hit(t, .001, v * .28, .13, out)); this.osc('sine', f / 2, t, t + .4, this.hit(t, .003, v * .25, .35, out)); }
  _musicbox(t, m, f, dur, v, out) { this.osc('sine', f * 2, t, t + 1.3, this.hit(t, .002, v, 1.2, out)); this.osc('sine', f * 8.1, t, t + .3, this.hit(t, .001, v * .2, .2, out)); }
  _kalimba(t, m, f, dur, v, out) { this.osc('sine', f, t, t + 1.3, this.hit(t, .003, v, 1.2, out)); this.osc('sine', f * 5.4, t, t + .2, this.hit(t, .001, v * .16, .14, out)); this.osc('triangle', f * 2, t, t + .5, this.hit(t, .002, v * .13, .4, out)); this.hiss('bandpass', 1800, 2, t, .001, v * .3, .02, out); }
  _bell(t, m, f, dur, v, out) { this.fm(t, f, 3.5, 1.1, v, 3.2, out, 1.2); this.osc('sine', f * 2, t, t + 1.6, this.hit(t, .003, v * .25, 1.5, out)); }
  _glass(t, m, f, dur, v, out) { this.osc('sine', f * 2, t, t + 1.6, this.hit(t, .02, v, 1.5, out)); this.osc('sine', f * 5.03, t, t + .7, this.hit(t, .01, v * .18, .6, out)); }
  _steel(t, m, f, dur, v, out) { this.fm(t, f, 2.76, .7, v, 1.1, out, .35); this.osc('sine', f * 2, t, t + .8, this.hit(t, .004, v * .35, .7, out)); }
  _pizz(t, m, f, dur, v, out) { this.string(t, m, v, out, .35, .45); }
  _uke(t, m, f, dur, v, out) { this.string(t, m + 12, v, out, .45, .8); }
  _harpsi(t, m, f, dur, v, out) { this.string(t, m + 12, v, out, .95, 1.5); this.string(t + .004, m, v * .55, out, .95, 1.5); }
  _koto(t, m, f, dur, v, out) { this.string(t, m, v, out, .7, 2.2); this.hiss('bandpass', 2500, 1.5, t, .001, v * .18, .02, out); }
  // Bajos con armónicos, para que se oigan en el altavoz de un móvil
  _upright(t, m, f, dur, v, out) { const d = Math.max(.5, dur); this.osc('warm', f, t, t + d + .1, this.hit(t, .006, v, d, out)); this.osc('triangle', f * 2, t, t + .35, this.hit(t, .004, v * .35, .3, out)); }
  _synbass(t, m, f, dur, v, out) { const g = this.hit(t, .006, v, Math.max(.3, dur * 1.3), out), l = this.filter('lowpass', 500, 2, g); l.frequency.setValueAtTime(900, t); l.frequency.exponentialRampToValueAtTime(260, t + .22); this.osc('sawtooth', f, t, t + 1.2, l); this.osc('square', f, t, t + 1.2, this.gain(.35, l), 5); }
  _pulse(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .004, v, Math.max(.09, dur * .8), .1, out); this.vib(this.osc('pulse', f, t, e, g), t, e, 6, 14, .15); }
  _pulse2(t, m, f, dur, v, out) { this.osc('pulse2', f * 2, t, t + .15, this.hit(t, .003, v, .11, out)); }
  _tri(t, m, f, dur, v, out) { const [g, e] = this.hold(t, .004, v, dur * .8, .05, out); this.osc('triangle', f, t, e, g); }
  // --- Percusión ---
  drum(k, t, v, out) {
    const boom = (a, b, d, l, w = 'sine') => { const o = this.osc(w, a, t, t + l + .05, this.hit(t, .002, v * d, l, out)); o.frequency.exponentialRampToValueAtTime(b, t + l * .45); };
    switch (k) {
      case 'kick': boom(130, 48, .9, .28); this.hiss('lowpass', 1200, 1, t, .001, v * .12, .02, out); break;
      case 'heart': boom(75, 42, 1, .5); break;
      case 'taiko': boom(120, 62, 1, .75); boom(210, 120, .25, .2); this.hiss('lowpass', 500, 1, t, .002, v * .4, .09, out); break;
      case 'tom': boom(190, 125, .6, .3); break;
      case 'snare': boom(210, 160, .3, .12, 'triangle'); this.hiss('bandpass', 1900, .6, t, .001, v * .55, .2, out); break;
      case 'clap': for (const d of [0, .012, .026]) this.hiss('bandpass', 1500, 1.4, t + d, .001, v * .5, d ? .13 : .02, out); break;
      case 'snap': this.hiss('bandpass', 2300, 4, t, .001, v * .8, .07, out); break;
      case 'brush': this.hiss('bandpass', 2600, .5, t, .012, v * .35, .2, out); break;
      case 'hat': this.hiss('highpass', 8000, .7, t, .001, v * .16, .045, out); break;
      case 'shaker': this.hiss('bandpass', 6200, 1.2, t, .014, v * .2, .06, out); break;
      case 'block': this.osc('sine', 980, t, t + .1, this.hit(t, .001, v * .45, .07, out)); this.osc('sine', 1530, t, t + .06, this.hit(t, .001, v * .18, .04, out)); break;
      case 'bell': this.fm(t, 293.7, 2.76, 1.2, v * .35, 4, out, 1.5); break;
      case 'chipk': boom(240, 55, .6, .13, 'square'); break;
      case 'chips': this.hiss('highpass', 1800, .5, t, .001, v * .45, .1, out); break;
      case 'chiph': this.hiss('highpass', 7000, .5, t, .001, v * .2, .025, out); break;
    }
  }
  room(sec) { // respuesta de sala sintética
    const sr = this.c.sampleRate, n = Math.floor(sr * sec), b = this.c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.75 - .6 * k); d[i] = lp * (1 - k) ** 2.6 * Math.min(1, i / (sr * .012)); } }
    const c = this.c.createConvolver(); c.buffer = b; return c;
  }
}

// Una canción sonando: avanza semicorchea a semicorchea y se adapta a la partida.
class Track {
  constructor(synth, song, out) {
    const c = synth.c; Object.assign(this, { s: synth, song, step: 0, at: 0, heat: 0, level: 1, busy: true });
    this.out = synth.gain(song.gain, out); this.rev = synth.room(song.room); this.rev.connect(this.out);
    this.dly = c.createDelay(2); this.dly.delayTime.value = 60 / song.bpm * song.echo[0]; const fb = synth.gain(song.echo[1], this.dly), lp = synth.filter('lowpass', 2600, .3, fb); this.dly.connect(lp); this.dly.connect(this.out); this.dly.connect(synth.gain(.3, this.rev));
    this.beats = song.beats || 4; this.n = this.beats * 4; this.strip = {};
    for (const k in song.parts) { const [, v, r, e, p] = song.parts[k], g = synth.gain(1, this.out), pan = c.createStereoPanner(); g.disconnect(); pan.pan.value = p; g.connect(pan); pan.connect(this.out); pan.connect(synth.gain(r, this.rev)); if (e) pan.connect(synth.gain(e, this.dly)); this.strip[k] = { g, voice: song.parts[k][0], v }; }
    this.chords = song.chords.split(' ').map(x => x.split('|').map(chord)); this.bars = this.chords.length;
    this.mel = song.mel.map(b => this.parse(b)); this.bass = this.parse(song.bass); this.arp = this.parse(song.arp);
    this.bed();
  }
  parse(txt) { // texto → [{i: paso, len: pasos, x: símbolo}]
    const k = txt.trim().split(/\s+/), u = this.n / k.length, out = []; let last = null;
    k.forEach((x, i) => { if (x === '-') { if (last) last.len += u; } else if (x === '.') last = null; else out.push(last = { i: i * u, len: u, x }); }); return out;
  }
  bed() { // fondo continuo: viento, crepitar de vinilo o rumor de lava
    const { s, song } = this, add = (type, f, q, v, lfo) => { const b = s.c.createBufferSource(); b.buffer = s.noise; b.loop = true; const g = s.gain(v, this.out); b.connect(s.filter(type, f, q, g)); b.start(); const o = s.c.createOscillator(); o.frequency.value = lfo; o.connect(s.gain(v * .6, g.gain)); o.start(); (this.loops ||= []).push(b, o); };
    if (song.wind) add('bandpass', 480, .7, song.wind * 4, .09); if (song.crackle) add('highpass', 5000, .5, song.crackle * .3, .3); if (song.rumble) add('lowpass', 130, 1, song.rumble * 6, .13);
  }
  get now() { const b = this.step / this.n; return this.chordAt(Math.floor(b), this.step % this.n); }
  chordAt(bar, st) { const c = this.chords[bar % this.bars]; return c[Math.min(c.length - 1, Math.floor(st / this.n * c.length))]; }
  tick() { // programa el siguiente paso en this.at y devuelve su duración
    const { s, song, n } = this, st = this.step % n, bar = Math.floor(this.step / n), pass = Math.floor(bar / this.bars) % 3, u = 60 / (song.bpm * (1 + Math.min(.12, (this.level - 1) * .012) + this.heat * .05)) / 4;
    const sw = i => (i % 4 === 2 ? song.swing || 0 : i % 4 === 3 ? (song.swing || 0) * .5 : 0) * 2 * u * .66, t = this.at + sw(st) + Math.random() * .006, c = this.chordAt(bar, st), P = this.strip;
    const say = (k, m, len, v) => P[k] && s.play(P[k].voice, t, m, len * u, P[k].v * v * (.92 + Math.random() * .16), P[k].g), accent = st % 8 === 0 ? 1 : st % 4 === 0 ? .9 : .78;
    const cs = this.chords[bar % this.bars], part = n / cs.length; if (st % part === 0) c.tones.forEach(m => say('pad', m, part, 1));
    const solo = pass === 2 && bar % this.bars < 8; // en la tercera vuelta descansa la melodía
    if (!solo) for (const e of this.mel[bar % this.bars]) if (e.i === st) { say('mel', pitch(e.x), e.len, accent); if (pass === 1) say('mel2', pitch(e.x), e.len, accent); }
    for (const e of this.arp) if (e.i === st) e.x.split('+').forEach(x => say('arp', tone(c, +x), e.len, (solo ? 1.5 : 1) * accent));
    for (const e of this.bass) if (e.i === st) say('bass', c.root + { R: 0, 5: 7, 8: 12 }[e.x], e.len * (n / this.bass.length > 4 ? 1 : .9), accent);
    if (this.busy) for (const k in song.drums) { const x = song.drums[k][st]; if (x !== '.') s.drum(k, t, P.drums.v * (x === 'x' ? 1 : .55) * (.9 + Math.random() * .2), P.drums.g); }
    if (this.busy && this.heat > .5 && st % 2 === 0) s.drum(song.drums.chiph ? 'chiph' : 'shaker', t, P.drums.v * this.heat * .7, P.drums.g); // más pulso cuando la pila está alta
    this.step++; this.at += u; return u;
  }
  stop(t) { this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, .25); setTimeout(() => { this.loops?.forEach(b => b.stop()); this.out.disconnect(); }, 1800); }
}

// Efectos por mundo. a: acceso a sonidos; p: {x: columna 0-9, type: pieza, k: nota del acorde según la columna}
const FX = {
  neon: { lead: 'pluck',
    move: (a, p) => a.t('sawtooth', a.n(p.k + 3), .92, .05, .07), rotate: a => { a.t('sawtooth', a.n(3), 2, .11, .1, 0, 3000); a.t('square', a.n(6), 1, .05, .04, .06, 3000); },
    lock: a => { a.t('sawtooth', 180, .3, .16, .2, 0, 900); a.h('highpass', 5000, 1, .05, .05); }, drop: a => { a.t('sawtooth', 1400, .07, .2, .13, 0, 3500); a.t('sine', 150, .3, .25, .4, .06); },
    clear: a => { a.h('bandpass', 400, 2, .5, .25, 0, 7000); a.t('sawtooth', 200, 6, .4, .07, 0, 4000); } },
  gominola: { lead: 'marimba',
    move: (a, p) => a.t('sine', a.n(p.k + 3), 1.35, .06, .15), rotate: a => { a.t('sine', 330, 2.3, .09, .2); a.t('sine', 760, .55, .1, .14, .08); },
    lock: a => { a.t('sine', 260, .45, .13, .32); a.h('lowpass', 900, 1, .06, .16, .02, 300); }, drop: a => { a.t('sine', 950, .2, .13, .2); [0, 1, 2].forEach(i => a.t('sine', 210 + i * 45, 1.8, .1 - i * .02, .24 - i * .07, .12 + i * .1)); },
    clear: (a, d) => { for (let i = 0; i < d.rows.length * 5 + 3; i++) a.t('sine', 420 + Math.random() * 900, 2.2, .045, .17, i * .032); } },
  vitral: { lead: 'glass',
    move: (a, p) => a.v('glass', a.m(p.k + 3), .09), rotate: a => { a.v('glass', a.m(4), .12); a.v('glass', a.m(6), .1, .06); a.h('highpass', 6500, 2, .03, .05); },
    lock: a => { a.v('bell', a.m(0), .1); a.h('bandpass', 3400, 6, .06, .22); a.t('sine', 170, .6, .1, .22); }, drop: a => { a.h('bandpass', 2500, 5, .08, .3); a.v('bell', a.m(-3), .18); a.v('glass', a.m(5), .12, .03); },
    clear: (a, d) => { a.h('highpass', 3000, .7, .35, .22); for (let i = 0; i < d.rows.length * 6 + 6; i++) a.t('sine', 2200 + Math.random() * 4200, .97, .09 + Math.random() * .12, .06, .02 + Math.random() * .45); } },
  papel: { lead: 'kalimba',
    move: (a, p) => { a.h('bandpass', 2600, 1, .05, .16, 0, 4200); a.v('kalimba', a.m(p.k + 3), .035); }, rotate: a => { a.h('bandpass', 1500, 1.2, .09, .26, 0, 5000); a.h('highpass', 4500, 1, .03, .13, .09); },
    lock: a => { a.h('lowpass', 900, 1, .07, .5); a.h('bandpass', 3200, 1, .03, .13); }, drop: a => { a.h('bandpass', 5000, .8, .13, .22, 0, 1200); a.h('lowpass', 700, 1, .1, .7, .1); },
    clear: a => { for (let i = 0; i < 14; i++) a.h('bandpass', 1800 + Math.random() * 3000, 1.2, .05 + Math.random() * .04, .2 * (1 - i / 18), i * .042, 5200); } },
  ladrillos: { lead: 'uke',
    move: a => a.click(2500, .16), rotate: a => { a.click(1900, .24); a.click(2900, .2, .055); },
    lock: a => { a.click(1200, .5); a.click(2400, .32, .028); }, drop: a => { a.h('bandpass', 900, 1, .08, .1, 0, 3000); a.click(800, .7, .07); a.click(1700, .45, .1); a.t('sine', 150, .6, .09, .3, .07); },
    clear: (a, d) => { for (let i = 0; i < d.rows.length * 7 + 7; i++) a.click(1000 + Math.random() * 2400, .32 * (.4 + Math.random() * .6), i * .03 + Math.random() * .03); } },
  biomas: { lead: 'felt',
    move: (a, p) => a.dig(p.type, .4), rotate: (a, p) => { a.dig(p.type, .5); a.t('sine', a.n(5), 1.5, .05, .1, .03); },
    lock: (a, p) => { a.dig(p.type, 1); a.t('sine', 120, .6, .08, .28); }, drop: (a, p) => { a.t('sine', 105, .45, .2, .5, .02); a.dig(p.type, 1.3); a.dig(p.type, .6, .07); },
    clear: (a, d) => { for (let i = 0; i < d.rows.length * 4 + 5; i++) a.dig(Math.random() * 7 | 0, .7, i * .045); } },
  orbita: { lead: 'bell',
    move: (a, p) => a.v('glass', a.m(p.k + 2), .1), rotate: a => { a.t('sine', a.n(3), 1.5, .16, .11); a.t('sine', a.n(5), 1.02, .3, .07, .1); },
    lock: a => { a.t('sine', 220, .32, .32, .3); a.v('glass', a.m(3), .07, .03); }, drop: a => { a.t('sine', 1200, .06, .4, .17); a.t('sine', 78, .5, .5, .45, .1); },
    clear: a => { a.h('bandpass', 5000, 3, .7, .3, 0, 160); a.t('sine', 900, .05, .75, .2); a.t('triangle', 60, 7, .5, .09, .62, 2500); } },
  tinta: { lead: 'koto',
    move: a => a.h('bandpass', 1300, 1.2, .07, .2, 0, 2300), rotate: a => { a.h('bandpass', 900, 1.3, .15, .33, 0, 3000); a.v('koto', a.m(5), .1, .05); },
    lock: a => { a.t('sine', 880, .94, .06, .2); a.t('sine', 1320, .95, .04, .08); a.h('lowpass', 700, 1, .05, .2); }, drop: a => { a.h('bandpass', 3500, 1, .16, .3, 0, 500); a.d('taiko', .75, .11); },
    clear: a => { [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => a.v('koto', a.m(i), .15, i * .045)); a.h('bandpass', 600, .8, .5, .3, .05, 3500); a.drip(.45); a.drip(.62); } },
  magma: { lead: 'steel',
    move: a => { a.h('lowpass', 480, 2, .06, .5); a.click(620, .1); }, rotate: a => { a.h('bandpass', 420, 2, .12, .5, 0, 950); a.click(900, .16, .07); },
    lock: a => { a.t('sine', 125, .45, .17, .5); a.h('lowpass', 850, 1, .1, .5); a.h('highpass', 4500, .7, .28, .07, .05); }, drop: a => { a.d('taiko', 1.1); a.h('lowpass', 1300, 1, .22, .6, 0, 200); a.h('highpass', 3500, .7, .5, .12, .06); },
    clear: a => { a.h('lowpass', 250, 1, .8, 1, 0, 2600); a.h('highpass', 3000, .6, .9, .14, .15); for (let i = 0; i < 7; i++) a.t('sine', 110 + Math.random() * 130, 2.4, .09, .27, .1 + i * .085); } },
  pixel: { lead: 'pulse',
    move: (a, p) => a.t('pulse', a.n(p.k + 3), 1, .03, .07), rotate: a => { a.t('pulse', a.n(3), 1, .035, .08); a.t('pulse', a.n(5), 1, .045, .08, .035); },
    lock: a => { a.t('square', 150, .5, .08, .14); a.h('highpass', 2200, .5, .04, .13); }, drop: a => { a.t('square', 750, .1, .13, .11); a.h('highpass', 1200, .5, .12, .22, .09); },
    clear: a => { for (let i = 0; i < 8; i++) a.t('pulse', i % 2 ? 1568 : 1046.5, 1, .03, .07, i * .035); a.h('highpass', 1500, .5, .3, .13); } },
};

const LEVELS = {
  neon: [4.95, 3.63, 2.79, 4.27, 3.59],
  gominola: [1.45, 1.1, 1.68, 2.21, 0.98],
  vitral: [0.83, 0.8, 0.98, 1.3, 1.67],
  papel: [2.16, 4.73, 3.63, 3.16, 0.89],
  ladrillos: [3.76, 3.67, 1.97, 1.68, 4.0],
  biomas: [4.42, 2.85, 3.85, 2.8, 0.61],
  orbita: [0.71, 1.76, 1.91, 1.8, 1.12],
  tinta: [4.79, 3.35, 2.16, 2.34, 2.48],
  magma: [2.75, 3.35, 3.27, 1.86, 1.08],
  pixel: [6, 4.84, 3.59, 2.45, 2.15],
};

const Sound = {
  on: true, music: true, ctx: null, id: 'neon', mode: 'menu', track: null, last: 0,
  wake() { // los navegadores solo dejan sonar tras un gesto del jugador
    try {
      if (!this.ctx) {
        if (!this.on && !this.music) return;
        try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
        this.build(new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }));
        setInterval(() => this.pump(), 40);
      }
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume()?.catch?.(() => {});
      if (this.music && !this.track) this.begin();
    } catch { this.on = this.music = false; }
  },
  build(ctx) {
    this.ctx = ctx; const s = this.s = new Synth(ctx), c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 6; c.attack.value = .004; c.release.value = .18; c.connect(ctx.destination);
    this.master = s.gain(.9, c); this.tone = s.filter('lowpass', 18000, .2, s.gain(.62, this.master)); this.fx = s.gain(.8, this.master); this.fxRoom = s.room(1.3); this.fxRoom.connect(s.gain(.35, this.fx));
  },
  begin() { this.track = new Track(this.s, SONGS[this.id], this.tone); this.track.at = this.ctx.currentTime + .12; this.mood(this.mode); },
  theme(id) { this.id = id; if (!this.ctx) return; this.track?.stop(this.ctx.currentTime); this.track = null; if (this.music) this.begin(); },
  setMusic(v) { this.music = v; if (v) this.wake(); else { this.track?.stop(this.ctx.currentTime); this.track = null; } },
  mood(mode, level = 1, heat = 0) { // en pausa la música se oye como desde otra habitación
    this.mode = mode; if (!this.ctx) return; const low = mode === 'pause' || mode === 'over', t = this.ctx.currentTime;
    if (low !== this.low) { this.low = low; this.tone.frequency.setTargetAtTime(low ? 520 : 18000, t, .18); }
    if (this.track) Object.assign(this.track, { busy: !low, level: mode === 'play' ? level : 1, heat: mode === 'play' ? heat : 0 });
  },
  pump() { const T = this.track, t = this.ctx?.currentTime; if (!T || this.ctx.state !== 'running') return; if (T.at < t) T.at = t + .05; while (T.at < t + .22) T.tick(); },
  hush(hidden) { if (this.ctx) (hidden ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); },

  // Volumen de cada efecto, calibrado midiendo el audio generado: [mover, girar, colocar, soltar, línea y avisos]
  level(e, d) { const v = LEVELS[this.id]; return e === 'move' ? v[0] : e === 'rotate' ? v[1] : e === 'lock' ? v[d.dist > 1 ? 3 : 2] : e === 'warn' ? 1.6 : v[4]; },
  play(e, d = {}, piece) {
    const c = this.ctx; if (!this.on || !c || c.state !== 'running') return;
    const now = c.currentTime + .004; if (e === 'move' && now - this.last < .035) return; if (e === 'move') this.last = now;
    this.emit(e, d, piece, now);
  },
  emit(e, d, piece, now) {
    const c = this.ctx, s = this.s, x = Math.min(9, Math.max(0, (piece?.x ?? 4) + 1)), pan = c.createStereoPanner(); pan.pan.value = (x - 4.5) / 9; const lv = this.level(e, d), out = s.gain(lv, this.fx); out.connect(this.fxRoom); pan.connect(out);
    const ch = this.track?.now || chord(SONGS[this.id].chords.split(' ')[0].split('|')[0]), F = FX[this.id];
    const a = {
      m: i => tone(ch, i) + 12, n: i => hz(tone(ch, i) + 12),
      t: (w, f, k, len, v, at = 0, lp) => { const t = now + at, g = s.hit(t, .003, v, len, lp ? s.filter('lowpass', lp, 1, pan) : pan), o = s.osc(w, f, t, t + len + .04, g); if (k !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(25, f * k), t + len); },
      h: (type, f, q, len, v, at = 0, to = f) => s.hiss(type, f, q, now + at, .003, v, len, pan, to),
      v: (name, m, v, at = 0, len = .3) => s.play(name, now + at, m, len, v, pan),
      d: (k, v, at = 0) => s.drum(k, now + at, v, pan),
      click: (f, v, at = 0) => { s.hiss('bandpass', f, 9, now + at, .001, v * 2.2, .035, pan); s.osc('sine', f * .5, now + at, now + at + .05, s.hit(now + at, .001, v * .5, .03, pan)); },
      drip: at => { const o = s.osc('sine', 620, now + at, now + at + .16, s.hit(now + at, .002, .16, .12, pan)); o.frequency.exponentialRampToValueAtTime(1500, now + at + .08); },
      dig: (type, v, at = 0) => { // materiales de Biomas: hielo, oro, amatista, hierba, lava, lapislázuli, madera, piedra
        if (type === 0) { a.h('highpass', 5200, 1, .05, .2 * v, at); a.t('sine', 2600, .96, .07, .09 * v, at); }
        else if (type === 1) { a.t('triangle', 1250, .98, .13, .12 * v, at); a.click(2100, .2 * v, at); }
        else if (type === 2) { a.v('glass', a.m(4 + (Math.random() * 3 | 0)), .11 * v, at); a.click(2600, .13 * v, at); }
        else if (type === 3) for (let i = 0; i < 3; i++) a.h('bandpass', 1100 + Math.random() * 1200, .9, .035, .33 * v, at + i * .024);
        else if (type === 4) { a.t('sine', 150, 2.3, .08, .3 * v, at); a.h('highpass', 3500, .7, .12, .08 * v, at); }
        else if (type === 6) { a.t('triangle', 340, .8, .06, .38 * v, at); a.h('bandpass', 750, 3, .04, .4 * v, at); }
        else { a.h('bandpass', 620, 1.4, .06, .65 * v, at); a.h('bandpass', 1900, 2, .025, .25 * v, at + .012); }
      },
    };
    const run = (list, gap, v, len = .3, base = 0) => list.forEach((i, j) => a.v(F.lead, a.m(i) + base, v, j * gap, len)), L = { pulse: .09, marimba: .3, uke: .22, koto: .24, kalimba: .26, felt: .28, pluck: .16, steel: .2, glass: .14, bell: .13 }[F.lead];
    const p = { x, k: Math.floor(x / 2), type: piece?.type ?? 0 };
    if (e === 'lock') (d.dist > 1 ? F.drop : F.lock)(a, p);
    else if (e === 'clear') { // el efecto propio del mundo y un arpegio en el acorde que suena, más largo cuantas más líneas
      const n = d.rows.length; F.clear(a, d); run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, 2 + n * 2).map(i => i + Math.min(3, d.combo)), .07, L * .8, .35);
      if (n === 4) { run([9, 7, 8, 6, 9], .09, L * .7, .5); [3, 4, 5].forEach(i => a.v(F.lead, a.m(i), L * .7, .72, .8)); }
      if (d.up) [2, 4, 5, 7].forEach((i, j) => a.v(F.lead, a.m(i), L * .8, .85 + j * .1, .5));
    } else if (e === 'hold') { run([4, 2], .07, L * .55, .15); a.h('bandpass', 900, 1, .1, .1, 0, 2400); }
    else if (e === 'pick') { F.rotate(a, p); run([0, 2, 4], .08, L * .55); }
    else if (e === 'warn') { [0, .13].forEach(at => a.t('triangle', 440, .75, .11, .24, at)); }
    else if (e === 'attack') { a.h('bandpass', 500, 1.5, .28, .3, 0, 5000); run([3, 5, 7], .05, L * .7); }
    else if (e === 'junk') { a.d('taiko', .7); a.h('lowpass', 420, 1, .35, .6); }
    else if (e === 'count') a.v(F.lead, a.m(1), L, 0, .25);
    else if (e === 'go') [2, 4, 6].forEach(i => a.v(F.lead, a.m(i), L * .8, 0, .7));
    else if (e === 'win') { run([0, 2, 3, 4, 5, 6], .1, L); [3, 4, 5, 6].forEach(i => a.v(F.lead, a.m(i), L * .7, .66, 1.2)); }
    else if (e === 'over') { run([6, 5, 4, 3, 2, 1, 0], .15, L * .8, .4); a.t('sine', 140, .4, .8, .3, .9); }
    else F[e]?.(a, p);
    setTimeout(() => out.disconnect(), 6000);
  },
};
