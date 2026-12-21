# SPEC 13 — BRICK BREAKER jugable en móvil con el mando virtual: evidencia

Verificado el 2026-12-21 con el build de producción (`npm run build && npx next start -p 3013`), Chromium 1243 vía `playwright-core`. Contextos táctiles con `isMobile`, `hasTouch`, `deviceScaleFactor: 3`; toques reales con CDP `Input.dispatchTouchEvent` (mantener botones del mando, arrastrar en el canvas, deslizar fuera del botón). Antes de cada captura: estilo sin animaciones ni transiciones, `document.fonts.ready` y `scrollTo(0, 0)`.

La posición de la pala se lee de los píxeles del canvas (`getImageData` en la fila lógica y = 567, la tramada más larga distinta del fondo) y se da en coordenadas lógicas (0–800, centro de la pala).

- Script: `verify.cjs` (Playwright, fuera del repo; no se versiona porque ESLint revisa todo el repo y el script usa `require`). Cada JSON de medidas lleva el resultado de uno de sus bloques.
- Medidas: [`measurements/`](measurements/) — `brick-breaker-results-layout.json` (390×844, 390×664, 360×640), `-touch.json` (juego táctil a 390×844), `-landscape.json` (844×390), `-desktop.json` (1440×900), `-reg.json` (regresiones).

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| [`player/mobile-390/brick-breaker-playing.png`](player/mobile-390/brick-breaker-playing.png) | 390×844: sin `Nav`, HUD 2×2 (PAUSA \| ◀ ARCADE VAULT / FIN \| SALIR), canvas 362×271,5, mando compacto a 16 px sin START/SELECT; ↑ ↓ A B atenuados. | OK |
| [`player/mobile-390/brick-breaker-paused.png`](player/mobile-390/brick-breaker-paused.png) | PAUSA → REANUDAR sin mover ningún botón (delta de cajas 0). | OK |
| [`player/mobile-390/brick-breaker-drag-left.png`](player/mobile-390/brick-breaker-drag-left.png) | Dedo arrastrado al 15 % del ancho: la pala queda bajo el dedo (x lógica 119,5 frente a 120 esperada). | OK |
| [`player/mobile-390/brick-breaker-drag-outside-left.png`](player/mobile-390/brick-breaker-drag-outside-left.png) | Dedo fuera del canvas (a la izquierda y sobre el mando): la pala sigue al dedo y se para en la pared izquierda. | OK |
| [`player/mobile-390/brick-breaker-hold-left-released.png`](player/mobile-390/brick-breaker-hold-left-released.png) | Tras mantener ← 1 s desde la pared derecha: la pala ha recorrido ≈ 405 px lógicos y ← ya no está encendido. | OK |
| [`player/mobile-390/brick-breaker-paused-holding-right.png`](player/mobile-390/brick-breaker-paused-holding-right.png) | En pausa con → mantenido (botón encendido): la pala no se mueve. | OK |
| [`player/mobile-390/brick-breaker-game-over.png`](player/mobile-390/brick-breaker-game-over.png) | Partida completa solo con táctil (pala aparcada con un toque en la pared): modal FIN DEL JUEGO con 30 puntos. | OK |
| [`player/mobile-390/brick-breaker-game-over-landscape.png`](player/mobile-390/brick-breaker-game-over-landscape.png) | Mismo modal tras girar a 844×390: no aparece "GIRA EL MÓVIL". | OK |
| [`player/mobile-390/brick-breaker-saved.png`](player/mobile-390/brick-breaker-saved.png) | GUARDAR con un toque: `av_scores` guarda `TACTIL` / 30 y aparece `.toast-saved` (con las animaciones desactivadas solo se ve su cursor). | OK |
| [`player/mobile-390x664/brick-breaker-playing.png`](player/mobile-390x664/brick-breaker-playing.png) | 390×664 (Safari con barra): igual que a 390×844; el mando acaba en y = 607,5. | OK |
| [`player/mobile-360/brick-breaker-playing.png`](player/mobile-360/brick-breaker-playing.png) | 360×640: canvas 332×249, mando acaba en y = 585, `scrollWidth` 360. | OK |
| [`player/mobile-844/brick-breaker-rotate-notice.png`](player/mobile-844/brick-breaker-rotate-notice.png) | 844×390 táctil: "GIRA EL MÓVIL / BRICK BREAKER SE JUEGA EN VERTICAL", juego en pausa (REANUDAR), `scrollWidth` 844, sin `Nav`. | OK |
| [`player/mobile-844/brick-breaker-back-portrait.png`](player/mobile-844/brick-breaker-back-portrait.png) | Vuelta a vertical: el aviso desaparece y el juego sigue en pausa hasta REANUDAR (comportamiento de SPEC 10). | OK |
| [`player/desktop-1440/brick-breaker-playing.png`](player/desktop-1440/brick-breaker-playing.png) | 1440×900: sin `Nav`, HUD completo con PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR; canvas 800×600; el mando empieza en y = 870. | OK |
| [`player/desktop-1440/brick-breaker-after-controls.png`](player/desktop-1440/brick-breaker-after-controls.png) | Tras ratón, flechas, P/Escape/START/PAUSA y clic mantenido en ←: la partida sigue normal. | OK |
| [`player/mobile-390/regression-neon-ascent.png`](player/mobile-390/regression-neon-ascent.png) | NEON ASCENT sin cambios: HUD con COLORES, mando compacto, sin `Nav`. | OK |
| [`player/mobile-390/regression-asteroids.png`](player/mobile-390/regression-asteroids.png) | METEOR STORM sin cambios: HUD 2×2, mando compacto. | OK |

