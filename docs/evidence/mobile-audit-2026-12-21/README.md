# Auditoría móvil y web: rama integrada `spec-14-snake-mobile-gamepad` (SPECs 11–14 sobre SPEC 16), 2026-12-21

Alcance (preferencia del usuario): **coherencia del código y capturas de Playwright**, sin ideas nuevas fuera de los hallazgos. Las pruebas funcionales de cada juego ya están en `docs/evidence/spec-1{1,2,3,4}/README.md` y no se repiten aquí.

**Método.** Build de producción ya servido en `http://localhost:3011` (no se reconstruyó ni se reinició). `playwright-core` 1.66 con Chromium 1243, scripts fuera del repo (`scratchpad/pw/mobile-porter/audit.cjs` y `smoke2.cjs`). Viewports: `mobile-390` (390×844, `isMobile`, `hasTouch`, DPR 3), `mobile-360` (360×640), `mobile-844` (844×390, táctil, horizontal) y `desktop-1440` (1440×900). Antes de cada captura: animaciones y transiciones desactivadas, `document.fonts.ready` y `scrollTo(0, 0)`. Toques reales con CDP `Input.dispatchTouchEvent`. Revisé cada captura a mano. Todas las medidas están en [`measurements/results.json`](measurements/results.json) y [`measurements/smoke-snake-circuit-cross.json`](measurements/smoke-snake-circuit-cross.json).

## Veredicto por juego

| Juego | 390×844 | 360×640 | 844×390 táctil | 1440×900 | Toque real (CDP) | ¿Se juega entero sin teclado? |
| --- | --- | --- | --- | --- | --- | --- |
| `asteroids` METEOR STORM | OK: `scrollWidth` 390, sin barra ni footer, HUD 2×2 de 44 px, canvas 362×271,5 entero, mando 429–608 | OK: canvas 332×249, mando acaba en 585 | OK: "GIRA EL MÓVIL" + REANUDAR | OK: 800×600, sin barra | ← mantenido 450 ms: 332 px cambian en la zona de la nave (0 sin tocar) | Sí |
| `falling-blocks` FALLING BLOCKS | OK: canvas 343×490, mando acaba en 826 | OK (texto del canvas pequeño, H-6) | OK | OK: 420×600 | B (caída rápida): 6272 px cambian en las filas de abajo (0 sin tocar) | Sí |
| `brick-breaker` BRICK BREAKER | OK: canvas 362×271,5 | OK | OK | OK: 800×600 | ← mantenido 700 ms: 1372 px cambian en la fila de la pala (0 sin tocar) | Sí |
| `snake` NEON SNAKE | OK: canvas 362×280,1 | OK | OK | OK: 672×520 | ↑ y luego ←: la cabeza pasa de (209, 292) a (204, 190) y a (102, 196) | Sí |
| `neon-ascent` NEON ASCENT | OK: HUD de 5 botones, canvas 321,6×490, mando acaba en 826 | OK (canvas 188×286) | OK | OK | A: 38 830 px cambian (14 892 sin tocar) | Sí (sin regresiones) |
| `circuit-cross` CIRCUIT CROSS | OK: canvas 362×482,7, mando acaba en 819 | OK (canvas 214×286) | OK | OK | ↑: la puntuación pasa de 0 a 10 | Sí (sin regresiones) |

En los seis juegos a 390: PAUSA con un toque pasa a REANUDAR; FIN abre el modal, y GUARDAR, JUGAR DE NUEVO y VOLVER AL VAULT miden 312×44 y quedan dentro del modal (20–370); `scrollWidth` 390 con el modal abierto. En vertical, `scrollHeight` es igual a la altura de la pantalla en todos (no hay scroll vertical: el footer ya no se pinta en las rutas inmersivas).

**No hay ningún bloqueante**: los seis juegos se pueden jugar de principio a fin con el táctil.

## Hallazgos (por prioridad = severidad × alcance; si empatan, primero el más barato)

