// Interfaz: portada con las 10 demos, controles táctiles, teclado y bucle principal.
{
  const $ = id => document.getElementById(id), root = document.documentElement;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tetrix.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tetrix.' + k, JSON.stringify(v)); } catch {} } };
  const nf = new Intl.NumberFormat('es-ES'), best = store.get('best', {});
  let view, th = THEMES[0], state = 'menu', bot, game, last = 0;
  Sound.on = store.get('sound', true); Sound.music = store.get('music', true);

  const hear = g => (e, d) => {
    if (!view.th) return; // el bot rellena el tablero antes de montar el mundo
    if (e === 'lock') view.onLock(d);
    if (e === 'clear') view.onClear(d);
    if (e === 'junk') { view.shake = Math.min(.3, .06 * d); view.reflow(g); }
    if (g !== game || state !== 'play') return;
    Sound.play(e, d, g.cur);
    if (e === 'lock') buzz(8);
    if (e === 'clear') { buzz(30); toast(['', '', 'Doble', 'Triple', '¡Tetrix!'][d.rows.length], d); }
    if (e === 'attack') say(`Ataque: ${d}`, $('toast').firstChild?.textContent);
    if (e === 'junk') buzz(60);
    if (e === 'over') duel ? Net.lose() : finish();
  };
  const make = seed => { const g = new Game(undefined, seed); g.on = (e, d) => hear(g)(e, d); return g; };
  const demo = make(); bot = new Bot(demo);
  const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

  function toast(word, d) {
    const t = $('toast'); t.textContent = ''; const b = document.createElement('b'); b.textContent = '+' + nf.format(d.pts); t.append(b);
    const s = [d.up ? 'Nivel ' + game.level : word, d.combo > 0 ? 'Combo ' + (d.combo + 1) : ''].filter(Boolean).join(' · ');
    if (s) { const i = document.createElement('span'); i.textContent = s; t.append(i); }
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  }

  function say(big, small) {
    const t = $('toast'); t.textContent = ''; const b = document.createElement('b'); b.textContent = big; t.append(b);
    if (small) { const i = document.createElement('span'); i.textContent = small; t.append(i); }
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  }

  // --- Mundo activo ---
  function pick(i, quiet) {
    th = THEMES[(i + THEMES.length) % THEMES.length]; const u = th.ui;
    for (const k of ['ink', 'bg', 'btn', 'go', 'r']) root.style.setProperty('--' + k, u[k]);
    root.style.setProperty('--pop', u.pop || u.ink); root.style.setProperty('--pop-bg', u.popBg || u.bg);
    root.style.setProperty('--btn-ink', u.btnInk); root.style.setProperty('--go-ink', u.goInk); root.style.setProperty('--hud', u.hud || u.btn);
    root.style.setProperty('--font', th.font + ',system-ui,sans-serif'); document.body.dataset.theme = th.id;
    title(); Net.theme(th.id); Sound.theme(th.id); if (!quiet) Sound.play('pick'); $('desc').textContent = th.desc;
    [...$('strip').children].forEach((b, j) => { const on = THEMES[j] === th; b.setAttribute('aria-pressed', on); if (on) $('strip').scrollTo({ left: b.offsetLeft - ($('strip').clientWidth - b.clientWidth) / 2, behavior: quiet ? 'auto' : 'smooth' }); });
    const c = $('stage'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
    [demo, game].forEach(g => g && [...g.board.flat(), ...g.cur.cells].forEach(x => { if (x) x.px = undefined; }));
    view.setTheme(th); layout();
    if (!quiet) { try { history.replaceState(null, '', '#' + th.id); } catch {} }
  }
  function title() { $('name').textContent = state === 'over' && duel ? (duel.won ? '¡Ganas!' : 'Pierdes') : th.name; }
  // Vertical: marcador arriba y botones abajo. Apaisado: a los lados, y el tablero ocupa toda la altura.
  function layout() {
    const W = innerWidth, H = innerHeight, play = state === 'play', wide = W >= H, tight = play && (!pad || !!document.fullscreenElement), m = tight ? 2 : 8;
    if (play && wide) view.resize({ l: 250, r: Math.max(W - 250, 350), t: m, b: H - m }, tight);
    else {
      const top = (play ? $('hud') : $('brand')).getBoundingClientRect().bottom + m, bot = (play ? $('deck') : $('panel')).getBoundingClientRect().top - m;
      view.resize({ l: m, r: W - m, t: top, b: Math.max(top + 120, bot) }, tight);
    }
    root.style.setProperty('--half', Math.round(view.unit * 5.7) + 'px');
  }
  // Botones en pantalla: visibles en táctil y ocultos con ratón, salvo que el jugador elija otra cosa
  let pad = store.get('pad', !matchMedia('(hover:hover) and (pointer:fine)').matches);
  function setPad(v, save) {
    pad = v; document.body.dataset.pad = v ? 'on' : 'off'; $('padOn').setAttribute('aria-checked', v); $('tog').setAttribute('aria-expanded', v); $('tog').setAttribute('aria-label', v ? 'Ocultar botones' : 'Mostrar botones');
    if (!save) return; store.set('pad', v); layout(); if (!v && state === 'play') say('Gestos', 'Toca: girar · Arrastra: mover · Desliza abajo: soltar · Arriba: guardar');
  }
  // Tamaño del tablero rival: pequeño, mediano o grande
  let foeSize = store.get('rival', 1);
  function setFoe(n, save) { foeSize = n % 3; document.body.dataset.foe = foeSize; if (save) { store.set('rival', foeSize); layout(); } }
  function show(s) {
    state = s; Sound.mood(s); $('mix').hidden = true; document.body.dataset.state = s; const p = s === 'pause', o = s === 'over';
    $('go').textContent = p ? 'Continuar' : o ? 'Otra partida' : 'Jugar';
    $('again').hidden = !p; $('home').hidden = s === 'menu';
    const b = Math.max(best[th.id] || 0, 0);
    $('note').textContent = o ? `${nf.format(game.score)} puntos · Récord ${nf.format(b)}` : p ? 'En pausa: cambia de mundo sin perder la partida' : '';
    $('note').hidden = !(p || o); $('desc').hidden = p || o;
    $('lobby').hidden = s !== 'lobby'; $('info').hidden = s === 'lobby'; $('two').hidden = s !== 'menu' || !online; $('go').hidden = false;
    document.body.toggleAttribute('data-duel', !!duel); title(); if (o && duel) rematch();
    layout(); stats(true);
  }
  function start() { Sound.wake(); if (duel) { duel.asked = true; Net.again(duel.n); return rematch(); } if (state === 'pause') return show('play'); game = make(); view.dying = []; show('play'); }
  function finish() { if (game.score > (best[th.id] || 0)) { best[th.id] = game.score; store.set('best', best); } buzz(120); show('over'); }
  const pause = () => state === 'play' && !duel && show('pause'); // un duelo no se puede pausar

  let shown = '';
  function stats(force) {
    if (!game) return; const k = `${game.score}|${game.lines}|${game.level}`; if (k === shown && !force) return; shown = k;
    $('score').textContent = nf.format(game.score); $('meta').textContent = duel ? `${game.lines} ${game.lines === 1 ? 'línea' : 'líneas'}` : `Nivel ${game.level} · ${game.lines} ${game.lines === 1 ? 'línea' : 'líneas'}`;
  }

  // --- Duelo online ---
  let duel = null, online = false, wins = [0, 0], gone = 0, sure = 0;
  const wrong = m => { $('msg').textContent = m; $('msg').classList.add('bad'); layout(); };
  function lobby(step, msg) { // step: 'ask' pide código, 'wait' espera rival, 'busy' conectando
    if (state !== 'lobby') show('lobby');
    $('ask').hidden = step !== 'ask'; $('wait').hidden = step !== 'wait'; $('msg').classList.remove('bad'); $('msg').textContent = msg || ''; layout();
  }
  const link = () => `${location.origin}${location.pathname}?sala=${Net.code}#${th.id}`;
  const url = code => { try { history.replaceState(null, '', location.pathname + (code ? '?sala=' + code : '') + '#' + th.id); } catch {} };
  async function enter(f) {
    Sound.wake(); lobby('busy', 'Conectando…'); wins = [0, 0]; const id = enter.id = {};
    Net.on = onRoom;
    try { await f(); if (enter.id !== id) return Net.leave(); url(Net.code); $('room').textContent = Net.code; onRoom(Net.room); }
    catch (e) { if (enter.id === id) { lobby('ask'); wrong(e.message); } }
  }
  function quit(msg) {
    enter.id = null; clearTimeout(gone); gone = 0; Net.leave(); duel = game = null; view.dying = []; url(); $('count').textContent = '';
    if (msg) { lobby('ask'); wrong(msg); } else show('menu');
  }
  // Llega cada cambio de la sala
  function onRoom(r) {
    if (!Net.code) return;
    if (!r) return Net.room === null && enter.seen ? (enter.seen = false, quit('Tu rival ha cerrado la sala.')) : undefined;
    enter.seen = true;
    const foe = r.p?.[Net.foe], me = r.p?.[Net.uid], R = r.round;
    if (Net.host && foe?.online && me?.online && (!R || (R.loser && me.again === R.n && foe.again === R.n))) return Net.begin(R ? R.n + 1 : 1);
    if (R && !R.loser && duel?.n !== R.n) { if (Net.now() < R.at + 1500) begin(R); else return Net.lose(); } // al recargar a mitad se pierde la ronda
    if (!duel) return lobby('wait', foe?.online ? 'Rival conectado. Empezamos…' : Net.host ? 'Esperando a tu rival…' : 'Esperando al otro jugador…');
    duel.foe = foe; const L = foe?.live;
    if (state === 'play' && L?.n === duel.n) {
      const d = (L.out || 0) - duel.got; if (d > 0) { duel.got += d; game.pending += d; Sound.play('warn'); buzz(40); }
    }
    rival(foe);
    if (R?.n === duel.n && R.loser && state === 'play') { duel.won = R.loser !== Net.uid; duel.asked = false; wins[duel.won ? 0 : 1]++; game.over = true; buzz(120); $('count').textContent = ''; Sound.play(duel.won ? 'win' : 'over'); show('over'); }
    // Si el rival pierde la conexión, tiene 15 segundos para volver
    if (state === 'play' && !foe?.online) gone ||= setTimeout(() => { gone = 0; if (duel && state === 'play' && !duel.foe?.online) Net.lose(Net.foe); }, 15000);
    else { clearTimeout(gone); gone = 0; }
    if (state === 'over') rematch();
  }
  function begin(R) {
    duel = { n: R.n, at: R.at, t: R.at, got: 0, foe: null, won: false }; game = make(R.seed); view.dying = []; $('toast').classList.remove('show'); show('play'); send();
  }
  function rematch() {
    const f = duel.foe, n = $('note'); $('go').textContent = 'Revancha'; $('go').hidden = !f?.online || !!duel.asked;
    n.textContent = `Tú ${wins[0]} – ${wins[1]} Rival. ` + (!f?.online ? 'Tu rival se ha desconectado.' : duel.asked ? 'Esperando a que acepte la revancha…' : f.again === duel.n ? 'Tu rival quiere la revancha.' : ''); layout();
  }
  // El duelo avanza con el reloj común, también con la pestaña en segundo plano
  function duelStep() {
    const now = Net.now(), left = duel.at - now; const c = left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : left > -700 ? '¡Ya!' : '';
    if ($('count').textContent !== c) { $('count').textContent = c; if (c) Sound.play(left > 0 ? 'count' : 'go'); }
    game.rush = 1 + Math.floor(Math.max(0, now - duel.at) / 30000); // sube la velocidad cada 30 s
    for (let ms = Math.min(120000, now - duel.t); ms > 0 && !game.over; ms -= 50) game.tick(Math.min(50, ms) / 1000);
    duel.t = Math.max(duel.t, now); send();
  }
  function send() {
    const t = performance.now(); if (duel.sentAt && t - duel.sentAt < 120) return; duel.sentAt = t; const c = game.cur;
    Net.live({ n: duel.n, b: game.board.slice(0, VISIBLE).map(r => r.map(x => x ? x.type : '.').join('')).join(''), c: [c.type, c.r, c.x, c.y].join(), s: game.score, l: game.lines, out: game.sent });
  }
  // Tablero del rival en miniatura, con los colores de su mundo
  function rival(foe) {
    const T = THEMES.find(t => t.id === foe?.theme) || THEMES[0], L = foe?.live, cv = $('foe'), g = cv.getContext('2d'), u = 12;
    g.fillStyle = T.ui.bg; g.fillRect(0, 0, 120, 240); $('rival').classList.toggle('off', !foe?.online);
    const put = (x, y, t) => { if (y >= VISIBLE) return; g.fillStyle = T.colors[t]; g.beginPath(); g.roundRect(x * u + .7, (VISIBLE - 1 - y) * u + .7, u - 1.4, u - 1.4, 3); g.fill(); };
    if (L?.n !== duel.n || !L.b) return;
    [...L.b].forEach((c, i) => c !== '.' && put(i % COLS, i / COLS | 0, +c));
    const [type, r, x, y] = (L.c || '').split(',').map(Number); ROT[type]?.[r]?.forEach(([a, b]) => put(x + a, y + b, type));
  }
  $('two').onclick = () => lobby('ask');
  $('make').onclick = () => enter(() => Net.create(th.id));
  $('ask').onsubmit = e => { e.preventDefault(); const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) return wrong('El código tiene 5 letras o números.'); $('code').blur(); enter(() => Net.join(c, th.id)); };
  $('back').onclick = () => quit();
  $('share').onclick = async () => {
    const text = '¡Te reto a un duelo de Tetrix!';
    if (navigator.share) { try { await navigator.share({ title: 'Tetrix', text, url: link() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(link()); $('msg').textContent = 'Enlace copiado. Envíaselo a tu rival.'; } catch { $('msg').textContent = link(); }
  };
  setInterval(() => { if (document.hidden && duel && state === 'play') duelStep(); }, 1000);

  // --- Acciones ---
  const act = { left: () => game.move(-1), right: () => game.move(1), rotate: () => game.rotate(1), back: () => game.rotate(-1), down: () => game.down(true), drop: () => game.drop(), hold: () => game.swap() };
  const doit = a => { if (state === 'play' && !game.over && (!duel || Net.now() >= duel.at)) act[a](); };
  const timers = {};
  const press = (a, id = a) => { release(id); doit(a); if (['left', 'right', 'down'].includes(a)) timers[id] = setTimeout(() => { timers[id] = setInterval(() => doit(a), 42); }, a === 'down' ? 60 : 165); };
  const release = id => { clearTimeout(timers[id]); clearInterval(timers[id]); };
  document.querySelectorAll('#pad button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); press(b.dataset.a); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('on'); release(b.dataset.a); });
    b.addEventListener('click', e => { if (e.detail === 0) doit(b.dataset.a); }); // teclado o lector de pantalla
  });
  $('hold').onclick = () => doit('hold'); $('pause').onclick = () => { // en un duelo, dos toques para rendirse
    if (!duel) return pause(); if (performance.now() - sure < 2500) return Net.lose(); sure = performance.now(); say('¿Rendirte?', 'Toca la X otra vez');
  }; $('go').onclick = start;
  $('again').onclick = () => { game = make(); show('play'); };
  $('home').onclick = () => { if (duel) return quit(); game = null; view.dying = []; show('menu'); };
  const snd = () => {
    $('snd').setAttribute('aria-pressed', Sound.on || Sound.music); $('fxOn').setAttribute('aria-checked', Sound.on); $('muOn').setAttribute('aria-checked', Sound.music);
  };
  $('tog').onclick = $('padOn').onclick = () => setPad(!pad, true); $('rival').onclick = () => setFoe(foeSize + 1, true); setPad(pad); setFoe(foeSize);
  if (document.fullscreenEnabled) { // iPhone no lo permite en páginas web: allí no aparece
    const f = $('fullOn'), sync = () => { f.setAttribute('aria-checked', !!document.fullscreenElement); if (view?.th) layout(); }; f.hidden = false; sync();
    f.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); document.addEventListener('fullscreenchange', sync);
  }
  $('snd').onclick = () => { $('mix').hidden = !$('mix').hidden; };
  $('muOn').onclick = () => { Sound.setMusic(!Sound.music); store.set('music', Sound.music); snd(); };
  $('fxOn').onclick = () => { Sound.on = !Sound.on; store.set('sound', Sound.on); Sound.wake(); Sound.play('pick'); snd(); };
  addEventListener('pointerdown', e => { if (!e.target.closest('#mix,#snd')) $('mix').hidden = true; }); snd();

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
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
    if (state === 'play') { if (e.code === 'Escape' || e.code === 'KeyP') return $('pause').click(); const a = keys[e.code]; if (a) { e.preventDefault(); if (!e.repeat) press(a, e.code); } return; }
    if (e.code === 'ArrowLeft') { e.preventDefault(); pick(THEMES.indexOf(th) - 1); } if (e.code === 'ArrowRight') { e.preventDefault(); pick(THEMES.indexOf(th) + 1); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && state === 'pause') show('play');
  });
  addEventListener('keyup', e => release(e.code)); addEventListener('blur', () => { Object.keys(timers).forEach(release); pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); Sound.hush(document.hidden); });
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => Sound.wake(), { passive: true }); // la música arranca con el primer toque

  // --- Arranque ---
  THEMES.forEach((t, i) => { const b = document.createElement('button'), im = new Image(); im.src = `thumbs/${t.id}.jpg`; im.alt = ''; im.width = 62; im.height = 84; const s = document.createElement('span'); s.textContent = t.name; b.append(im, s); b.onclick = () => { if (THEMES[i] !== th) pick(i); }; $('strip').append(b); });
  const hud = { hold: $('hold'), next: $('next') };
  let feel = 0;
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, Math.max(0, raw)); last = now;
    if (state === 'play') { if (duel) duelStep(); else game.tick(dt); stats(); if (now - feel > 400) { feel = now; let h = 0; game.board.forEach((r, y) => { if (y < VISIBLE && r.some(Boolean)) h = y; }); Sound.mood('play', Math.max(game.level, game.rush), Math.max(0, (h - 8) / 9)); } } else if (state === 'menu' || state === 'lobby') bot.tick(dt);
    view.frame(state === 'menu' || state === 'lobby' || !game ? demo : game, dt, state === 'play' ? hud : null); view.adapt(raw);
  }
  function boot(d = {}) {
    try { if (!window.THREE) throw 0; view = new View($('stage')); } catch { $('load').textContent = window.THREE ? 'Este navegador no tiene WebGL activado, y el juego lo necesita.' : 'No se pudo cargar Three.js. Revisa la conexión y recarga.'; return; }
    bot.instant(20);
    const id = d.theme || location.hash.slice(1), i = Math.max(0, THEMES.findIndex(t => t.id === id));
    document.body.dataset.state = 'menu'; pick(i, true); show('menu');
    if (d.game) { game = make(); game.load(d.game); show('pause'); }
    new ResizeObserver(layout).observe(document.body); document.fonts?.ready.then(layout);
    addEventListener('hashchange', () => { const j = THEMES.findIndex(t => t.id === location.hash.slice(1)); if (j >= 0 && THEMES[j] !== th) pick(j); });
    // El duelo solo existe donde Firebase responde (Firebase Hosting); en otro sitio queda el modo de un jugador
    Net.probe().then(ok => { online = ok; if (state === 'menu') show('menu'); const c = new URLSearchParams(location.search).get('sala'); if (ok && c && state === 'menu') { $('code').value = c.toUpperCase().slice(0, 5); lobby('ask', 'Te han invitado a un duelo. Elige tu mundo y pulsa Entrar.'); } });
    $('load').remove(); window.tetrix = { view, demo, pick, show, get game() { return game; }, get duel() { return duel; } }; requestAnimationFrame(t => { last = t; loop(t); });
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ theme: th.id, game: game && !duel && !game.over ? game.save() : null }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data ?? {});
}