## Criterios de aceptación

| Criterio | Medida | Veredicto |
| --- | --- | --- |
| Sin `.av-nav` en `/juegos/brick-breaker/jugar` (todos los viewports); sí en `/juegos/brick-breaker` | `nav: false` en 390, 390×664, 360, 844, 1440; `detailHasNav: true` | ✅ |
| HUD: PAUSA, REGRESAR ("ARCADE VAULT" ≤ 620 px), FIN, SALIR; sin COLORES | 4 botones en todos los viewports | ✅ |
| REGRESAR → `/`, SALIR → `/juegos/brick-breaker`, sin confirmación; al volver, partida nueva | `homeUrl` `/`, `exitUrl` `/juegos/brick-breaker`; al volver: sin modal, PAUSA | ✅ |
| CRT → mando = 16 px (±1) | `gapCrtPad` 16 en 390, 390×664, 360, 844 y 1440 | ✅ |
| 390×844: `scrollWidth` ≤ 390 | 390 | ✅ |
| 390×844: canvas ≥ 355 px y 4:3 | 362×271,5 (1,3333) | ✅ |
| 390×844: borde inferior del mando ≤ 844 | 607,5 | ✅ |
| 390×844: HUD 2×2, ≥ 44 px de alto, ≥ 8 px de separación | 174×44 cada uno; columnas 17/199 (8 px), filas 17/69 (8 px) | ✅ |
| PAUSA ↔ REANUDAR no mueve cajas | delta máximo 0 en los 4 botones | ✅ |
| Sin START/SELECT en compacto; ↑ ↓ A B con `aria-disabled="true"` | `startSelectVisible: false`; `dp-up/down`, `ab.a/b` = `"true"` | ✅ |
| 360×640: `scrollWidth` ≤ 360, canvas ≥ 325, mando ≤ 640 | 360; 332×249; 585 | ✅ |
| 844×390: "GIRA EL MÓVIL" y pausa; no con el modal abierto | aviso + REANUDAR; con el modal girado a 844×390: `notice: 0` | ✅ |
| 844×390: `scrollWidth` ≤ 844 | 844 | ✅ |
| 1440: canvas 800×600 | 800×600 | ✅ |
| 1440: mando en una fila, borde superior < 900 | top 870; cruceta, START/SELECT y A/B en la misma fila de la rejilla | ✅ |
| 1440: el ratón centra la pala; ← → la mueven; P, Escape, START y PAUSA pausan y reanudan | ratón 159,5/160 y 599,5/600; ← 400 ms −162, → 200 ms +81; las 4 entradas alternan PAUSA ↔ REANUDAR | ✅ |
| 1440: clic mantenido en ← mueve la pala; al soltar, para | 519,5 → 394,5 en 300 ms; 394,5 al soltar y 300 ms después | ✅ |
| Arrastre: pala bajo el dedo, error ≤ 2 % del ancho | errores 0,06 % en 4 posiciones | ✅ |
| Dedo fuera del canvas: la pala sigue (limitada a las paredes) | izquierda 40,5 (pared), derecha 759,5 (pared), debajo al 40 % → 320,5 (esperado 320) | ✅ |
| Durante el arrastre: `scrollY` 0, `scale` 1, sin selección | 0 / 1 / "" | ✅ |
| Mantener ← 1 s: ≈ 400 px lógicos o pared; al soltar se detiene | 405 px en 1017 ms; quieta al soltar y 400 ms después | ✅ |
| Deslizar fuera del botón y levantar fuera: la pala se detiene (pierde `.on`) | `.on` sigue mientras el dedo está fuera (captura), `false` al levantar; pala quieta | ✅ |
| En pausa, mantener ← no mueve; al reanudar con el dedo aún pulsado vuelve a moverse | quieta 231,5 en pausa; tras reanudar con → mantenido, 395,5 en 400 ms | ✅ (reanudado con P, ver Desviaciones) |
| Partida completa solo táctil hasta GAME OVER; GUARDAR y JUGAR DE NUEVO con toques | modal a los 7,7 s; `av_scores` guarda la puntuación; JUGAR DE NUEVO cierra el modal y recoloca la pala en el centro | ✅ |
| NEON ASCENT se juega igual (cruceta, A/B, START, COLORES); su canvas no recibe `padHeld` | Render y mando sin cambios; su código no se toca. Tras integrar SPEC 16 ya no existe la prop `padHeld` (los botones mantenidos van por `padBus.held()`, que NEON ASCENT no lee) | ✅ (la auditoría móvil del 2026-12-21 lo jugó con toques reales); partida completa en un móvil real pendiente |
| Los juegos sin spec móvil siguen con `Nav` y sin mando | `/juegos/falling-blocks/jugar` y `/juegos/snake/jugar`: `nav: true`, sin `.av-gamepad` | ✅ |
| `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` | 40 archivos / 431 tests; lint sin errores; tsc OK; build OK | ✅ |
| `docs/evidence/spec-13/README.md` con tabla de capturas | este archivo | ✅ |

