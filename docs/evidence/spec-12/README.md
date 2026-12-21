# SPEC 12 — FALLING BLOCKS con el mando virtual: evidencia

Verificado el 2026-12-21 sobre el build de producción (`npm run build` + `npx next start -p 3012`), sin Supabase (las puntuaciones van a `av_scores`), con `playwright-core` y Chromium 1243. En móvil, el contexto usa `isMobile`, `hasTouch` y `deviceScaleFactor: 3`, y los toques son reales (CDP `Input.dispatchTouchEvent`, varios dedos a la vez). Antes de cada captura se desactivan las animaciones, se espera `document.fonts.ready` y se hace `scrollTo(0, 0)`. Las posiciones de las piezas se leen de los píxeles del canvas (casillas de 30 px lógicos), así que "una casilla" o "hasta la pared" son medidas, no impresiones visuales.

Las medidas en bruto están en `measurements/falling-blocks-results.json` (pasada completa) y `measurements/falling-blocks-results-desktop-rerun.json` (escritorio repetido con una pieza no simétrica: en la primera pasada salió una O y la rotación con teclado no se veía).

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| `player/mobile-390/falling-blocks-playing.png` | 390×844: sin barra de navegación; HUD 2×2 (PAUSA, ARCADE VAULT / FIN, SALIR) en y = 8; pantalla de 343×490; mando compacto a 16 px, termina en y = 826; columna CONTROLS con los botones del mando | OK |
| `player/mobile-390/falling-blocks-tap-left.png` | Tras un toque en ←: la pieza se movió exactamente 1 casilla (columna 3 → 2) | OK |
| `player/mobile-390/falling-blocks-hold-left-1s.png` | ← mantenido 1 s: pieza en la pared izquierda, botón marcado `.on` | OK |
| `player/mobile-390/falling-blocks-hold-right-1s.png` | → mantenido 1 s: pieza en la pared derecha | OK |
| `player/mobile-390/falling-blocks-hold-down-300ms.png` | ↓ mantenido 0,3 s: 6 filas abajo y 6 puntos | OK |
| `player/mobile-390/falling-blocks-hold-down-after-lock.png` | ↓ sigue pulsado tras fijarse la pieza: la nueva se queda arriba (fila 2 durante 0,7 s más, sin puntos) | OK |
| `player/mobile-390/falling-blocks-hold-a-rotated-once.png` | A mantenido 1 s: una sola rotación (forma constante en 10 muestras) | OK |
| `player/mobile-390/falling-blocks-hold-b-1s.png` | B mantenido 1 s: una sola caída (4 casillas fijadas, la puntuación no cambia después) | OK |
| `player/mobile-390/falling-blocks-hold-left-tap-a.png` | ← mantenido + toque en A con otro dedo: la pieza rota y sigue hasta la pared; ← sigue `.on` y A ya no | OK |
| `player/mobile-390/falling-blocks-paused.png` | PAUSA: REANUDAR en el mismo sitio, "EN PAUSA" sobre el CRT y "PAUSA" en el tablero | OK |
| `player/mobile-390/falling-blocks-full-game-line-cleared.png` | Partida solo con toques: primera línea completada (LINES 1) | OK |
| `player/mobile-390/falling-blocks-full-game-over-modal.png` | La misma partida termina en GAME OVER (786 en la pasada final) con el modal | OK |
| `player/mobile-390/falling-blocks-full-game-saved.png` | Nombre escrito (TOUCH12) y GUARDAR pulsado con toque: "PUNTUACIÓN GUARDADA" | OK |
| `player/mobile-390/falling-blocks-full-game-salon.png` | Salón, pestaña FALLING BLOCKS: "TU MEJOR MARCA" TOUCH12 · 786 | OK (ver hallazgo 2) |
| `player/mobile-390/falling-blocks-regression-neon-ascent.png` | NEON ASCENT conserva su HUD de 5 botones y su mando | OK |
| `player/mobile-390/falling-blocks-regression-asteroids.png` | METEOR STORM (SPEC 11) sigue igual | OK |
| `player/mobile-390/falling-blocks-regression-circuit-cross.png` | CIRCUIT CROSS sigue igual | OK |
| `player/mobile-390x664/falling-blocks-playing.png` | 390×664 (Safari con barra): pantalla de 217×310, mando termina en 646 | OK |
| `player/mobile-360/falling-blocks-playing.png` | 360×640: pantalla de 200×286, mando termina en 622; `scrollWidth` 360; CONTROLS con letra igualada | OK |
| `player/mobile-844/falling-blocks-rotate-notice.png` | 844×390 táctil: "GIRA EL MÓVIL" / "FALLING BLOCKS SE JUEGA EN VERTICAL" y el juego en pausa (REANUDAR) | OK |
| `player/mobile-844/falling-blocks-back-portrait.png` | De vuelta a vertical: sin aviso y sigue en pausa | OK |
| `player/mobile-844/falling-blocks-modal-no-notice.png` | Con el modal de GAME OVER abierto, girar no muestra el aviso | OK |
| `player/tablet-1024/falling-blocks-playing.png` | 1024×768 táctil: sin aviso, pantalla 328×468 (fórmula de escritorio) | OK |
| `player/tablet-1024/falling-blocks-scrolled-to-pad.png` | El mando está bajo el pliegue; tras desplazar, toque en ← = 1 casilla y → mantenido = pared | OK (ver hallazgo 1) |
| `player/desktop-1440/falling-blocks-playing.png` | 1440×900: sin barra; pantalla 420×600; HUD Jugador / Puntuación / Nivel (sin Vidas) y los 4 botones; mando debajo | OK |
| `player/desktop-1440/falling-blocks-canvas-controls-column.png` | Columna CONTROLS con teclas y botones ("↑ X A rotar", "Spc B caída") dentro de la columna | OK |

