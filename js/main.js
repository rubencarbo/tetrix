// Interfaz: portada con las 10 demos, controles táctiles, teclado y bucle principal.
{
  const $ = id => document.getElementById(id), root = document.documentElement;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tetrix.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tetrix.' + k, JSON.stringify(v)); } catch {} } };
  const nf = new Intl.NumberFormat('es-ES'), best = store.get('best', {});
  let view, th = THEMES[0], state = 'menu', bot, game, last = 0;
  Sound.on = store.get('sound', true);

  const hear = g => (e, d) => {
    if (!view.th) return; // el bot rellena el tablero antes de montar el mundo
    if (e === 'lock') view.onLock(d);
    if (e === 'clear') view.onClear(d);
    if (g !== game || state !== 'play') return;
    Sound.play(e, d);
    if (e === 'lock') buzz(8);
    if (e === 'clear') { buzz(30); toast(['', '', 'Doble', 'Triple', '¡Tetrix!'][d.rows.length], d); }
    if (e === 'over') finish();
  };
  const make = () => { const g = new Game(); g.on = (e, d) => hear(g)(e, d); return g; };
  const demo = make(); bot = new Bot(demo);
  const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

  function toast(word, d) {
    const t = $('toast'); t.textContent = ''; const b = document.createElement('b'); b.textContent = '+' + nf.format(d.pts); t.append(b);
    const s = [d.up ? 'Nivel ' + game.level : word, d.combo > 0 ? 'Combo ' + (d.combo + 1) : ''].filter(Boolean).join(' · ');
    if (s) { const i = document.createElement('span'); i.textContent = s; t.append(i); }
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  }

  // --- Mundo activo ---
  function pick(i, quiet) {
    th = THEMES[(i + THEMES.length) % THEMES.length]; const u = th.ui;
    for (const k of ['ink', 'bg', 'btn', 'go', 'r']) root.style.setProperty('--' + k, u[k]);
    root.style.setProperty('--pop', u.pop || u.ink); root.style.setProperty('--pop-bg', u.popBg || u.bg);
    root.style.setProperty('--btn-ink', u.btnInk); root.style.setProperty('--go-ink', u.goInk); root.style.setProperty('--hud', u.hud || u.btn);
    root.style.setProperty('--font', th.font + ',system-ui,sans-serif'); document.body.dataset.theme = th.id;
    $('name').textContent = th.name; $('desc').textContent = th.desc; Sound.v = th.sound;
    [...$('strip').children].forEach((b, j) => { const on = THEMES[j] === th; b.setAttribute('aria-pressed', on); if (on) $('strip').scrollTo({ left: b.offsetLeft - ($('strip').clientWidth - b.clientWidth) / 2, behavior: quiet ? 'auto' : 'smooth' }); });
    const c = $('stage'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
    [demo, game].forEach(g => g && [...g.board.flat(), ...g.cur.cells].forEach(x => { if (x) x.px = undefined; }));
    view.setTheme(th); layout();
    if (!quiet) { try { history.replaceState(null, '', '#' + th.id); } catch {} }
  }
  function layout() {
    const W = innerWidth, H = innerHeight, top = (state === 'play' ? $('hud') : $('brand')).getBoundingClientRect().bottom + 8, bot = (state === 'play' ? $('pad') : $('panel')).getBoundingClientRect().top - 8;
    view.resize({ l: 8, r: W - 8, t: top, b: Math.max(top + 120, bot) });
  }
  function show(s) {
    state = s; document.body.dataset.state = s; const p = s === 'pause', o = s === 'over';
    $('go').textContent = p ? 'Continuar' : o ? 'Otra partida' : 'Jugar';
    $('again').hidden = !p; $('home').hidden = s === 'menu';
    const b = Math.max(best[th.id] || 0, 0);
    $('note').textContent = o ? `${nf.format(game.score)} puntos · Récord ${nf.format(b)}` : p ? 'En pausa: cambia de mundo sin perder la partida' : '';
    $('note').hidden = !(p || o); $('desc').hidden = p || o;
    layout(); stats(true);
  }
  function start() { Sound.wake(); if (state === 'pause') return show('play'); game = make(); view.dying = []; show('play'); }
  function finish() { if (game.score > (best[th.id] || 0)) { best[th.id] = game.score; store.set('best', best); } buzz(120); show('over'); }
  const pause = () => state === 'play' && show('pause');

  let shown = '';
  function stats(force) {
    if (!game) return; const k = `${game.score}|${game.lines}|${game.level}`; if (k === shown && !force) return; shown = k;
    $('score').textContent = nf.format(game.score); $('meta').textContent = `Nivel ${game.level} · ${game.lines} ${game.lines === 1 ? 'línea' : 'líneas'}`;
  }

  // --- Acciones ---
  const act = { left: () => game.move(-1), right: () => game.move(1), rotate: () => game.rotate(1), back: () => game.rotate(-1), down: () => game.down(true), drop: () => game.drop(), hold: () => game.swap() };
  const doit = a => { if (state === 'play' && !game.over) act[a](); };
  const timers = {};
  const press = (a, id = a) => { release(id); doit(a); if (['left', 'right', 'down'].includes(a)) timers[id] = setTimeout(() => { timers[id] = setInterval(() => doit(a), 42); }, a === 'down' ? 60 : 165); };
  const release = id => { clearTimeout(timers[id]); clearInterval(timers[id]); };
  document.querySelectorAll('#pad button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); press(b.dataset.a); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('on'); release(b.dataset.a); });
    b.addEventListener('click', e => { if (e.detail === 0) doit(b.dataset.a); }); // teclado o lector de pantalla
  });
  $('hold').onclick = () => doit('hold'); $('pause').onclick = pause; $('go').onclick = start;
  $('again').onclick = () => { game = make(); show('play'); };
  $('home').onclick = () => { game = null; view.dying = []; show('menu'); };
  const snd = () => { $('snd').setAttribute('aria-pressed', Sound.on); $('snd').setAttribute('aria-label', Sound.on ? 'Silenciar' : 'Activar sonido'); };
  $('snd').onclick = () => { Sound.on = !Sound.on; store.set('sound', Sound.on); if (Sound.on) Sound.wake(); snd(); }; snd();

  // Gestos: arrastrar mueve, tocar gira, deslizar rápido abajo suelta, arriba guarda. En portada, deslizar cambia de mundo.
  let g = null; const st = $('stage');
  st.addEventListener('pointerdown', e => { if (g) return; try { st.setPointerCapture(e.pointerId); } catch {} g = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, t: e.timeStamp, moved: false, piece: game?.cur, tr: [] }; });
  st.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; g.tr.push([e.clientY, e.timeStamp]); if (g.tr.length > 6) g.tr.shift();
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) g.moved = true;
    if (state !== 'play' || !g.moved) return;
    const s = Math.max(16, view.unit * .85), dx = e.clientX - g.ax, dy = e.clientY - g.ay;
    if (Math.abs(dx) >= s && Math.abs(e.clientX - g.x) > Math.abs(e.clientY - g.y) * .6) { const n = Math.trunc(dx / s); for (let i = 0; i < Math.abs(n); i++) doit(n > 0 ? 'right' : 'left'); g.ax += n * s; g.ay = e.clientY; }
    else if (dy >= s && game.cur === g.piece) { doit('down'); g.ay += s; }
  });
  const up = e => {
    if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (e.type === 'pointercancel') return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y, a = q.tr[0], v = a ? (e.clientY - a[0]) / Math.max(1, e.timeStamp - a[1]) : 0;
    if (state !== 'play') { if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) pick(THEMES.indexOf(th) + (dx < 0 ? 1 : -1)); return; }
    if (!q.moved) return doit('rotate');
    if (Math.abs(dy) > Math.abs(dx) * 1.2 && game.cur === q.piece) { if (v > .75 && dy > 45) doit('drop'); else if (v < -.5 && dy < -45) doit('hold'); }
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);

  const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate', KeyX: 'rotate', KeyZ: 'back', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold' };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state === 'play') { if (e.code === 'Escape' || e.code === 'KeyP') return pause(); const a = keys[e.code]; if (a) { e.preventDefault(); if (!e.repeat) press(a, e.code); } return; }
    if (e.code === 'ArrowLeft') { e.preventDefault(); pick(THEMES.indexOf(th) - 1); } if (e.code === 'ArrowRight') { e.preventDefault(); pick(THEMES.indexOf(th) + 1); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && state === 'pause') show('play');
  });
  addEventListener('keyup', e => release(e.code)); addEventListener('blur', () => { Object.keys(timers).forEach(release); pause(); });
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // --- Arranque ---
  THEMES.forEach((t, i) => { const b = document.createElement('button'), im = new Image(); im.src = `thumbs/${t.id}.jpg`; im.alt = ''; im.width = 62; im.height = 84; const s = document.createElement('span'); s.textContent = t.name; b.append(im, s); b.onclick = () => { if (THEMES[i] !== th) pick(i); }; $('strip').append(b); });
  const hud = { hold: $('hold'), next: $('next') };
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, Math.max(0, raw)); last = now;
    if (state === 'play') { game.tick(dt); stats(); } else if (state === 'menu') bot.tick(dt);
    view.frame(state === 'menu' || !game ? demo : game, dt, state === 'play' ? hud : null); view.adapt(raw);
  }
  function boot(d = {}) {
    try { if (!window.THREE) throw 0; view = new View($('stage')); } catch { $('load').textContent = window.THREE ? 'Este navegador no tiene WebGL activado, y el juego lo necesita.' : 'No se pudo cargar Three.js. Revisa la conexión y recarga.'; return; }
    bot.instant(20);
    const id = d.theme || location.hash.slice(1), i = Math.max(0, THEMES.findIndex(t => t.id === id));
    document.body.dataset.state = 'menu'; pick(i, true); show('menu');
    if (d.game) { game = make(); game.load(d.game); show('pause'); }
    new ResizeObserver(layout).observe(document.body); document.fonts?.ready.then(layout);
    addEventListener('hashchange', () => { const j = THEMES.findIndex(t => t.id === location.hash.slice(1)); if (j >= 0 && THEMES[j] !== th) pick(j); });
    $('load').remove(); window.tetrix = { view, demo, pick, show, get game() { return game; } }; requestAnimationFrame(t => { last = t; loop(t); });
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ theme: th.id, game: game && !game.over ? game.save() : null }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data ?? {});
}