## Desviaciones respecto al spec

1. **Piezas compartidas ya existentes (SPEC 11).** `PadHeld`, `padHeld?`, `EMPTY_PAD_HELD`, `setPadHeld`, `Gamepad.onRelease`, el estado `padHeld` de `ArcadePlayer` (con vaciado en `blur` / `visibilitychange` / reinicio), la docstring de `compact` y la regla CSS 2×2 del HUD de 4 botones ya los añadió SPEC 11. Este spec los reutiliza sin tocarlos: los pasos 1, 3, 4 y la parte CSS del paso 6 no cambian archivos compartidos.
2. **`padHeld` en pausa.** El spec pide que `ArcadePlayer` pase `EMPTY_PAD_HELD` con `paused || stopped`. El mecanismo de SPEC 11 pasa el estado real y es el canvas el que no avanza en pausa (el bucle está parado). El resultado es el mismo y está verificado: en pausa la pala no se mueve, y al reanudar con el botón aún pulsado vuelve a moverse.
3. **NEON ASCENT recibe `padHeld`.** Desde SPEC 11, `ArcadePlayer` pasa `padHeld` a cualquier canvas con `pad`. NEON ASCENT no lo lee, así que se comporta igual, pero el criterio "su canvas no recibe `padHeld`" no se cumple literalmente.
4. **Función pura nueva `engine/input.ts`.** El spec decía que `engine/` no cambia salvo los tests. Para probar la mezcla teclado + mando (OR) y la conversión del puntero sin DOM, se añadió `features/arcade/brick-breaker/engine/input.ts` (`brickBreakerInput`, `pointerToLogicalX`, con tests), siguiendo el patrón de `asteroids/engine/input.ts`. `state.ts` (el motor) no cambia.
5. **Reanudar con el dedo aún pulsado.** Chromium no genera `click` para un segundo toque (puntero no primario), así que en la prueba automática se reanuda con P (la misma acción `togglePause`) mientras el dedo mantiene →. En un móvil real, pulsar REANUDAR con otro dedo debe comprobarse a mano.
6. **Capturas "antes".** Las capturas `brick-breaker-before.png` y `brick-breaker-touch-drag-left.png` que cita el spec no están en este worktree; el estado previo queda descrito con sus medidas en el propio spec.

## Pendiente en un móvil real

- Partida completa en un teléfono (iOS Safari y Android Chrome): arrastre con el dedo, cruceta mantenida, multitoque (dedo en → y REANUDAR con otro dedo).
- Sonido en iOS (`HTMLAudioElement.play()` fuera de gesto): ver Riesgos del spec.
- Legibilidad de la pelota (≈ 7 px) a 362 px de ancho.
- Llamada entrante / cambio de app con un botón mantenido (la liberación por `blur` / `visibilitychange` está implementada en SPEC 11, pero no se puede reproducir aquí).
- NEON ASCENT jugado de nuevo a mano (cruceta, A/B, START, COLORES).

## Integración con SPEC 16 (`PadBus`)

Esta evidencia se capturó antes de rebasar sobre `main`, que ya traía SPEC 16: el reproductor pasa las pulsaciones por un `PadBus` fuera del estado de React en vez de la prop `padPresses`. Al rebasar, los botones mantenidos de SPEC 11 se movieron al mismo bus (`hold` / `releaseAll` / `held()`; ya no hay prop `padHeld`), y el canvas de este juego lee `padBus.read()` y `padBus.held()` en su bucle, así que mantener o soltar un botón tampoco vuelve a renderizar el reproductor. Se repitieron los scripts de Playwright contra la build integrada (SPECs 11–14 + 16, 2026-12-21) con los mismos resultados funcionales; solo cambian valores que dependen del azar (piezas, puntuación de la partida automática).