| # | Captura | Hallazgo | Severidad | Prioridad | Propuesta |
| --- | --- | --- | --- | --- | --- |
| H-1 | [`shared/mobile-390/home-nav-hamburger-clipped.png`](shared/mobile-390/home-nav-hamburger-clipped.png) | **Sigue abierto** (antes H-D): en todas las rutas con `.av-nav`, `scrollWidth` es 396 a 390. La barra no se desplaza: lo que se sale es el botón de menú (`.btn.ghost.hamburger`, borde derecho en 396,3), que queda recortado 6 px. En Chromium `body { overflow-x: hidden }` (`app/globals.css:69`) evita que la página se desplace (`scrollX` sigue en 0), pero iOS Safari puede dejar arrastrar la página en horizontal. Lo mismo pasa en `/`, `/biblioteca`, `/juegos/<id>` (los 6), `/salon`, `/acerca` y `/acceso`. | Alta | 3×3 = 9 | A ≤ 420 px: `.av-nav { gap: 12px }` y `.av-nav .auth-btn { margin-left: 0 }` (`app/globals.css:163`, `:207`, dentro del bloque de `:211`). Así se recuperan 28 px sin tocar el diseño. |
| H-2 | [`player/mobile-390/game-over-modal.png`](player/mobile-390/game-over-modal.png) | **Regresión del arreglo del modal**: a ≤ 620 px la caja del nombre mide **312×23 px**, no 44. `.input-row` pasa a `flex-direction: column` (`app/globals.css:1980`), y el `flex: 1` del input (`:847`, base 0) le gana a `height: 44px` (`:848`) en el eje vertical. Pasa en los 6 juegos. Las fuentes de 16 px y los botones de 44 px siguen bien. | Media | 2×3 = 6 | En el bloque `@media (max-width: 620px)`: `.modal .input-row input { flex: none; }` (o `flex-basis: auto`). |
| H-3 | [`player/desktop-1440/brick-breaker-enter-on-pad-left.png`](player/desktop-1440/brick-breaker-enter-on-pad-left.png) | **Un botón del mando se queda pulsado si se activa con el teclado.** `Gamepad` llama a `onPress` con Enter o Espacio sobre un botón con foco (`features/player/components/Gamepad.tsx:110-114`) y nunca a `onRelease` (así lo dice su contrato, l. 48-52). Pero `ArcadePlayer.onPad` marca siempre el botón como mantenido (`features/arcade/components/ArcadePlayer.tsx:199`). Medido en BRICK BREAKER: después de Enter sobre ←, la pala sigue moviéndose (1376 px cambian entre 300 y 1100 ms; 0 sin tocar) hasta un `blur`, un reinicio o salir. Afecta a METEOR STORM (gira sin parar), FALLING BLOCKS (auto-repetición sin fin, también con ↓) y BRICK BREAKER. | Media | 2×2 = 4 | En `Gamepad`, rama de teclado del `onClick`: llamar a `onRelease?.(button)` justo después de `onPress(button)`. La pulsación sigue contando por el contador y el botón no se queda mantenido. Ningún juego cambia con el táctil. |
| H-4 | [`player/mobile-390/asteroids-playing.png`](player/mobile-390/asteroids-playing.png), [`snake-after-touch.png`](player/mobile-390/snake-after-touch.png) | En los tres juegos apaisados (METEOR STORM, BRICK BREAKER y NEON SNAKE) a 390×844, el mando termina en y ≈ 608–616. Por debajo quedan **unos 230 px vacíos**, y el mando queda en el centro de la pantalla, no en la zona del pulgar. No impide jugar. | Baja | 1×2 = 2 | En modo compacto, solo para pantallas en vertical ≤ 620 px: anclar el mando abajo (columna flex con `min-height: 100dvh` y `margin-top: auto` en `.av-gamepad`). No cambia el diseño del mando. |
| H-5 | — (código) | Las protecciones del canvas no son iguales en todos: METEOR STORM no tiene `onContextMenu` ni `WebkitTouchCallout` (`AsteroidsCanvas.tsx:134`), FALLING BLOCKS no tiene `WebkitTouchCallout` (`FallingBlocksCanvas.tsx:174`) y BRICK BREAKER no tiene `onContextMenu` (`BrickBreakerCanvas.tsx:211-219`). NEON SNAKE, NEON ASCENT y CIRCUIT CROSS tienen las dos. Hoy no se nota (hay `touch-action: none` y `user-select: none` en los seis), pero una pulsación larga en el canvas puede abrir el menú contextual en Android. | Baja | 1×2 = 2 | Copiar el mismo conjunto en los tres: `onContextMenu={(e) => e.preventDefault()}` y `WebkitTouchCallout: "none"`. |
| H-6 | [`player/mobile-360/falling-blocks-playing.png`](player/mobile-360/falling-blocks-playing.png), [`neon-ascent-playing.png`](player/mobile-360/neon-ascent-playing.png) | A 360×640 los juegos verticales se quedan en un canvas de 188–214 px de ancho. Por ejemplo, la columna CONTROLS de FALLING BLOCKS se ve a ≈ 6–7 px CSS, por debajo de los 10 px del checklist. Se juega, pero los textos del canvas no se leen bien. Está relacionado con el hallazgo de spec-15 sobre los textos de CIRCUIT CROSS. | Baja | 1×2 = 2 | Sin cambio de layout: subir el tope de `hudScale` o, en FALLING BLOCKS, ocultar la columna CONTROLS cuando hay mando (el mando ya muestra los botones). Decisión del dueño del juego. |
| H-7 | — (documentación) | Los specs 11–14 (`specs/11-…:29, 66, 158-160`, `specs/12-…:35, 74, 90-93`, y lo mismo en 13 y 14) siguen describiendo una prop `padHeld` y un estado `padHeld` en `ArcadePlayer`. El código usa `padBus.hold` / `held()` / `releaseAll()`. Las evidencias sí lo explican ("Integración con SPEC 16"), pero los specs no. La tabla de `docs/evidence/spec-13/README.md:60` también habla de `padHeld`. | Baja | 1×2 = 2 | Añadir a cada spec una nota "Implementado sobre `PadBus` (SPEC 16)" o cambiar `padHeld` por `padBus.held()`. |
| H-8 | — (código) | `padPresses` sigue en el contrato (`features/arcade/model/arcade-game.ts:49`) y lo leen NEON ASCENT y CIRCUIT CROSS (`NeonAscentCanvas.tsx:162-163`, `CircuitCrossCanvas.tsx:162-163`), pero `ArcadePlayer` ya nunca lo pasa. Es código muerto que se mantiene por compatibilidad. No tiene efecto en móvil. | Baja | 1×2 = 2 | Quitarlo en una limpieza aparte, o dejarlo marcado como `@deprecated`. |

