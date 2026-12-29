# Tetrix 3D

Juego de bloques para móvil hecho con Three.js, con 10 mundos visuales. Sin compilación.

- `public/js/game.js`: reglas (tablero, giros SRS, puntuación) y el jugador automático de la portada
- `public/js/themes.js`: los 10 mundos; para añadir otro, agrega un objeto a `THEMES` y su miniatura en `public/thumbs/`
- `public/js/kit.js`: shaders, geometrías, texturas y posprocesado
- `public/js/view.js`: dibujo de la partida, encuadre, animaciones y partículas
- `public/js/songs.js`: las 10 partituras originales
- `public/js/audio.js`: sintetizador, música adaptativa y efectos de cada mundo
- `public/js/net.js`: duelo online (salas, presencia y mensajes en Firebase Realtime Database)
- `public/js/main.js`: interfaz, gestos y teclado

Three.js se carga desde jsDelivr (0.160.0).

## Trabajar en local

Necesitas [Node.js](https://nodejs.org) 20 o superior. En la terminal de VS Code, dentro de la carpeta:

```bash
npm install
npm run dev
```

Abre <http://localhost:5173>. La terminal se queda ocupada mientras el servidor funciona; se para con `Ctrl + C`. No hay compilación: guarda un archivo y recarga.

Para publicar, inicia sesión una vez con `npm run login`.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Juego en local, con la base de datos real de `t-trix` |
| `npm run dev:movil` | Igual, pero accesible desde un móvil en la misma wifi (`http://IP-del-ordenador:5173`) |
| `npm run emuladores` | Todo en local, sin tocar la base real, en el puerto 5050 (requiere Java) |
| `npm run deploy` | Publica la web (solo la carpeta `public`) y las reglas de la base de datos |
| `npm run deploy:web` | Publica solo la web |
| `npm run deploy:reglas` | Publica solo las reglas |

El duelo necesita que las reglas estén publicadas y el acceso anónimo activado en Firebase Authentication.

## Pruebas del duelo

`tests/duel.js` juega un duelo con dos navegadores contra los emuladores. Con `npx firebase-tools emulators:start --only auth,database --project demo-tetrix` y la carpeta `public` servida en el puerto 8123:

```bash
FIREBASE_DIR=node_modules/firebase THREE_JS=ruta/three.min.js node tests/duel.js
```

Necesita `playwright` y `firebase@10.14.1`. Con `CASE=offline` prueba la desconexión del rival.
