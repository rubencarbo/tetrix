# Tetrix 3D

Juego de bloques para móvil hecho con Three.js, con 10 mundos visuales. Sin compilación: sirve la carpeta y abre `index.html`.

- `js/game.js`: reglas (tablero, giros SRS, puntuación) y el jugador automático de la portada
- `js/themes.js`: los 10 mundos; para añadir otro, agrega un objeto a `THEMES` y su miniatura en `thumbs/`
- `js/kit.js`: shaders, geometrías, texturas y posprocesado
- `js/view.js`: dibujo de la partida, encuadre, animaciones y partículas
- `js/main.js`: interfaz, gestos y teclado

Three.js se carga desde jsDelivr (0.160.0).
