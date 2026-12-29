// Servidor local para `npm run dev`. Sin dependencias ni inicio de sesión: sirve public/ y pide
// la configuración y el SDK de Firebase a la web publicada, para que el duelo funcione también en local.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, 'public'), SITE = process.env.SITE || 'https://t-trix.web.app', LAN = process.argv.includes('--movil');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
let port = 5173;

const server = http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { return send(400, 'text/plain', 'URL no válida'); }
  if (url.startsWith('/__/firebase/')) {
    try { const r = await fetch(SITE + url, { signal: AbortSignal.timeout(8000) }); return send(r.status, r.headers.get('content-type') || 'text/plain', Buffer.from(await r.arrayBuffer())); }
    catch { return send(502, 'text/plain', 'Sin conexión con ' + SITE); }
  }
  const file = path.join(ROOT, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(ROOT + path.sep)) return send(403, 'text/plain', 'No permitido');
  fs.readFile(file, (e, data) => e ? send(404, 'text/plain', 'No existe') : send(200, TYPES[path.extname(file)] || 'application/octet-stream', data));
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && port < 5183) { console.log(`El puerto ${port} está ocupado; pruebo con el ${port + 1}.`); server.listen(++port, LAN ? '0.0.0.0' : 'localhost'); }
  else { console.error('No se pudo arrancar:', e.message); process.exit(1); }
});
server.on('listening', () => {
  console.log(`\n  TETRIX EN MARCHA\n\n  Ábrelo en:     http://localhost:${port}`);
  if (LAN) for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`  En el móvil:   http://${a.address}:${port}`);
  console.log('\n  Deja esta terminal abierta mientras juegas. Para parar: Ctrl + C\n');
  fetch(SITE + '/__/firebase/init.json', { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) throw 0; console.log('  Duelo online: disponible.\n'); })
    .catch(() => console.log(`  Duelo online: no disponible (no responde ${SITE}). Publica una vez con «npm run deploy».\n  El modo de un jugador funciona igual.\n`));
});
server.listen(port, LAN ? '0.0.0.0' : 'localhost');
