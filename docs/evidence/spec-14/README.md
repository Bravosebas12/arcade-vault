# SPEC 14 — NEON SNAKE con el mando virtual: evidencia

Verificado el 2026-12-21 sobre el build de producción (`npm run build` + `npx next start -p 3014`) con Playwright (Chromium 1243, headless). Móvil emulado con `isMobile`, `hasTouch`, `deviceScaleFactor: 3` y toques reales por CDP `Input.dispatchTouchEvent`; Chromium lanzado con `--autoplay-policy=user-gesture-required`. Antes de cada captura: estilo sin animaciones ni transiciones, `document.fonts.ready` y `scrollTo(0, 0)`.

La posición de la serpiente se leyó de los píxeles del canvas (`getImageData` sobre el tablero lógico de 672×520: la celda con el color de la cabeza `#b6ffd9`), así que "gira" se comprueba con el recorrido real de la cabeza, no solo con capturas. Los sonidos se comprobaron con un espía de `AudioContext` que anota cada `frequency.setValueAtTime`: comer 660 Hz, bonus 784 + 1046, morir 300, mapa 523/659/784/1046.

Medidas completas en `measurements/` (`mobile-390-flow.json`, `other-viewports.json` y `rechecks.json`).

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| `player/mobile-390/snake-playing.png` | 390×844 táctil: sin barra, HUD 2×2 (PAUSA, ◀ ARCADE VAULT, FIN, SALIR), CRT 362×280, mando debajo a 16 px. A y B atenuados | OK |
| `player/mobile-390/snake-canvas-hud.png` | HUD del canvas a 362 px: "000000 · MAPA 1 · 🍎0/10 · VIDAS ■■■", sin solaparse (10 px CSS) | OK |
| `player/mobile-390/snake-turn-up-left-same-frame.png` | Tras ↑ y ← con dos dedos en el **mismo** evento táctil (yendo a la derecha): la serpiente sube una celda y gira a la izquierda | OK |
| `player/mobile-390/snake-paused.png` | PAUSA → REANUDAR en el mismo sitio; "EN PAUSA"; el tablero no avanza | OK |
| `player/mobile-390/snake-map3-reached.png` | Partida jugada solo con la cruceta (57 toques, 41,5 s) hasta el MAPA 3 | OK |
| `player/mobile-390/snake-game-over-modal.png` | Tras perder las 3 vidas: GAME OVER y el modal (400 puntos) | OK |
| `player/mobile-390/snake-back-from-home.png` | REGRESAR AL ARCADE VAULT → Home y atrás: partida nueva (MAPA 1, 0 puntos, 3 vidas) | OK |
| `player/mobile-390x660/snake-playing.png` | 390×660 (Safari con barra): todo cabe, `scrollHeight` 660 | OK |
| `player/mobile-360/snake-playing.png`, `snake-canvas-hud.png` | 360×640: pantalla 332×257, celda 11,86 px, mando termina en 593, sin desbordes | OK |
| `player/landscape-844/snake-rotate-notice.png` | 844×390 táctil: "GIRA EL MÓVIL / NEON SNAKE SE JUEGA EN VERTICAL", el juego queda en pausa | OK |
| `player/tablet-1024/snake-playing.png`, `snake-scrolled-pad.png` | 1024×768 táctil: diseño de escritorio sin barra, sin aviso, canvas 605×468 (celda 21,6). El mando queda bajo el pliegue: tras desplazar, ↑ gira | OK (como en el spec: en escritorio manda la proporción) |
| `player/desktop-1440/snake-playing.png` | 1440×900: canvas 672×520, CRT entero (borde inferior en 774), HUD de escritorio con los 4 botones, "PUNTOS 000000" y "MAPA 1 · ARENA" | OK |
| `player/desktop-1440/snake-paused-keyboard.png` | Pausa con P en escritorio | OK |
| `player/mobile-390/regression-neon-ascent.png`, `regression-asteroids.png`, `regression-circuit-cross.png` | Los otros juegos inmersivos siguen igual a 390×844 (sin barra, con mando, `scrollWidth` 390) | OK |

## Criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| lint, `tsc --noEmit`, tests y build sin errores; tests de `snake/engine` sin cambios | OK: 448 tests (42 archivos); `state`, `maps` y `sprites` tests intactos |
| `features/arcade/snake/` no importa otro juego | OK (`snake-audio.ts` propio) |
| Sin barra en `/juegos/snake/jugar`; con barra en `/juegos/snake` | OK (`nav: false` en todos los viewports; detalle `nav: 1`) |
| HUD: PAUSA, REGRESAR AL ARCADE VAULT (con SVG), FIN, SALIR, sin COLORES; REGRESAR → Home y al volver partida nueva | OK |
| Mando a 16 px; ↑↓←→ giran con las reglas del teclado; A, B, SELECT atenuados; START pausa | OK: `gapCrtPad` 16; ↑, ↓, ← y → giran; A/B `aria-disabled` y opacidad 0,35 sin efecto; SELECT atenuado. START no está visible en compacto (lo sustituye PAUSA del HUD, como en NEON ASCENT); en escritorio START llama a la misma acción `togglePause` del contenedor |
| ↑ + ← muy seguido (yendo a la derecha) sube y luego gira a la izquierda | OK, con los dos dedos en el **mismo** evento (mismo fotograma), el caso más difícil |
| Partida entera solo con el mando (≥ 2 mapas, 3 vidas, GAME OVER, GUARDAR, JUGAR DE NUEVO) | OK emulado con toques: llega al MAPA 3, pierde 3 vidas, GUARDAR escribe `av_scores` (400) y JUGAR DE NUEVO empieza en MAPA 1 |
| Pulsaciones en "MAPA N", tras perder una vida o en pausa no giran al seguir | OK: en pausa probado en Playwright (↑ y ← en pausa → sigue recto al reanudar); "MAPA N" y `dying` cubiertos por tests (`snakeTurns` … "is lost outside 'playing'") |
| Con solo el mando suenan comer, bonus, morir y mapa (Chromium) | OK en Chromium: en una página donde solo se usó la cruceta, 1 `AudioContext` en estado `running` y las 4 familias de frecuencias. **iPhone real: pendiente** |
| Teclado sin cambios (flechas, WASD, P, Escape) | OK en 1440: ↑ sube, A gira a la izquierda, P congela, Escape reanuda; el clic de ratón en la cruceta también gira |
| 390×844: pantalla 362×280, celda ≥ 12,5, `scrollWidth` ≤ 390, `scrollHeight` ≤ 844 | OK: 362×280,1, celda 12,93, 390 / 844. HUD 8–122, CRT 130–422, mando 438–616 (igual que la tabla del spec) |
| 390×660 cabe sin desplazar | OK (`scrollHeight` 660). También 390×664 |
| 360×640: pantalla ≥ 330, celda ≥ 11,5, `scrollHeight` ≤ 640 | OK: 332, 11,86, 640 |
| Texto del HUD del canvas ≥ 10 px CSS a 360 y 390, sin pisarse | OK: letra 18,56 (362 px) y 20,24 (332 px) = 10 px CSS; capturas sin solapes |
| HUD compacto 2×2, ≥ 44 px, ≥ 8 px de separación; PAUSA ↔ REANUDAR no mueve botones | OK: 4 × 174×44, separación 8 px; posiciones idénticas en pausa |
| Tocar canvas o mando no hace zoom, ni desplaza, ni selecciona | OK: tras toques y dobles toques `scrollY` 0, `visualViewport.scale` 1, selección vacía; canvas `touch-action: none`, `user-select: none` |
| 844×390 táctil: aviso + pausa, `scrollWidth` ≤ 844; con el modal no aparece; 1024×768 sin aviso | OK: aviso, REANUDAR, el canvas no cambia en 800 ms, `scrollWidth` 844. Con el modal abierto y la orientación emulada a horizontal (`Emulation.setDeviceMetricsOverride`, `landscape-primary`) no aparece. 1024×768: sin aviso |
| 1440×900: canvas 672×520, CRT entero, mando en una fila, leyenda | OK: cruceta, START/SELECT y A/B en una fila; leyenda "FLECHAS / WASD GIRAR · P PAUSA" |
| Los otros juegos se ven y juegan igual | OK: no cambia ningún archivo compartido en tiempo de ejecución (solo un comentario en `ArcadePlayer`); NEON ASCENT, METEOR STORM y CIRCUIT CROSS renderizan igual; FALLING BLOCKS y BRICK BREAKER siguen con barra y sin mando (sus specs 12/13 van en paralelo) |
| Sin cambios en Supabase | OK: sin migración, `database.types.ts` intacto |
| Deslizar ≥ 24 px gira; trazo en "L" da 2 giros; un toque no hace nada | OK: deslizar 30 px arriba sube; trazo arriba + izquierda sube y luego gira a la izquierda; un toque sin moverse sigue recto |

