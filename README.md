# Tetrix 3D

Juego de bloques para móvil hecho con Three.js, con 10 mundos visuales. Sin compilación: sirve la carpeta y abre `index.html`.

- `js/game.js`: reglas (tablero, giros SRS, puntuación) y el jugador automático de la portada
- `js/themes.js`: los 10 mundos; para añadir otro, agrega un objeto a `THEMES` y su miniatura en `thumbs/`
- `js/kit.js`: shaders, geometrías, texturas y posprocesado
- `js/view.js`: dibujo de la partida, encuadre, animaciones y partículas
- `js/songs.js`: las 10 partituras originales
- `js/audio.js`: sintetizador, música adaptativa y efectos de cada mundo
- `js/net.js`: duelo online (salas, presencia y mensajes en Firebase Realtime Database)
- `js/main.js`: interfaz, gestos y teclado

Three.js se carga desde jsDelivr (0.160.0).

## Publicar en Firebase

El proyecto es `t-trix` (`.firebaserc`).

1. En la [consola de Firebase](https://console.firebase.google.com): crea el proyecto, registra una **app web**, crea una **Realtime Database** (en modo bloqueado) y activa **Authentication > Anónimo**.
2. En esta carpeta:

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting,database
```

No hay que copiar `firebaseConfig`: Firebase Hosting la sirve en `/__/firebase/init.json`. Fuera de Firebase Hosting, el botón «Dos jugadores» no aparece.

## Pruebas del duelo

`tests/duel.js` juega un duelo con dos navegadores contra los emuladores. Con `npx firebase-tools emulators:start --only auth,database --project demo-tetrix` y la carpeta servida en el puerto 8123:

```bash
FIREBASE_DIR=node_modules/firebase THREE_JS=ruta/three.min.js node tests/duel.js
```

Necesita `playwright` y `firebase@10.14.1`. Con `CASE=offline` prueba la desconexión del rival.