### Coherencia del código revisada sin hallazgos

- **Lectura del bus** en los cuatro canvases nuevos: `padBusRef` se sincroniza en un efecto (`AsteroidsCanvas.tsx:42-44`, `FallingBlocksCanvas.tsx:54-56`, `BrickBreakerCanvas.tsx:58-60`, `SnakeCanvas.tsx:105-107`). Los contadores consumidos se sincronizan al empezar cada partida (`runId`: `:90`, `:133`, —, `:186`) y al pausar (`:52-54`, `:117-124`, —, `:170-176`). BRICK BREAKER no los necesita: solo lee `held()`. Cuando no hay pulsaciones nuevas no se reserva memoria (`current === padSeenRef.current ? EMPTY_PAD_PRESSES : …`). Los objetos pequeños de teclado por fotograma ya existían antes.
- **`touch-action: none` y `user-select: none`** están en los cuatro canvases.
- **Configuraciones `PAD`**: hay etiquetas en todos los botones que funcionan. Los desactivados tienen sentido: METEOR STORM `down`, BRICK BREAKER `up/down/a/b`, NEON SNAKE `a/b`, FALLING BLOCKS ninguno. SELECT se desactiva solo, porque ninguno tiene skins. NEON SNAKE pasa `onGesture` para su WebAudio. Lo único distinto es que METEOR STORM no pasa `brand`, pero el valor por defecto (`game.title`) da el mismo texto.
- **Compatibilidad con NEON ASCENT y CIRCUIT CROSS**: `onRelease` y `hold` son nuevos y opcionales, y sus canvases ignoran `held()`. Las capturas a 390 coinciden con las de spec-10 y spec-15.
- **CSS compacto** (`app/globals.css:1874-1879`): con 4 botones queda una rejilla 2×2 (PAUSA | ARCADE VAULT / FIN | SALIR) y con 5, 3 + 2. Medido: los botones miden 44 px de alto a 390 y a 360 en los seis juegos.

### Estado de hallazgos anteriores