## Desviaciones del spec

1. **Mecanismo compartido de SPEC 11 reutilizado.** El spec se escribió antes de SPEC 11. `padHeld` llega al canvas (lo pasa `ArcadePlayer` con `pad`), pero NEON SNAKE lo ignora: una pulsación = un giro, como dice el spec. La rejilla 2×2 de 4 botones ya estaba en `globals.css` (SPEC 11), así que **`globals.css` no cambia**.
2. **Orden de acortado del HUD del canvas.** El spec dice: primero "PUNTOS", después el nombre del mapa. Se hace al revés (primero el nombre del mapa, que ya lo hacía el juego, y "PUNTOS" solo cuando ni con "MAPA N" cabe). Así se cumple "PUNTOS solo se quita cuando no cabe". En 332 y 362 px desaparecen los dos, igual que en el spec. En anchos intermedios (≈ 450–600 px) se ve "PUNTOS 000120 · MAPA 1" en vez de "000120 · MAPA 1 · ARENA".
3. **Red de seguridad del HUD.** Si incluso los textos más cortos no caben (canvas por debajo de ≈ 292 px con un mapa de dos cifras, es decir, teléfonos de menos de 320 px), `snakeHudLayout` reduce la letra lo justo para que quepa. Entre los 280 y 292 px el texto queda algo por debajo de 10 px CSS. No afecta a 360 ni a 390.
4. **Hueco "VIDAS" ↔ cuadrados.** El ancho de las vidas pasa de `3 × (caja + hueco)` a `3 × caja + 2 × hueco`, para que la estimación del ancho cuadre con lo que se pinta. En escritorio la etiqueta queda ≈ 4 px más cerca de los cuadrados.
5. **Tope de "PUNTOS" en `render.ts`.** `fitFont` del marcador pasa de `W × 0,32` a `W / 2`: ahora `hud-layout` evita los solapes, y el tope antiguo encogía "PUNTOS 000000" a escalas de 1,7 a 1,85.
6. **`pendingHeading`.** Toma el último de `[dir, ...queue, ...giros de teclado]` tal cual dice el spec, aunque `queueTurn` vaya a descartar alguno de esos giros de teclado. Solo se nota si teclado y mando se usan en el mismo fotograma.
7. **`snakeTurns`** (nueva, en `engine/input.ts`) junta los giros de teclado y deslizar con los del mando ordenados por `padTurns`. La usa `SnakeCanvas` y tiene tests.
8. **`CLAUDE.md` no se toca** (paso 6 del plan): lo consolida el coordinador.
9. **Módulo de audio compartido (pregunta 5):** METEOR STORM (SPEC 11) no tiene audio, así que `snake-audio.ts` queda local, como recomienda el spec.

## Pendiente en un dispositivo real

- iPhone (Safari) y Android: jugar ≥ 2 mapas solo con la cruceta **y con sonido** (comprueba que `pad.onGesture` desbloquea el `AudioContext` en iOS).
- Latencia del mando en el mapa 5 o superior (14 a 16 celdas por segundo): que los giros no lleguen tarde con el búfer de 2.
- Deslizar desde el borde de la pantalla en iOS ("atrás" del sistema) y la sensación del umbral de 24 px.
- Girar el móvil de verdad (no emulado) con el modal abierto y en plena partida.

## Integración con SPEC 16 (`PadBus`)

Esta evidencia se capturó antes de rebasar sobre `main`, que ya traía SPEC 16: el reproductor pasa las pulsaciones por un `PadBus` fuera del estado de React en vez de la prop `padPresses`. Al rebasar, los botones mantenidos de SPEC 11 se movieron al mismo bus (`hold` / `releaseAll` / `held()`; ya no hay prop `padHeld`), y el canvas de NEON SNAKE lee `padBus.read()` en su bucle (cada pulsación es un giro; no usa los botones mantenidos), así que el mando no vuelve a renderizar el reproductor. Se repitieron los scripts de Playwright contra la build integrada (SPECs 11–14 + 16, 2026-12-21) con los mismos resultados funcionales; solo cambian valores que dependen del azar (piezas, puntuación de la partida automática).
