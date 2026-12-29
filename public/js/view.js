// Dibuja una partida con el mundo activo: instancias, animaciones, partículas y encuadre.
const CAP = 260, MAXP = 420;

class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.post = new Post(this.r); this.cam = new THREE.PerspectiveCamera(40, 1, .5, 900);
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.slow = 0;
    this.dying = []; this.parts = []; this.kickY = 0; this.shake = 0; this.unit = 20;
    this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.region = { l: 0, t: 0, r: 1, b: 1 }; this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3();
  }
  // --- Construcción del mundo ---
  setTheme(th) {
    this.scene?.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) m[k]?.isTexture && m[k].dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); o.shadow?.map?.dispose(); });
    this.envRT?.dispose(); this.envRT = null;
    this.th = th; this.scene = new THREE.Scene(); this.world = new THREE.Group(); this.scene.add(this.world);
    this.dying = []; this.parts = [];
    const self = this, k = {
      scene: this.scene, add: (...o) => this.world.add(...o), emit: (...a) => this.emit(...a), envI: 1,
      env(a, b, i) { self.envRT = Kit.env(self.r, a, b); self.scene.environment = self.envRT.texture; this.envI = i; },
      phys(color, o) { return new THREE.MeshPhysicalMaterial({ color, envMapIntensity: this.envI, ...o }); },
    };
    this.k = k; const made = th.build(k); this.update = made.update;
    const build = (cap, shadow) => made.blocks.map(ls => ls.map(l => {
      const m = new THREE.InstancedMesh(l.geo, l.mat, cap); m.frustumCulled = false; m.renderOrder = l.order || 0;
      m.castShadow = m.receiveShadow = shadow && !!l.shadow; m.userData.flat = l.flat; m.setColorAt(0, this.col.setRGB(1, 1, 1)); this.scene.add(m); return m;
    }));
    this.layers = build(CAP, true); this.minis = build(12, false); // las piezas del marcador no dan sombra
    // Pieza fantasma: contorno del color de la pieza
    const px = th.lcd, tx = Kit.canvas(px ? 10 : 96, px ? 10 : 96, (g, w) => {
      if (px) { g.fillStyle = '#fff'; for (let i = 0; i < 10; i++) if (i % 3 !== 1) { g.fillRect(i, 0, 1, 1); g.fillRect(i, 9, 1, 1); g.fillRect(0, i, 1, 1); g.fillRect(9, i, 1, 1); } return; }
      g.fillStyle = 'rgba(255,255,255,.22)'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.roundRect(9, 9, w - 18, w - 18, 16); g.fill(); g.stroke();
    }, !!px);
    this.ghost = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: px ? 1 : .8 }), 4);
    this.ghost.frustumCulled = false; this.ghost.renderOrder = 3; this.ghost.setColorAt(0, this.col); this.scene.add(this.ghost);
    // Aviso de basura en camino: barra a la izquierda del tablero
    this.warn = new THREE.Mesh(new THREE.PlaneGeometry(.3, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: th.lcd ? '#000' : '#ff1f3d', depthTest: false, transparent: true }));
    this.warn.renderOrder = 9; this.warn.position.set(-5.2, -10, .5); this.scene.add(this.warn);
    // Partículas
    const g = new THREE.BufferGeometry(); this.pa = { p: new Float32Array(MAXP * 3), c: new Float32Array(MAXP * 4), s: new Float32Array(MAXP) };
    g.setAttribute('position', new THREE.BufferAttribute(this.pa.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.pa.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.pa.s, 1));
    const shape = ['smoothstep(.5,.0,d)', '1.-step(.42,max(abs(q.x),abs(q.y)))', 'step(abs(q.x)*1.6+abs(q.y)*.9+q.x*.5,.36)', 'smoothstep(.36,.3,d+.12*sin(atan(q.y,q.x)*5.+vC.r*9.)*d)'][th.part.shape ?? 0];
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, blending: th.part.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 col;attribute float size;uniform float k;varying vec4 vC;void main(){vC=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*k/-m.z;}',
      fragmentShader: `varying vec4 vC;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=${shape};if(a<.01)discard;gl_FragColor=vec4(vC.rgb,a*vC.a);}`,
    }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 8; this.scene.add(this.pts);
    this.resize();
  }
  // --- Encuadre: el tablero ocupa la región libre entre marcador y controles ---
  // tight: recorta el margen alrededor del marco para ver las piezas más grandes
  resize(region, tight = this.tight) {
    if (region) this.region = region; this.tight = tight;
    const w = this.w = innerWidth, h = this.h = innerHeight; if (!this.th || !w || !h) return;
    this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); aspect.value = w / h;
    const { fov, dir } = this.th.cam, c = this.cam, R = this.region; c.fov = fov; c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    this.dir = new THREE.Vector3(...dir).normalize(); const X = tight ? 5.3 : 5.7, bottom = tight ? -10.3 : -10.7, top = tight ? 10.05 : 10.3;
    const box = () => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const x of [-X, X]) for (const y of [bottom, top]) for (const z of [-.5, .5]) { this.v.set(x, y, z).project(c); const px = (this.v.x + 1) / 2 * w, Y = (1 - this.v.y) / 2 * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      return [x0, x1, y0, y1];
    };
    let lo = 12, hi = 800;
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; this.place(d); const b = box(); if (b[1] - b[0] <= R.r - R.l && b[3] - b[2] <= R.b - R.t) hi = d; else lo = d; }
    this.dist = hi; this.place(hi);
    const b = box(), a = this.v.set(0, 0, 0).project(c).x; this.unit = (this.v.set(1, 0, 0).project(c).x - a) / 2 * w;
    let ox = (b[0] + b[1]) / 2 - (R.l + R.r) / 2, oy = (b[2] + b[3]) / 2 - (R.t + R.b) / 2, W = w, H = h;
    this.post.size(w * this.dpr, h * this.dpr, this.th, this.unit * this.dpr);
    if (this.post.mode === 'lcd') { // alinea bloques con los píxeles gordos
      const s = this.post.px / this.dpr; W = this.post.gw * s; H = this.post.gh * s;
      const e = (w / 2 - ox - this.unit * 5) / s, f = (h / 2 - oy - this.unit * 10) / s; ox += (e - Math.round(e)) * s; oy += (f - Math.round(f)) * s;
    }
    c.setViewOffset(w, h, ox, oy, W, H);
    this.pts.material.uniforms.k.value = h * (this.post.mode === 'lcd' ? this.dpr / this.post.px : this.dpr) / 2 / Math.tan(fov * Math.PI / 360);
    this.slots = null;
  }
  place(d, sx = 0, sy = 0) {
    this.cam.position.copy(this.dir).multiplyScalar(d); this.cam.position.x += sx; this.cam.position.y += sy; this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld();
  }
  // --- Efectos ---
  emit(x, y, z, color, o = {}) {
    if (this.parts.length >= MAXP) return;
    const P = this.th.part, c = rgb(color), v = o.v ?? 5;
    this.parts.push({ x, y, z, c, vx: (o.vx || 0) + rnd(-v, v), vy: (o.vy || 0) + rnd(-v, v), vz: rnd(-v, v) * .6, s: (o.size ?? P.size) * rnd(.6, 1.2), t: 0, life: (o.life ?? .8) * rnd(.7, 1.2), g: o.g ?? P.grav, w: o.wave ? rnd(6) : 0 });
  }
  onLock({ at, dist, type }) {
    this.kickY = -Math.min(.5, .08 + dist * .03); const c = this.th.colors[type];
    if (dist > 2) for (const [x, y] of at) for (let i = 0; i < 3; i++) this.emit(x - 4.5 + rnd(-.5, .5), y - 10, .5, c, { v: 2.5, life: .5 });
  }
  onClear({ rows, cells }) {
    cells.forEach((c, i) => {
      const x = i % COLS, y = rows[i / COLS | 0]; c.px = x - 4.5; c.py = y - 9.5;
      Object.assign(c, { t: -Math.abs(x - 4.5) * .025, x0: c.px, y0: c.py, z: 0, vx: rnd(-4, 4) + c.px * .8, vy: rnd(2, 10), vz: rnd(3, 11), wx: rnd(-7, 7), wy: rnd(-7, 7), wz: rnd(-7, 7), burst: 0 });
      this.dying.push(c);
    });
    this.wait = .2; this.shake = rows.length * .07;
  }
  // Cada mundo destruye las líneas a su manera. Devuelve falso al terminar.
  die(c, dt) {
    c.t += dt; const t = Math.max(0, c.t), s = c; let sx = 1, sy = 1, f = 1; c.rx ??= 0; c.ry = c.ry || 0; c.rz ??= 0;
    const fly = g => { if (c.t > 0) { c.vy += g * dt; c.px += c.vx * dt; c.py += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt; } };
    const boom = n => { if (!s.burst && c.t > 0) { s.burst = 1; for (let i = 0; i < n; i++) this.emit(c.px + rnd(-.4, .4), c.py + rnd(-.4, .4), c.z + .5, this.th.colors[c.type]); } };
    let end = 1;
    switch (this.th.die) {
      case 'explode': boom(3); fly(-6); f = 1 + 3 * Math.max(0, .15 - t); sx = sy = Math.max(0, 1 - t * 1.4); end = .72; break;
      case 'pop': sx = sy = t < .14 ? 1 + t * 2.6 : Math.max(0, 1.36 - (t - .14) * 12); if (t > .14) boom(4); end = .3; break;
      case 'shatter': boom(4); fly(-24); sx = sy = Math.max(.01, 1 - t * .7); f = 1 + Math.max(0, .5 - t) * 2; end = 1.3; break;
      case 'flutter': if (c.t > 0) { c.px += Math.sin(t * 6 + c.wz) * 3 * dt + c.vx * .3 * dt; c.py += (4.5 - t * 3) * dt; c.z += 4 * dt; c.rx += c.wx * dt * .8; c.ry += c.wy * dt * .8; } sx = sy = Math.min(1, Math.max(0, 1.6 - t) * 1.6); end = 1.6; break;
      case 'tumble': fly(-30); end = 1.7; break;
      case 'crumble': boom(6); sx = sy = Math.max(0, 1 - t * 5); end = .22; break;
      case 'hole': { const q = Math.min(1, t / .75), e = 1 - q * q, a = q * q * 7, x = c.x0 * e; c.px = Math.cos(a) * x; c.py = c.y0 + Math.sin(a) * x * .7; c.z = 1.2 * Math.sin(q * 3.1); sx = sy = e; f = 1 + q; if (q > .9) boom(2); end = .76; break; }
      case 'ink': boom(1); sx = 1 + t * 1.1; sy = Math.max(0, 1 - t * 2.2); c.rz = t * c.wz * .12; end = .46; break;
      case 'melt': f = 1 + Math.min(2, t * 8); if (t > .15) { boom(4); sy = Math.max(0, 1 - (t - .15) * 3.4); sx = 1 + (t - .15) * .5; c.py = c.y0 - (1 - sy) * .5; } end = .45; break;
      case 'blink': sx = sy = (c.t + 1) * 12 % 2 < 1 ? 1 : 0; end = .38; if (c.t > .3) boom(1); break;
    }
    if (c.t < end) this.push(c.type, c.px, c.py, c.z, sx, sy, f, c.rx, c.ry, c.rz);
    return c.t < end;
  }
  // La basura empuja la pila: las fichas parten de su sitio anterior
  reflow(game) { game.board.forEach((r, y) => r.forEach((c, x) => { if (c && c.px !== undefined && c.set) { c.px = x - 4.5; c.py = y - 9.5; c.v = 0; } })); }
  push(type, x, y, z, sx = 1, sy = sx, f = 1, rx = 0, ry = 0, rz = 0) {
    const set = this.hud ? this.minis : this.layers, k = this.hud ? this.nm : this.n, n = k[type]; if (n >= (this.hud ? 12 : CAP)) return; k[type]++; const o = this.o;
    for (const m of set[type]) {
      o.position.set(x, y, z); o.rotation.set(m.userData.flat ? 0 : rx, m.userData.flat ? 0 : ry, rz); o.scale.set(sx, sy, Math.min(sx, 1)); o.updateMatrix();
      m.setMatrixAt(n, o.matrix); m.setColorAt(n, this.col.setRGB(f, f, f));
    }
  }
  cell(c, x, y, dt, active) {
    const X = x - 4.5, Y = y - 9.5;
    if (c.px === undefined) { c.px = X; c.py = Y; c.v = 0; c.q = 0; c.qv = 0; c.f = 0; c.age = 0; c.seed = rnd(6); }
    c.age += dt;
    if (active) { const k = 1 - Math.exp(-dt * 32); c.px += (X - c.px) * k; c.py += (Y - c.py) * k; }
    else {
      if (!c.set) { c.set = 1; c.f = .7; c.qv = -5; }
      c.px += (X - c.px) * (1 - Math.exp(-dt * 40));
      if (c.py > Y + .002) { if (this.wait > 0) return this.draw(c, dt); c.v -= 90 * dt; c.py += c.v * dt; if (c.py <= Y) { c.py = Y; if (c.v < -3) c.qv = -4; c.v = 0; } } else { c.py = Y; c.v = 0; }
    }
    this.draw(c, dt);
  }
  draw(c, dt) {
    c.f = Math.max(0, c.f - dt * 3);
    let sx = 1, sy = 1;
    if (this.th.squash) { c.qv += (-c.q * 260 - c.qv * 11) * dt; c.q = Math.max(-.3, Math.min(.3, c.q + c.qv * dt)); sy = 1 + c.q; sx = 1 - c.q * .5; }
    const s = Math.min(1, .5 + c.age * 5); c.ry = this.th.spin ? c.seed + time.value * this.th.spin : 0;
    this.push(c.type, c.px, c.py - (1 - sy) * .5, 0, sx * s, sy * s, 1 + c.f, 0, c.ry);
  }
  mini(type, el, n = 1, at = 0) { // pieza dibujada en 3D sobre un hueco del marcador
    if (type === null || type === undefined) return;
    const b = this.slots[el.id] ||= el.getBoundingClientRect(), cx = b.left + b.width * (at + .5) / n, cy = b.top + b.height / 2, z = 4, c = this.cam;
    const hit = (x, y) => { this.v.set(x / this.w * 2 - 1, 1 - y / this.h * 2, .5); if (this.post.mode === 'lcd') this.v.set(x / c.view.width * 2 - 1, 1 - y / c.view.height * 2, .5); this.v.unproject(c).sub(c.position); const k = (z - c.position.z) / this.v.z; return [c.position.x + this.v.x * k, c.position.y + this.v.y * k, 0]; };
    const p = hit(cx, cy), u = Math.abs(hit(cx + 10, cy)[0] - p[0]) / 10, s = Math.min(b.width / n / 4.5, b.height / 2.9) * u * (at ? .8 : 1), cs = SHAPES[type].c, xs = cs.map(a => a[0]), ys = cs.map(a => a[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    for (const [x, y] of cs) this.push(type, p[0] + (x - mx) * s, p[1] + (y - my) * s, z, s, s, 1, 0, this.th.spin ? time.value : 0);
  }
  // --- Fotograma ---
  frame(game, dt, hud) {
    time.value += dt; this.n = Array(8).fill(0); this.nm = Array(8).fill(0); this.slots ||= {}; this.wait = Math.max(0, (this.wait || 0) - dt);
    // cámara: balanceo suave, golpe y temblor
    const sw = this.calm ? 0 : this.th.cam.sway, T = time.value, sh = this.calm || this.th.lcd ? 0 : this.shake; this.shake = Math.max(0, this.shake - dt * .6);
    this.place(this.dist, Math.sin(T * .35) * sw * 1.3 + rnd(-sh, sh), Math.sin(T * .27 + 1) * sw * .7 + rnd(-sh, sh));
    this.kickY += -this.kickY * Math.min(1, dt * 14); this.world.position.y = this.calm || this.th.lcd ? 0 : this.kickY;
    game.board.forEach((r, y) => r.forEach((c, x) => c && this.cell(c, x, y, dt, false)));
    let gn = 0;
    if (!game.over) {
      const at = game.cellsOf(), gy = game.ghostY() - game.cur.y; at.forEach(([x, y], i) => this.cell(game.cur.cells[i], x, y, dt, true));
      if (gy) for (const [x, y] of at) { this.o.position.set(x - 4.5, y + gy - 9.5, .02); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(1); this.o.updateMatrix(); this.ghost.setMatrixAt(gn, this.o.matrix); this.ghost.setColorAt(gn++, this.col.set(this.th.lcd ? '#555' : this.th.colors[game.cur.type])); }
    }
    const wy = Math.min(20, game.pending || 0); this.warn.visible = wy > 0; this.warn.scale.y = wy; this.warn.material.opacity = .8 + .2 * Math.sin(time.value * 9);
    this.ghost.count = gn; this.ghost.instanceMatrix.needsUpdate = this.ghost.instanceColor.needsUpdate = true;
    this.dying = this.dying.filter(c => this.die(c, dt));
    if (hud) { this.hud = true; this.mini(game.hold, hud.hold); this.mini(game.queue[0], hud.next, 2, 0); this.mini(game.queue[1], hud.next, 2, 1); this.hud = false; }
    for (const [set, n] of [[this.layers, this.n], [this.minis, this.nm]]) set.forEach((ls, i) => ls.forEach(m => { m.count = n[i]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }));
    this.update?.(dt, this.k);
    const { p, c, s } = this.pa; let j = 0;
    this.parts = this.parts.filter(a => {
      if ((a.t += dt) > a.life) return false;
      a.vy += a.g * dt; a.x += (a.vx + (a.w ? Math.sin(a.t * 2 + a.w) * .9 : 0)) * dt; a.y += a.vy * dt; a.z += a.vz * dt; const q = 1 - a.t / a.life;
      p.set([a.x, a.y, a.z], j * 3); c.set([a.c.x, a.c.y, a.c.z, Math.min(1, q * 2.5)], j * 4); s[j++] = a.s; return true;
    });
    this.pts.geometry.setDrawRange(0, j); for (const k of ['position', 'col', 'size']) this.pts.geometry.attributes[k].needsUpdate = true;
    this.post.render(this.scene, this.cam);
  }
  // Baja la resolución si el móvil no llega a ~40 fps
  adapt(raw) {
    this.slow = raw > .026 && raw < .2 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 45 && this.dpr > 1) { this.slow = 0; this.dpr = Math.max(1, this.dpr - .35); this.resize(); }
  }
}
