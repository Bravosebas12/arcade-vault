# SPEC 11 — METEOR STORM jugable en móvil con el mando virtual: evidencia

Build de producción (`npm run build` + `npx next start -p 3011`), `playwright-core` 1.66 con Chromium 153, 2026-12-21. Móvil: contexto táctil (`isMobile`, `hasTouch`, DPR 3) con toques reales por CDP `Input.dispatchTouchEvent` (también multitáctil). El script de Playwright no se versiona (ESLint prohíbe sus `require()`; quedó fuera del repo) y todas las medidas en [`measurements/results.json`](measurements/results.json). Revisé cada captura a mano.

> La nave parpadea los primeros 3 s de cada vida (invencibilidad), así que las pruebas de controles empiezan a los 3,3 s.

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| [`mobile-390/playing.png`](player/mobile-390/playing.png) | 390×844 táctil: sin `.av-nav`, HUD 2×2 (PAUSA \| ◀ ARCADE VAULT / FIN \| SALIR), CRT con canvas de 362×271,5, mando compacto a 16 px | ✅ |
| [`mobile-390/rotate-before.png`](player/mobile-390/rotate-before.png) → [`rotate-left-held-450ms.png`](player/mobile-390/rotate-left-held-450ms.png) | Mantener ← 0,45 s: la nave pasa de apuntar arriba a apuntar a la izquierda (≈ 90°) | ✅ |
| [`mobile-390/rotate-after-release-400ms.png`](player/mobile-390/rotate-after-release-400ms.png) | 400 ms después de soltar: misma orientación (deja de girar) | ✅ |
| [`mobile-390/rotate-and-thrust.png`](player/mobile-390/rotate-and-thrust.png), [`rotate-and-thrust-canvas.png`](player/mobile-390/rotate-and-thrust-canvas.png) | ← y B con dos dedos: los dos botones con `.on`; la nave gira, enciende la llama y se desplaza | ✅ |
| [`mobile-390/fire-tap.png`](player/mobile-390/fire-tap.png) | Un toque en A: una bala delante de la nave | ✅ |
| [`mobile-390/blur-a.png`](player/mobile-390/blur-a.png) → [`blur-b.png`](player/mobile-390/blur-b.png) | `blur` de la ventana con ← pulsado: 400 ms después la nave tiene la misma orientación | ✅ |
| [`mobile-390/paused.png`](player/mobile-390/paused.png) | En pausa: REANUDAR en el sitio de PAUSA; FIN y SALIR no se mueven | ✅ |
| [`mobile-390/paused-pad-before.png`](player/mobile-390/paused-pad-before.png) = [`paused-pad-after.png`](player/mobile-390/paused-pad-after.png) | Mantener ← 0,4 s en pausa: el canvas es idéntico byte a byte. SCORE 70: los toques en A destruyeron asteroides | ✅ |
| [`mobile-390x664/playing.png`](player/mobile-390x664/playing.png) | 390×664 (Safari con barra): el mando acaba en y = 607,5 ≤ 664 | ✅ |
| [`mobile-360/playing.png`](player/mobile-360/playing.png) | 360×640: canvas de 332×249, mando hasta y = 585, `scrollWidth` 360 | ✅ |
| [`mobile-844/rotate-notice.png`](player/mobile-844/rotate-notice.png) | 844×390 táctil: "GIRA EL MÓVIL" / "METEOR STORM SE JUEGA EN VERTICAL", juego en pausa, `scrollWidth` 844 | ✅ |
| [`mobile-844/back-portrait.png`](player/mobile-844/back-portrait.png) | De vuelta en vertical: sin aviso y sigue en pausa (REANUDAR) | ✅ |
| [`desktop-1440/playing.png`](player/desktop-1440/playing.png) | 1440×900: sin `.av-nav`; HUD con datos y PAUSA, ◀ REGRESAR AL ARCADE VAULT, FIN, SALIR (sin COLORES); CRT 800×600 entero (borde inferior en 854); el mando empieza en y = 870 | ✅ |
| [`desktop-1440/keyboard-before.png`](player/desktop-1440/keyboard-before.png) → [`keyboard-left-450ms.png`](player/desktop-1440/keyboard-left-450ms.png) | Teclado: mantener ← gira la nave como antes; `scrollY` 0 | ✅ |
| [`desktop-1440/mouse-left-held.png`](player/desktop-1440/mouse-left-held.png) | Ratón manteniendo ← del mando (tras desplazar hasta él): `.on` y la nave gira | ✅ |
| [`mobile-390/regression-neon-ascent.png`](player/mobile-390/regression-neon-ascent.png), [`regression-circuit-cross.png`](player/mobile-390/regression-circuit-cross.png) | NEON ASCENT y CIRCUIT CROSS: igual que antes (HUD de 5 botones con COLORES, mando) | ✅ |