## Criterios de aceptación

| Criterio | Medida | Veredicto |
| --- | --- | --- |
| lint, tsc, test, build | `npx vitest run` 41 archivos / 455 tests, `npm run lint`, `npm run build`, `npx tsc --noEmit` sin errores | ✅ |
| Sin `.av-nav`; HUD en y ≈ 8 | `nav: false`, HUD y = 8 | ✅ |
| `scrollWidth` ≤ viewport | 390 a 390×844, 360 a 360×640 | ✅ |
| Todo a la vez sin desplazar | 390×844: pantalla 343×490, mando hasta 826 ≤ 844. 360×640: pantalla 200 px de ancho, mando hasta 622 ≤ 640 | ✅ |
| Botones del HUD | 4 botones de 44 px de alto, 8 px de separación, 10 px de letra; pausar no mueve ninguno; CRT a 16 px del mando | ✅ |
| Toque ← / → = 1 casilla; 1 s = pared; al soltar se para | delta −1; columna 0 tras 1 s; sigue en 0 300 ms después de soltar; `.on` se quita | ✅ |
| ↓ mantenido: 1 punto por fila; corte tras fijar | 6 filas = 6 puntos en 0,3 s; la pieza nueva se queda en la fila 2 y la puntuación no sube; al soltar y volver a pulsar baja 9 filas en 0,4 s | ✅ |
| ↑ y A rotan una vez; B suelta una vez | forma constante 1 s con A y con ↑; B mantenido: 4 casillas y misma puntuación a 0,15 s y a 1 s | ✅ |
| ← + A; ← y → a la vez | rota y llega a la pared; ← y → juntos 0,8 s: misma columna (−1 +1, sin repetición) | ✅ |
| Partida entera solo con toques | 26 piezas, 3 líneas, GAME OVER, nombre, GUARDAR; `av_scores` = `{ game: "falling-blocks", score: 786, name: "TOUCH12" }`; "TU MEJOR" en el Salón | ✅ |
| Sin scroll, zoom ni selección; ningún `.on` pegado | toques, dobles toques y arrastres sobre canvas y mando: `scrollY` 0, `visualViewport.scale` 1, selección vacía, 0 `.on`; canvas `touch-action: none`, `user-select: none` | ✅ |
| Pausa congela; pulsaciones en pausa no hacen nada; sin salto al reanudar | canvas idéntico tras 3 toques en ←, B y → mantenido en pausa; reanudar (P) con ← mantenido: misma columna a los 90 ms, pared a los 600 ms. START pausa y reanuda en escritorio | ✅ |
| SELECT atenuado; `aria-label` | SELECT `aria-disabled`; etiquetas "Mover a la izquierda", "Mover a la derecha", "Bajar", "Rotar" (↑ y A), "Caída rápida", "Pausa" | ✅ |
| Columna CONTROLS | nombra teclas y botones, dentro de la columna a 1440, 390 y 360 | ✅ |
| 844×390: aviso + pausa; vuelve a vertical en pausa; no con el modal | ver capturas de `mobile-844` | ✅ |
| 1024×768 táctil: sin aviso, se juega con el mando | sin aviso; ← y → funcionan tras desplazar hasta el mando | ✅ (hallazgo 1) |
| 1440×900 | sin barra; 420×600; HUD sin Vidas; 4 botones; A y B en la misma fila (top 958); leyenda visible; ratón mantenido en ← lleva a la pared | ✅ |
| REGRESAR AL ARCADE VAULT | va a `/` sin confirmación; al volver, puntuación 0 y tablero vacío | ✅ |
| Teclado igual | ← −1, → +1, ← con autorrepetición (keydown repetidos) a la pared, ↓ 1 fila / 1 punto, X y ↑ rotan, Espacio fija, P pausa, Escape reanuda; `scrollY` 0 | ✅ |
| Sin regresiones | NEON ASCENT y CIRCUIT CROSS iguales; METEOR STORM igual que en SPEC 11; BRICK BREAKER y NEON SNAKE con barra, sin mando ni `.av-arena-compact` | ✅ |
| Sin migración; `max_score` igual | ningún archivo en `supabase/` | ✅ |
| Consola sin errores | `consoleErrors: []` en todas las páginas | ✅ |

