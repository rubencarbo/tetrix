// `npm run deploy`: instala lo necesario, inicia sesión, publica en t-trix y comprueba que todo funciona.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const PROJECT = 't-trix', BIN = process.env.FIREBASE_BIN || path.join(__dirname, 'node_modules/firebase-tools/lib/bin/firebase.js');
const only = process.argv[2] || 'hosting,database';
const stop = m => { console.error(`\n  ✖ ${m}\n`); process.exit(1); };
const run = (cmd, args, opt = {}) => spawnSync(cmd, args, { stdio: 'inherit', cwd: __dirname, ...opt }).status === 0;
const firebase = (...a) => run(process.execPath, [BIN, ...a]);

(async () => {
  if (+process.versions.node.split('.')[0] < 20) stop(`Tienes Node ${process.versions.node}. Instala la versión 20 o superior desde https://nodejs.org`);
  if (!fs.existsSync(BIN)) { console.log('\n  1/4  Instalando herramientas (solo la primera vez, tarda un poco)…\n'); if (!run('npm install --no-audit --no-fund', [], { shell: true })) stop('Falló la instalación. Revisa tu conexión y repite el comando.'); }
  console.log('\n  2/4  Cuenta de Google (si se abre el navegador, elige la cuenta dueña de t-trix)…\n');
  if (!firebase('login')) stop('No se pudo iniciar sesión.');
  console.log(`\n  3/4  Publicando en ${PROJECT}…\n`);
  if (!firebase('deploy', '--only', only, '--project', PROJECT)) stop('Firebase rechazó la publicación. El motivo está justo encima. Si la cuenta no es la correcta: npm run login -- --reauth');
  console.log('\n  4/4  Comprobando la web publicada…\n');
  if (!await require('./comprobar.js')()) process.exit(1);
})();
