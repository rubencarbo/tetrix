// Duelo online sobre Firebase Realtime Database. Aquí solo hay transporte: salas, presencia y mensajes.
// La configuración la sirve Firebase Hosting en /__/firebase/init.json; no hay claves en el código.
//
// rooms/{código}: created, host, guest, round:{n, seed, at, loser}, p:{uid:{online, theme, again, live}}
// live:{n, b: tablero, c: pieza en juego, s: puntos, l: líneas, out: basura total enviada}
const Net = {
  // Dirección de la base de datos (región europea), por si init.json no la incluye. No es un dato secreto.
  dbURL: 'https://t-trix-default-rtdb.europe-west1.firebasedatabase.app',
  cfg: null, db: null, uid: null, code: null, host: false, skew: 0, room: null, on: () => {},
  // Emuladores solo en su puerto (5050) y en el de las pruebas (8123); `npm run dev` usa la base de datos real
  local: ['localhost', '127.0.0.1'].includes(location.hostname) && ['5050', '8123'].includes(location.port),

  // ¿La página está en Firebase Hosting?
  async probe() {
    try { const r = await fetch('/__/firebase/init.json'); if (r.ok) this.cfg = await r.json(); if (this.cfg?.projectId === 't-trix') this.cfg.databaseURL ||= this.dbURL; } catch {}
    return !!this.cfg?.projectId;
  },
  script: src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('No se pudo cargar la conexión. Revisa tu red.')); document.head.append(s); }),
  open() { return this.opening ||= this._open().catch(e => { this.opening = null; throw e; }); },
  async _open() {
    if (!this.cfg.databaseURL && !this.local) throw Error('Falta crear la Realtime Database en el proyecto de Firebase.');
    for (const m of ['app', 'auth', 'database']) await this.script(`/__/firebase/10.14.1/firebase-${m}-compat.js`);
    if (!firebase.apps.length) {
      firebase.initializeApp(this.local ? { ...this.cfg, databaseURL: `http://127.0.0.1:9000/?ns=${this.cfg.projectId}-default-rtdb` } : this.cfg);
      if (this.local) firebase.auth().useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
    }
    const auth = firebase.auth();
    // Identidad por pestaña: sobrevive a una recarga y permite probar con dos pestañas
    await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
    try { this.uid = (await auth.signInAnonymously()).user.uid; }
    catch (e) { throw Error(/operation-not-allowed|admin-restricted|configuration-not-found/.test(e.code) ? 'Falta activar el acceso anónimo en Firebase Authentication.' : 'No se pudo conectar. Revisa tu red.'); }
    this.db = firebase.database();
    this.db.ref('.info/serverTimeOffset').on('value', s => { this.skew = s.val() || 0; });
  },
  now() { return Date.now() + this.skew; },
  ref(p = '') { return this.db.ref(`rooms/${this.code}${p && '/' + p}`); },
  me(p) { return this.ref(`p/${this.uid}/${p}`); },
  get foe() { const r = this.room; return r && (this.host ? r.guest : r.host); },

  async create(theme) {
    await this.open(); const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    for (let i = 0; i < 4; i++) {
      this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => abc[b % abc.length]).join('');
      try { await this.ref().set({ created: firebase.database.ServerValue.TIMESTAMP, host: this.uid }); this.host = true; return this.enter(theme); }
      catch (e) { if (i === 3) { this.code = null; throw Error('No se pudo crear la sala. Inténtalo otra vez.'); } } // código ocupado: prueba otro
    }
  },
  async join(code, theme) {
    await this.open(); this.code = code; let r;
    try { r = (await this.ref().get()).val(); } catch { this.code = null; throw Error('Esa sala ya está completa.'); }
    if (!r) { this.code = null; throw Error('No existe ninguna sala con ese código.'); }
    this.host = r.host === this.uid;
    if (!this.host && r.guest !== this.uid) { try { await this.ref('guest').set(this.uid); } catch { this.code = null; throw Error('Esa sala ya está completa.'); } }
    return this.enter(theme);
  },
  enter(theme) {
    this.me('theme').set(theme); this.last = {};
    // Presencia: Firebase borra "online" solo si se corta la conexión, y se repone al volver
    this.link = this.db.ref('.info/connected'); this.link.on('value', s => { if (s.val()) { this.me('online').onDisconnect().remove(); this.me('online').set(true); } });
    this.watch = this.ref(); this.watch.on('value', s => { this.room = s.val(); this.on(this.room); }, () => this.on(null));
  },
  begin(n) { this.ref('round').set({ n, seed: Math.random() * 2 ** 31 | 0, at: Math.round(this.now()) + 4000 }).catch(() => {}); },
  // Solo la primera derrota cuenta: las reglas rechazan una segunda
  lose(uid = this.uid) { return this.ref('round/loser').set(uid).catch(() => {}); },
  again(n) { this.me('again').set(n); },
  theme(id) { if (this.code) this.me('theme').set(id); },
  live(o) { // envía solo lo que ha cambiado
    const d = {}; for (const k in o) if (this.last[k] !== o[k]) d[k] = this.last[k] = o[k];
    if (Object.keys(d).length) this.me('live').update(d).catch(() => {});
  },
  leave() {
    if (!this.code) return;
    this.watch?.off(); this.link?.off(); const f = this.foe, alone = !f || !this.room?.p?.[f]?.online;
    this.me('online').onDisconnect().cancel();
    (alone ? this.ref() : this.me('online')).remove().catch(() => {}); // el último en salir borra la sala
    this.code = this.room = null; this.on = () => {};
  },
};