## Desviaciones del spec

1. **Mecanismo de botones mantenidos de SPEC 11.** El spec describe `PadHeld`, `padHeld`, `Gamepad.onRelease`, `EMPTY_PAD_HELD` / `setPadHeld` y la liberación en `blur` / `visibilitychange` como nuevos; ya llegaron con SPEC 11 y se reutilizan sin cambios (como pide la regla de "una sola forma" del spec).
2. **`padHeld` en pausa.** El spec dice que `ArcadePlayer` pasa `padHeld` vacío en pausa o con el juego parado; el `ArcadePlayer` de SPEC 11 pasa los botones mantenidos también en pausa (el canvas no corre en pausa). No se tocó: el canvas de FALLING BLOCKS reinicia sus temporizadores de repetición al pausar y en cada `runId`, y el primer fotograma tras reanudar tiene `dt = 0`, así que el efecto es el pedido (verificado: sin salto al reanudar con ← mantenido).
3. **HUD 2×2.** La regla de 4 botones ya está en `globals.css` desde SPEC 11 (`:first-child:nth-last-child(4)`, sin `:has()`); no hizo falta CSS nuevo.
4. **Funciones del mando en `engine/controls.ts`.** Además de `KEY_ACTIONS`, `PAD_ACTIONS`, `PAD_REPEAT` y el orden por fotograma (`PAD_FRAME_ORDER`), el archivo tiene `padFrameActions`, `runPadFrame` y `cutDownOnLock`, puras y probadas, para que toda la lógica de repetición y del corte de ↓ quede fuera del componente. Una nueva pulsación de un botón que sigue marcado como mantenido reinicia su retardo y quita el corte de ↓.
5. **Columna CONTROLS con el mando.** Las filas comparten el tamaño de letra que cabe en la más ancha, para que no queden unas más pequeñas que otras a 360 px (sin mando, la columna sigue igual que antes).
6. **Documentación.** El paso 6 (CLAUDE.md) queda para el coordinador, por indicación de la tarea; sí se marcó el punto en `references/to-do/TODO.md`.

## Hallazgos

1. **Tablet en horizontal (1024×768).** Con la fórmula de escritorio que el spec acepta, el mando empieza en y ≈ 776, bajo el pliegue: para usarlo hay que desplazar la página, y entonces el tablero queda en parte fuera de la pantalla. Funciona, pero no es cómodo; no lo cambia este spec (afectaría a todos los juegos inmersivos). Candidato para un spec compartido de tablet.
2. **Salón a 390 px.** La cabecera de la tabla (RANGO / JUGADOR / PUNTUACIÓN / FECHA) se monta sobre sí misma. Ya pasaba antes, no viene de este spec.

## Pendiente en un móvil real

- [ ] Jugar una partida en un móvil real por la Wi-Fi (`npm run dev -- -H 0.0.0.0`, `DEV_ALLOWED_ORIGINS`) y ajustar `PAD_REPEAT` si 0,17 / 0,05 s (←/→) y 0,10 / 0,05 s (↓) se sienten lentos o nerviosos.
- [ ] Comprobar en iOS Safari y en Android Chrome que ningún botón se queda pegado al recibir una notificación o cambiar de app, y que el doble toque no hace zoom.
- [ ] Comprobar el aviso "GIRA EL MÓVIL" girando un teléfono de verdad.

## Integración con SPEC 16 (`PadBus`)

Esta evidencia se capturó antes de rebasar sobre `main`, que ya traía SPEC 16: el reproductor pasa las pulsaciones por un `PadBus` fuera del estado de React en vez de la prop `padPresses`. Al rebasar, los botones mantenidos de SPEC 11 se movieron al mismo bus (`hold` / `releaseAll` / `held()`; ya no hay prop `padHeld`), y el canvas de este juego lee `padBus.read()` y `padBus.held()` en su bucle, así que mantener o soltar un botón tampoco vuelve a renderizar el reproductor. Se repitieron los scripts de Playwright contra la build integrada (SPECs 11–14 + 16, 2026-12-21) con los mismos resultados funcionales; solo cambian valores que dependen del azar (piezas, puntuación de la partida automática).
