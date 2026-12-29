// Prueba del duelo con dos navegadores contra los emuladores de Firebase (ver README).
const { chromium } = require('playwright'), assert = require('assert'), path = require('path');
const FB = process.env.FIREBASE_DIR, THREE_JS = process.env.THREE_JS, OUT = process.env.OUT, BASE = process.env.BASE || 'http://127.0.0.1:8123/index.html';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const open = async (url, w = 390, h = 760) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage();
    p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() !== 'log' && process.env.DEBUG && console.log(m.text().slice(0, 400)));
    await p.route('**/three.min.js', r => r.fulfill({ path: THREE_JS, contentType: 'text/javascript' }));
    await p.route('**/__/firebase/init.json', r => r.fulfill({ json: { projectId: 'demo-tetrix', apiKey: 'demo' } }));
    await p.route('**/__/firebase/10.14.1/*', r => r.fulfill({ path: path.join(FB, path.basename(r.request().url())), contentType: 'text/javascript' }));
    await p.goto(url); await p.waitForFunction(() => window.tetrix && !document.getElementById('two').hidden || document.body.dataset.state === 'lobby', null, { timeout: 15000 });
    if (!OUT) await p.evaluate(() => { tetrix.view.post.render = () => {}; }); // sin capturas no hace falta dibujar
    return p;
  };
  const st = (p, s) => p.waitForFunction(s => document.body.dataset.state === s, s, { timeout: 20000 });
  const shot = (p, n) => OUT && p.screenshot({ path: `${OUT}/${n}.png` });
  const A = await open(BASE + '#magma'); await shot(A, 'd-menu');
  await A.click('#two'); await A.fill('#code', 'ZZZZZ'); await A.click('.join button'); await A.waitForFunction(() => /No existe/.test(msg.textContent), null, { timeout: 15000 });
  await shot(A, 'd-ask'); await A.click('#make'); await A.waitForFunction(() => room.textContent.length === 5 && !wait.hidden, null, { timeout: 15000 });
  const code = await A.textContent('#room'); await shot(A, 'd-wait'); console.log('sala', code);
  const B = await open(`${BASE}?sala=${code}#gominola`, 360, 640); assert.equal(await B.inputValue('#code'), code);
  await B.click('.join button'); await Promise.all([st(A, 'play'), st(B, 'play')]);
  // misma secuencia
  const q = p => p.evaluate(() => { const g = tetrix.game; return [g.cur.type, ...g.queue, ...g.bag].join(); }); assert.equal(await q(A), await q(B));
  await shot(B, 'd-count');
  // un tercero no puede entrar
  const C = await open(BASE); await C.evaluate(() => { tetrix.view.frame = () => {}; }); await C.click('#two'); await C.fill('#code', code); await C.click('.join button'); await C.waitForFunction(() => /completa/.test(msg.textContent), null, { timeout: 15000 }); await C.context().close();
  await A.waitForFunction(() => Net.now() > tetrix.duel.at + 100);
  if (process.env.CASE === 'offline') { // el rival desaparece a mitad: 15 s de margen y victoria
    const t = Date.now(); await B.context().close(); await st(A, 'over'); assert(Date.now() - t > 14000); assert.equal(await A.textContent('#name'), '¡Ganas!');
    assert(!errs.length, errs.join('\n')); console.log('DESCONEXIÓN OK'); return b.close();
  }
  // A hace 4 líneas: B recibe 4 de basura al fijar su siguiente pieza
  const four = p => p.evaluate(() => { const g = tetrix.game; for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) g.board[y][x] = { type: (x + y) % 7 }; g.cur = { type: 0, r: 1, x: 7, y: 5, cells: [0, 0, 0, 0].map(() => ({ type: 0 })) }; g.drop(); });
  await four(A); await B.waitForFunction(() => tetrix.game.pending === 4, null, { timeout: 5000 }); await B.waitForTimeout(200); await shot(B, 'd-warn');
  await B.click('[data-a=drop]'); assert.equal(await B.evaluate(() => tetrix.game.board.flat().filter(c => c?.type === 7).length), 36); await B.waitForTimeout(500); await shot(B, 'd-junk');
  await A.waitForFunction(() => /7{3}/.test(tetrix.duel.foe.live.b), null, { timeout: 5000 }); await shot(A, 'd-foe');
  // cancelar: A tiene 3 pendientes y hace 4 líneas: anula 3 y envía 1
  await A.evaluate(() => { tetrix.game.pending = 3; }); await four(A); assert.deepEqual(await A.evaluate(() => [tetrix.game.pending, tetrix.game.sent]), [0, 5]);
  // las reglas impiden falsear al rival
  assert.equal(await A.evaluate(() => Net.ref('round/loser').set(Net.foe).then(() => 'ok', () => 'no')), 'no');
  assert.equal(await A.evaluate(() => Net.ref(`p/${Net.foe}/live/s`).set(9).then(() => 'ok', () => 'no')), 'no');
  // B pierde
  await B.evaluate(() => { while (!tetrix.game.over) tetrix.game.drop(); }); await Promise.all([st(A, 'over'), st(B, 'over')]);
  assert.equal(await A.textContent('#name'), '¡Ganas!'); assert.equal(await B.textContent('#name'), 'Pierdes'); await shot(A, 'd-win'); await shot(B, 'd-lose');
  // revancha
  await B.click('#go'); await A.waitForFunction(() => /quiere/.test(note.textContent), null, { timeout: 5000 }); await A.click('#go'); await Promise.all([st(A, 'play'), st(B, 'play')]);
  assert.equal(await A.evaluate(() => tetrix.duel.n), 2); assert.equal(await A.evaluate(() => tetrix.game.pending + tetrix.duel.got), 0);
  // B recarga a mitad: pierde la ronda pero vuelve a la sala
  await A.waitForFunction(() => Net.now() > tetrix.duel.at + 2500, null, { timeout: 9000 }); await B.reload(); await st(B, 'lobby'); await B.click('.join button'); await st(A, 'over'); assert.equal(await A.textContent('#name'), '¡Ganas!');
  // B se desconecta sin avisar: A lo ve y, al salir, borra la sala
  await B.context().close(); await A.waitForFunction(() => /desconectado/.test(note.textContent), null, { timeout: 8000 }); await A.click('#home'); await st(A, 'menu'); assert(!(await A.evaluate(() => location.search)));
  assert.equal(await A.evaluate(c => Net.db.ref('rooms/' + c).get().then(s => s.exists()), code), false);
  assert(!errs.length, errs.join('\n')); console.log('DUELO OK'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