| Hallazgo anterior | Estado hoy |
| --- | --- |
| `.av-nav` desborda 6 px a 390 (H-D) | **Sigue abierto** (H-1). La causa concreta es el botón de menú. |
| La página se desplaza 65 px durante la partida (footer bajo el mando) | **Resuelto**: `Footer` devuelve `null` en `IMMERSIVE_PATHS`. `scrollHeight` es 844 en los seis juegos. |
| `.btn:hover` se queda encendido tras un toque | **Resuelto** en las pantallas inmersivas (`@media (hover: none)`, `app/globals.css:1887-1890`). |
| Input del modal a 14 px y botones del modal fuera de la caja | Siguen resueltos (16 px; 312×44 dentro del modal), pero el input se ha quedado en 23 px de alto (H-2). |
| Botones `.btn` de 41 px en escritorio | Sin cambios (41 px a 1440 y en 844 horizontal). En compacto miden 44. |
| Mando bajo el pliegue en escritorio | Rechazado por el usuario; sigue igual (`scrollHeight` 1231–1330 a 900). |
| Layout apaisado para los juegos 4:3 (hoy "GIRA EL MÓVIL … SE JUEGA EN VERTICAL") | Sigue como propuesta. Lo confirman las capturas a 844×390 de METEOR STORM, BRICK BREAKER y NEON SNAKE. |
| Sin manifest/PWA, `viewport`/`themeColor`, áreas seguras | Sin cambios (fuera del alcance de esta auditoría). |

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| [`player/mobile-390/asteroids-playing.png`](player/mobile-390/asteroids-playing.png) | METEOR STORM a 390: HUD 2×2, canvas 362×271,5, mando compacto y unos 230 px vacíos debajo | OK (H-4) |
| [`player/mobile-390/falling-blocks-playing.png`](player/mobile-390/falling-blocks-playing.png) | FALLING BLOCKS: tablero 343×490, mando acaba en 826 | OK |
| [`player/mobile-390/brick-breaker-after-touch.png`](player/mobile-390/brick-breaker-after-touch.png) | Después de mantener ←: pala a la izquierda; ↑ ↓ A B atenuados | OK |
| [`player/mobile-390/snake-after-touch.png`](player/mobile-390/snake-after-touch.png) | Después de ↑ y ←: la serpiente se mueve hacia la izquierda; A y B atenuados | OK |
| [`player/mobile-390/neon-ascent-playing.png`](player/mobile-390/neon-ascent-playing.png) | NEON ASCENT: HUD de 5 botones (con COLORES), sin regresiones | OK |
| [`player/mobile-390/circuit-cross-after-touch.png`](player/mobile-390/circuit-cross-after-touch.png) | CIRCUIT CROSS después de ↑ (puntuación 10) | OK |
| [`player/mobile-390/game-over-modal.png`](player/mobile-390/game-over-modal.png) | Modal de FIN: botones de 44 px dentro del modal; caja del nombre de 23 px de alto | H-2 |
| [`player/mobile-360/falling-blocks-playing.png`](player/mobile-360/falling-blocks-playing.png), [`neon-ascent-playing.png`](player/mobile-360/neon-ascent-playing.png) | 360×640: todo cabe (el mando acaba en 622); el canvas es estrecho y sus textos, pequeños | OK (H-6) |
| [`player/mobile-844/brick-breaker-rotate-notice.png`](player/mobile-844/brick-breaker-rotate-notice.png) | 844×390 táctil: "GIRA EL MÓVIL" y el juego en pausa (REANUDAR) | OK |
| [`player/desktop-1440/asteroids-playing.png`](player/desktop-1440/asteroids-playing.png) | 1440×900: sin barra; HUD con estadísticas y 4 botones; canvas 800×600; mando bajo el pliegue | OK (rechazado antes) |
| [`player/desktop-1440/brick-breaker-enter-on-pad-left.png`](player/desktop-1440/brick-breaker-enter-on-pad-left.png) | Después de Enter sobre ← del mando, la pala sigue yendo a la izquierda | H-3 |
| [`shared/mobile-390/home-nav-hamburger-clipped.png`](shared/mobile-390/home-nav-hamburger-clipped.png) | Home a 390: el botón de menú está cortado en el borde derecho | H-1 |

Las capturas en bruto de las 24 combinaciones (6 juegos × 4 viewports), junto con `-paused` y `-modal`, están en `.playwright-screenshots/player/mobile-audit/<viewport>/` y `.playwright-screenshots/player/game-over-modal/mobile-390/`, que no se versionan.

## Pendiente en un dispositivo real

- iOS Safari: comprobar si el desbordamiento de 6 px de H-1 deja arrastrar la página en horizontal.
- iOS Safari: BRICK BREAKER usa `HTMLAudioElement.play()` desde el bucle y no tiene `onGesture`. Hay que comprobar si suena cuando se juega solo con el mando o el dedo (en Chromium funciona por la activación persistente).
