// `npm run comprobar`: prueba la web publicada igual que lo haría un jugador.
// Crea un usuario anónimo y una sala de prueba, y borra los dos al terminar.
const SITE = process.env.SITE || 'https://t-trix.web.app', AUTH = process.env.AUTH || 'https://identitytoolkit.googleapis.com';
const DB = process.env.DB || 'https://t-trix-default-rtdb.europe-west1.firebasedatabase.app';
const get = (url, opt = {}) => fetch(url, { signal: AbortSignal.timeout(15000), ...opt });
const send = (method, url, body) => get(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

module.exports = async function check() {
  let user, room, key; const api = a => `${AUTH}/v1/accounts:${a}?key=${key}`, db = (p, t) => { const u = new URL(DB); u.pathname = `/${p}.json`; u.searchParams.set('auth', t); return u; };
  const steps = [
    ['Web publicada', 'La web no responde todavía. Espera un minuto y ejecuta: npm run comprobar', async () => { const r = await get(SITE + '/'); return r.ok && /Tetrix/.test(await r.text()); }],
    ['Conexión con Firebase', 'Falta registrar una app web: consola de Firebase > Configuración del proyecto > Tus apps > icono </>. Luego repite: npm run deploy', async () => { const r = await get(SITE + '/__/firebase/init.json'); key = r.ok && (await r.json()).apiKey; return !!key && (await get(SITE + '/__/firebase/10.14.1/firebase-database-compat.js')).ok; }],
    ['Acceso anónimo', 'Actívalo en la consola de Firebase: Authentication > Método de acceso > Anónimo. Luego ejecuta: npm run comprobar', async () => { const r = await send('POST', api('signUp'), { returnSecureToken: true }); user = r.ok && await r.json(); return !!user; }],
    ['Salas del duelo', 'La base de datos no acepta salas. Repite: npm run deploy', async () => {
      const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; room = 'rooms/' + Array.from({ length: 5 }, () => abc[Math.random() * abc.length | 0]).join('');
      return (await send('PUT', db(room, user.idToken), { created: { '.sv': 'timestamp' }, host: user.localId })).ok;
    }],
    ['Base de datos protegida', 'Las reglas de seguridad no están puestas. Repite: npm run deploy', async () => !(await get(db('rooms', user.idToken))).ok],
  ];
  let ok = true;
  for (const [name, help, test] of steps) {
    let good = false, why = ''; try { good = await test(); } catch (e) { why = ` (${e.cause?.code || e.message})`; }
    console.log(`  ${good ? '✔' : '✖'} ${name}${good ? '' : why + '\n      → ' + help}`); if (!good) { ok = false; break; }
  }
  if (user) { try { if (room) await get(db(room, user.idToken), { method: 'DELETE' }); await send('POST', api('delete'), { idToken: user.idToken }); } catch {} }
  console.log(ok ? `\n  TODO LISTO. Juega aquí: ${SITE}\n` : '\n  Falta el paso indicado arriba.\n'); return ok;
};
if (require.main === module) module.exports().then(ok => process.exit(ok ? 0 : 1));