## Medidas (objetivos del spec)

| Viewport | Canvas | Mando (top → bottom) | CRT → mando | `scrollWidth` | Objetivo |
| --- | --- | --- | --- | --- | --- |
| 390×844 | 362 × 271,5 | 429,5 → 607,5 | 16 px | 390 | ✅ (previsto: 362 × 271,5, ≈ 606) |
| 390×664 | 362 × 271,5 | 429,5 → 607,5 | 16 px | 390 | ✅ mando ≤ 664 |
| 360×640 | 332 × 249 | 407 → 585 | 16 px | 360 | ✅ (previsto 332 × 249, ≈ 583) |
| 844×390 | — (aviso) | — | — | 844 | ✅ |
| 1440×900 | 800 × 600 | 870 → 1215 (bajo el pliegue, aceptado) | — | 1440 | ✅ |

Botones del HUD compacto: 174 × 44 px (159 × 44 a 360 px), 8 px de separación y letra de 10 px. Tras 10 toques en A, 4 en el canvas y un doble toque en cada uno: `scrollY` 0, `visualViewport.scale` 1 y la selección vacía. El `<canvas>` tiene `touch-action: none` y `user-select: none`.

## Criterios de aceptación

| Criterio | Veredicto |
| --- | --- |
| Tests nuevos (`pad-presses`, `asteroids/engine/input`, `arena-fit`, `immersive-paths`); `state.test.ts` sin cambios | ✅ 422 tests |
| `lint`, `tsc --noEmit`, `build`; `/juegos/asteroids/jugar` sigue estática (○) | ✅ |
| ← / → mantenidos giran (≈ 90° en 0,45 s) y paran al soltar | ✅ |
| B / ↑ mantenidos aceleran (llama) | ✅ (B; ↑ cubierto por el test de `asteroidsInput`) |
| ← + B a la vez, los dos con `.on` | ✅ |
| A: un disparo por toque; mantener no hace ráfaga; 5 toques en 1 s → 5 balas | ✅ un toque = una bala; la ráfaga y el enfriamiento de 0,2 s, cubiertos por los tests del motor |
| Destruir un asteroide con el mando sube SCORE | ✅ (SCORE 70 tras tocar A) |
| Deslizar fuera de ← y levantar quita `.on` | ✅ |
| `blur` con ← pulsado para el giro | ✅ |
| ↓ y SELECT atenuados con `aria-disabled` | ✅ |
| START / PAUSA pausan; en pausa el mando no mueve nada | ✅ |
| HUD 2×2, ≥ 44 px, 8 px, 10 px; FIN/SALIR fijos al pausar | ✅ |
| 390×664, 360×640, 844×390, 1440×900 | ✅ |
| Sin zoom, scroll ni selección tras toques y dobles toques | ✅ |
| REGRESAR AL ARCADE VAULT → `/`, SALIR → `/juegos/asteroids` | ✅ |
| Teclado como en SPEC 05; NEON ASCENT y CIRCUIT CROSS sin cambios | ✅ |
| Sin migraciones; la fila `games` de `asteroids` no cambia | ✅ |
| **Partida completa en un móvil real** (nivel 1, GAME OVER, GUARDAR, Salón) | ⏳ pendiente: no se puede hacer aquí; capturas en `real-device/` cuando se haga |

## Desviaciones del spec

- **`arena-fit.test.ts`, caso 292×568:** el spec preveía 285,33 × 214, pero ese cálculo olvidaba el alto mínimo de 240 px de `fitArenaScreen` (568 − 354 = 214 < 240). Con la fórmula real el ajuste por alto da 320 px de ancho y limita el ancho disponible: **292 × 219**. El test usa ese valor; la fórmula no cambia.
- **Mando en escritorio:** como aceptó SPEC 10, el mando empieza dentro de la pantalla (y = 870) y su cuerpo queda bajo el pliegue; para la prueba con ratón se desplaza la página hasta el mando.

## Integración con SPEC 16 (`PadBus`)

Esta evidencia se capturó antes de rebasar sobre `main`, que ya traía SPEC 16: el reproductor pasa las pulsaciones por un `PadBus` fuera del estado de React en vez de la prop `padPresses`. Al rebasar, los botones mantenidos de SPEC 11 se movieron al mismo bus (`hold` / `releaseAll` / `held()`; ya no hay prop `padHeld`), y el canvas de este juego lee `padBus.read()` y `padBus.held()` en su bucle, así que mantener o soltar un botón tampoco vuelve a renderizar el reproductor. Se repitieron los scripts de Playwright contra la build integrada (SPECs 11–14 + 16, 2026-12-21) con los mismos resultados funcionales; solo cambian valores que dependen del azar (piezas, puntuación de la partida automática).
