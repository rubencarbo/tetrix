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

## Publicar

Necesitas [Node.js](https://nodejs.org) 20 o superior. En la terminal, dentro de esta carpeta:

```bash
npm run deploy
```

Instala lo que falte, pide tu cuenta de Google la primera vez, publica en `t-trix` y comprueba que la web y el duelo funcionan. Si falta algo en Firebase, dice qué es y dónde activarlo.

## Otros comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Juego en local, en <http://localhost:5173>. La terminal queda ocupada; se para con `Ctrl + C` |
| `npm run dev:movil` | Igual, accesible desde un móvil en la misma wifi |
| `npm run comprobar` | Revisa la web ya publicada |
| `npm run deploy:web` / `deploy:reglas` | Publica solo la web o solo las reglas |
| `npm run emuladores` | Todo en local sin tocar la base real, en el puerto 5050 (requiere `npm install` y Java) |

## Pruebas del duelo

`tests/duel.js` juega un duelo con dos navegadores contra los emuladores. Con `npx firebase-tools emulators:start --only auth,database --project demo-tetrix` y la carpeta `public` servida en el puerto 8123:

```bash
FIREBASE_DIR=node_modules/firebase THREE_JS=ruta/three.min.js node tests/duel.js
```

Necesita `playwright` y `firebase@10.14.1`. Con `CASE=offline` prueba la desconexión del rival.
