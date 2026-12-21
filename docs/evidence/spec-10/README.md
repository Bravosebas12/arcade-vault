# SPEC 10: NEON ASCENT — auditoría móvil y de diseño (mobile-porter, 2026-12-21)

Revisión posterior a la implementación (sin commit) de `specs/10-neon-ascent-game.md` (estado Aprobado), en la rama `spec-10-neon-ascent-game`. Alcance pedido por el usuario: **(1)** comprobar que el código encaja con el diseño (bloque GAMEPAD del prototipo en `app/globals.css` y skins de `references/templates/games with themes/neon-ascent/`) y con el spec; **(2)** hacer capturas con Playwright. El leaderboard no entra porque no hay Supabase en local y se usa el respaldo, como estaba previsto.

- Servidor: build de producción en `http://localhost:3100`. Navegador: Chromium 153 (Playwright 1.66, `playwright-core` con script propio; el MCP de Playwright no estaba disponible en esta sesión).
- Contextos: `mobile-390` 390×844 (`isMobile`, `hasTouch`, DPR 3, `pointer: coarse`), `mobile-844` (el mismo contexto girado), `mobile-390s` 390×664 (Safari con barra), `mobile-360` 360×640, `mobile-430` 430×932, `tablet-1024` 1024×768 táctil, `desktop-1440` 1440×900 y `desktop-1280` 1280×720.
- En cada captura se desactivaron animaciones y transiciones, se esperó `document.fonts.ready` y se hizo `scrollTo(0,0)`. Excepción: `saved.png`, capturada con animaciones porque el rótulo "PUNTUACIÓN GUARDADA" usa `typewriter`. Las capturas móviles están reducidas a la mitad (DPR 1,5) para que pesen menos.
- Las medidas en bruto están en `measurements/*.json` y en los `*.styles.json` de cada viewport.
- Tests: `npx vitest run features/arcade shared/lib` da 21 ficheros y 263 tests correctos; `npx tsc --noEmit` no da errores.

## Mediciones clave (390×844 con táctil)

| Comprobación | Objetivo | Medido | Veredicto |
|---|---|---|---|
| Ancho del canvas | ≥ 310 px (spec l. 365) / ≥ 330 px (criterio l. 478) | **321,6 × 490 px** | Cumple 310; **no cumple 330** (el spec se contradice, ver H-11) |
| `scrollWidth` | ≤ 390 | 390 (también 360 a 360 px y 430 a 430 px) | OK |
| Borde inferior del mando | ≤ 844 | 826 (18 px de holgura); 622 ≤ 640 a 360 px; 646 ≤ 664 a 390×664 | OK |
| Separación CRT → mando | 16 px | 16 px en todos los viewports | OK |
| Botones del HUD (compacto) | ≥ 44×44, ≥ 8 px de separación | 44 px de alto; separación de 7,6 a 8,5 px; **9 px de cuerpo de letra** | Tamaño OK; letra < 10 px (H-4) |
| Cruceta / A-B | 46 / 64 px | 46×46 (3 px entre botones, aceptado en el spec) / 64×64 | OK |
| Barra de navegación | ausente, sin hueco | `.av-nav` ausente; el HUD empieza en y = 8 | OK |
| Tocar el canvas (4 toques + doble toque) | sin scroll, zoom ni selección | `scrollY` 0, `visualViewport.scale` 1, selección vacía | OK |
| Doble toque en el mando | ídem | ídem | OK |
| `touch-action` | canvas `none`, mando `none`, `.av-player` `manipulation`, `html` `overscroll-behavior-y: contain` | los cuatro como se espera | OK |
| Clase `.on` | se pone al pulsar y se quita al soltar; ↓ nunca | `dp-up` / `ab a` / `dp-right`: on → off; `dp-down`: sin `.on` y con `aria-disabled` | OK |
| COLORES | cambia la skin sin pausar y la guarda en `?skin=` | `?skin=neon` → `retro` → `classic`, sin pausa | OK |
| `?skin=otra` | vuelve a `classic` | `gp`, "COLORES: CLASSIC" | OK |
| Girar a 844×390 | "GIRA EL MÓVIL" y pausa | aviso a la vista, `paused: true`; al volver a vertical sigue en pausa | OK |
| Girar con el modal abierto | sin aviso | sin aviso | OK |
| Teclado virtual (viewport 390×508) | el modal se sigue viendo | el input queda en y 267–311; JUGAR DE NUEVO y VOLVER se ven | OK (pero ver H-A) |
| GAME OVER natural | causa a la vista y modal 1,5 s después | "TE ALCANZÓ EL LÁSER · 37 m · 41 PUNTOS"; modal | OK |
| GUARDAR | `av_scores` y `av_player_name` | `[{game:"neon-ascent",score:289,name:"AUDIT"}]`, `"AUDIT"` | OK |
| Los otros 4 juegos | sin cambios | con barra de navegación, sin mando ni `.av-arena-compact`; el estilo en línea del CRT es la fórmula de siempre; HUD con REANUDAR/FIN/SALIR | OK |

## Capturas

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `player/mobile-390/intro.png` | Modo compacto: HUD solo con botones en 2 filas, CRT con marco de 6 px y sin pie, "¡SUBE!", mando compacto debajo y nada más | OK; ◂ casi invisible (H-3); la pista pisa la repisa derecha (H-6) |
| `player/mobile-390/full-page.png` | Página entera: solo el pie queda por debajo del pliegue | OK |
| `player/mobile-390/hud-actions.png` | HUD compacto (PAUSA, COLORES, ◂ ARCADE VAULT / FIN, SALIR) | OK; letra de 9 px (H-4) |
| `player/mobile-390/paused-hud.png` | En pausa, REANUDAR es más largo y la rejilla se recoloca: FIN pasa de x = 17 a x = 200 | Hallazgo H-5 |
| `player/mobile-390/touch-after-tap.png` + `touch.styles.json` | Tras tocar el canvas la figura salta y la página no se mueve ni hace zoom | OK |
| `player/mobile-390/canvas-chain.png` | Cadena "×4": el glifo × se ve bien | OK |
| `player/mobile-390/gamepad-idle-classic.png` | Mando compacto `classic` (sin tiras, START/SELECT, etiquetas ni leyenda) | OK |
| `player/mobile-390/gamepad-pressed-up.png`, `-pressed-a.png`, `-pressed-right.png` | Toque real (CDP `touchStart`): ↑ y → en cian con brillo; A con su anillo | OK |
| `player/mobile-390/gamepad-down-disabled.png` | Tocar ↓: sigue atenuado y sin `.on` | OK |
| `player/mobile-390/skin-url-{classic,neon,retro,otra}.png` | `?skin=`: canvas y mando cambian juntos; `otra` vuelve a classic | OK |
| `player/mobile-390/skin-colores-{neon,retro}.png` | Lo mismo pulsando COLORES a mitad de partida (37 m conservados, sin reiniciar) | OK |
| `player/mobile-844/rotate.png` | "GIRA EL MÓVIL" + "NEON ASCENT SE JUEGA EN VERTICAL"; detrás, EN PAUSA | OK |
| `player/mobile-390/rotate-back-portrait.png` | De vuelta en vertical sigue en pausa (no reanuda solo) | OK |
| `player/mobile-844/rotate-modal-open.png` | Con el modal abierto, girar no muestra el aviso | OK |
| `player/tablet-1024/rotate.png` | Tablet táctil en horizontal: sale "GIRA EL MÓVIL" aunque el canvas mediría 468 px de alto | Hallazgo H-2 |
| `player/mobile-390/canvas-game-over.png` | GAME OVER con la causa y "37 m · 41 PUNTOS"; ¡, Ó, Á y · se ven (las mayúsculas con tilde de Press Start 2P son bajitas, es así la fuente) | OK |
| `player/mobile-390/modal.png` | Modal: **GUARDAR PUNTUACIÓN se sale por la derecha** (borde derecho en 425,8 px) | Hallazgo H-A (ya existía) |
| `player/mobile-390/modal-keyboard-508.png` | Teclado simulado (alto 508): el modal se ve y el input queda arriba | OK |
| `player/mobile-390/saved.png` | "▸ PUNTUACIÓN GUARDADA_" y los botones de nuevo | OK |
| `player/mobile-360/intro.png`, `mobile-390s/intro.png` | Pantallas bajas: canvas de 188×286 y 203×310 (aceptado en el spec); el HUD del canvas en 2 líneas; la pista partida en 2 líneas pisa las paredes a 360 | OK; H-6 |
| `player/mobile-430/intro.png` | 430 px: 4 botones en la primera fila y SALIR solo y a todo lo ancho en la segunda | H-5 (misma causa) |
| `player/desktop-1440/intro.png`, `full-page.png` | Sin barra de navegación; HUD con COLORES: CLASSIC y ◂ REGRESAR AL ARCADE VAULT; CRT de 442 px; el mando empieza en y = 890, bajo el pliegue (aceptado en el spec) | OK |
| `player/desktop-1440/gamepad-idle-{classic,neon,retro}.png` | Mando completo con sus 3 temas (`gp`, `gp-vapor`, `gp-cabinet`), "ARCADE VAULT ◆ NEON ASCENT" y la leyenda. **A y B caen en una segunda fila bajo la cruceta** y el mando mide 459 px de alto | Hallazgo H-1 |
| `player/desktop-1440/gamepad-pressed-{up,b,start}.png` | Clic de ratón: `.on` en ↑, B y START (START pausa) | OK |
| `player/desktop-1440/skin-canvas-{classic,neon,retro}.png` | Las 3 skins en el canvas, a 420×640 | OK; retro (fósforo verde) frente al mando `gp-cabinet` ámbar (H-9) |
| `player/desktop-1440/paused-start.png` | Pausa durante el intro: "EN PAUSA" se dibuja encima de "¡SUBE!" | H-8 |
| `player/desktop-1440/canvas-game-over.png` | "GAME OVER" a escala 1 pisa la marca "50 m" y una repisa | H-7 |
| `player/desktop-1440/modal.png` | Modal en escritorio: todo cabe | OK |
| `player/desktop-1280/intro.png`, `full-page.png` | Cabe entero (canvas de 276×420); el mando queda bajo el pliegue (aceptado) | OK |
| `player/{mobile-390,desktop-1440}/other-*.png` | Meteor Storm, Falling Blocks, Brick Breaker y Neon Snake (en pausa): barra de navegación, sin mando, igual que antes | OK |
| `shared/mobile-390/biblioteca-nav.png` | `/biblioteca` sigue teniendo barra de navegación | OK (pero `scrollWidth` 396, H-D) |

## Hallazgos de SPEC 10 (código nuevo), de mayor a menor prioridad

Prioridad = severidad × alcance (Bloqueante 4, Alta 3, Media 2, Baja 1; un solo juego = 1).

| # | Hallazgo | Dónde | Sev. | Propuesta concreta |
|---|---|---|---|---|
| H-2 | "GIRA EL MÓVIL" sale en **cualquier** pantalla táctil en horizontal, también en tablets (1024×768, donde el canvas mediría 468 px). En una tablet en horizontal el juego queda en pausa y tapado | `features/arcade/components/ArcadePlayer.tsx:91-94` (`getLandscapeTouch`) | Alta (3) | Limitarlo a teléfonos: `… && type.startsWith("landscape") && Math.min(screen.width, screen.height) <= 620`, el mismo corte que el modo compacto |
| H-1 | En escritorio (> 620 px) **A y B se van a una segunda fila bajo la cruceta** y el mando mide 459 px de alto (empieza en y = 890 a 1440×900). `.gp-body` del prototipo tiene 2 columnas (`1fr 1fr`) y `Gamepad` pinta 3 (izquierda, centro y derecha); solo la regla móvil del prototipo recoloca la del centro | `app/globals.css` (bloque SPEC 10, tras l. 1861) + `features/player/components/Gamepad.tsx:801-837` | Media (2) | Añadir al bloque SPEC 10 `@media (min-width: 621px) { .av-gamepad .gp-body { grid-template-columns: 1fr auto 1fr; } }`: cruceta, START/SELECT y A/B en una sola fila, unos 250 px de alto. No cambia ninguna regla del prototipo |
| H-3 | El glifo **◂ se ve como un punto diminuto** (Press Start 2P no lo tiene y la fuente de respaldo lo pinta muy pequeño), en el móvil y en el escritorio. El spec (l. 367) dice que, si se ve mal, se use "<" | `features/player/components/Hud.tsx:45-46` | Media (2) | Cambiar a "< REGRESAR AL ARCADE VAULT" / "< ARCADE VAULT", o un `<svg>` triangular como las flechas del mando (`aria-hidden`) |
| H-4 | Los botones del HUD compacto usan **9 px** de Press Start 2P (el criterio pide ≥ 10 px en móvil) | `app/globals.css:1845` | Media (2) | `font-size: 10px` (a 360 px siguen cabiendo en 2 filas) |
| H-5 | La rejilla del HUD compacto **se recoloca al pausar**: con REANUDAR, FIN pasa de x = 17 (164 px de ancho) a x = 200 (73 px), así que el pulgar falla al buscar FIN/SALIR. A 430 px, SALIR queda solo en la segunda fila con 396 px de ancho | `app/globals.css:1844-1845` (`flex-wrap` + `flex: 1 1 auto`) | Media (2) | Una rejilla fija en compacto: `.av-arena-compact .hud-actions { display: grid; grid-template-columns: repeat(6, 1fr); }`, con los 3 primeros botones en `span 2` y FIN y SALIR en `span 3`. Se ve igual en pausa y en juego, de 360 a 620 px |
| H-6 | Los carteles se ajustan a `W - 40` (380 px), más ancho que el pozo (340 px): "TOCA O ESPACIO PARA SALTAR" pisa la repisa derecha a 390 y las dos paredes a 360 | `features/arcade/neon-ascent/engine/render.ts:849` | Baja (1) | `const maxW = RIGHT_X - LEFT_X - 16;` (324 px); se parte en líneas antes |
| H-7 | Los carteles no llevan fondo: "GAME OVER" pisa la marca "50 m" y las repisas; "¡SUBE!" se mezcla con orbes y repisas | `render.ts:846-866` (`drawBanner`) | Baja (1) | Una banda translúcida (`rgba(10,10,15,0.6)`, en retro F0 opaco) detrás de las filas del cartel |
| H-8 | Si se pausa durante el intro, "EN PAUSA" (CrtScreen) se dibuja encima de "¡SUBE!" | `render.ts:968-969` | Baja (1) | No dibujar el cartel de intro ni el de nivel cuando `fx.paused` |
| H-9 | La skin `retro` del canvas es de **fósforo verde** (README: F0–F3 verdes), pero su mando es `.gp-cabinet` (**ámbar/rojo**), como manda el spec (l. 351): cumple el spec, pero no casan | `features/arcade/neon-ascent/components/NeonAscentPlayer.tsx:370` (`theme: skin`) | Baja (1) | Sin cambio en este spec. Proponer al `skin-designer` un tema de mando "fósforo" para el spec del sistema de skins |
| H-10 | Con solo el mando, el `AudioContext` se crea en un `useEffect` (fuera del gesto): iOS Safari puede dejarlo suspendido y sin sonido hasta tocar el canvas | `features/arcade/neon-ascent/components/NeonAscentCanvas.tsx:162-166` | Baja (1) | Desbloquear el audio dentro del gesto: una prop opcional `onGesture` en `Gamepad` (llamada en `onPointerDown`) que cree o llame a `resume()` del contexto del juego |
| H-11 | El spec se contradice en el ancho mínimo del canvas: 310 px (l. 365) frente a 330 px (criterio, l. 478). Medido: 321,6 px | `specs/10-neon-ascent-game.md:478` | Baja (1) | Dejar el criterio en "al menos 310 px", que es lo que se decidió el 2026-12-21 |
| H-12 | En escritorio el HUD muestra "VIDAS —" con `lives: null`; el spec (l. 501) dice "no muestra vidas". Es lo que ya hace Falling Blocks | `features/player/components/Hud.tsx:33` | Baja (1) | O se acepta "—" (y se corrige la frase del spec), u ocultar `.hud-stat.lives` cuando `lives === null` (cambiaría también Falling Blocks) |

Cumple el diseño y el spec (sin hallazgo): DOM del mando con las clases del prototipo (`.gp`, `.gp-top`, `.gp-brand .diamond`, `.gp-dpad`, `.dp-*`, `.dp-hub` + `.dp-hub-gem`, `.gp-mid-frame`, `.gp-pill`, `.gp-actions`, `.ab.a/.b`, `.ab-letter`, `.ab-ring`, `.gp-bottom`), temas `gp-vapor`/`gp-cabinet`, `role="group" aria-label="Mando"`, `aria-label` en cada botón, ↓ con `aria-disabled`, `pointerdown` con `preventDefault` + captura, `.on` quitado en `pointerup`/`pointercancel`/`lostpointercapture`, activación por teclado (`detail === 0`), `prefers-reduced-motion`; acción `pause` con su test; `screen.orientation` en vez de la media query; sin aviso con el juego parado; `IMMERSIVE_PATHS` + `Nav` devuelve `null`; `?skin=` con `useSyncExternalStore` (snapshot del servidor `classic`) y `replaceState`; `padPresses` como contadores monotónicos sincronizados en `runId` y en pausa; `useKeyDown` con `ignoreRepeat`; `hudHeightFor` hace crecer la banda del HUD con la escala; `layout.tsx` no bloquea el zoom. El hover del mando se neutraliza con `@media (hover: none)` en lugar de limitarlo con `(hover: hover)` como dice el spec: el resultado es el mismo.

## Problemas que ya existían (compartidos) y también afectan a este juego

| # | Hallazgo | Dónde | Sev. × alcance | Propuesta |
|---|---|---|---|---|
| H-A | A 390 px, **GUARDAR PUNTUACIÓN se sale del modal y de la pantalla** (borde derecho en 425,8 > 390): `.input-row` no pasa a otra línea y el input no se encoge (`min-width` automático). La etiqueta queda cortada ("PUNTUACIó"). Pasa en los 5 juegos | `app/globals.css:817-828` | Alta × todos = 9 | `.modal .input-row { flex-wrap: wrap; }` y `.modal .input-row input { min-width: 0; flex: 1 1 160px; }`; en ≤ 480 px, el botón a todo lo ancho (`flex: 1 1 100%`) |
| H-B | El input del modal hereda 14 px: iOS hace zoom al enfocarlo (sigue abierto desde la revisión del spec) | `app/globals.css:820` | Alta × todos = 9 | `font-size: 16px` en el input |
| H-C | JUGAR DE NUEVO y VOLVER AL VAULT miden 41 px de alto, igual que los botones del HUD en escritorio (< 44) | `.btn`, `app/globals.css:245` | Media × todos = 6 | `min-height: 44px` en `.modal .btn` (y en `.hud-actions .btn` con `pointer: coarse`) |
| H-D | En todas las rutas **con** barra de navegación, `scrollWidth` es 396 a 390 px (6 px de scroll horizontal); si se oculta `.av-nav`, baja a 390. No afecta a NEON ASCENT, que no tiene barra | `shared/components/Nav.tsx` / `.av-nav` | Alta × todas = 9 | Buscar el hijo de `.av-nav` que se sale a 390 px (probablemente la fila de logo + Iniciar Sesión + hamburguesa); fuera del alcance de SPEC 10 |

## Re-verificación tras las correcciones (2026-12-21)

Corregidos H-1 a H-8 y H-10 a H-12 (H-9 sin cambio, como estaba decidido). Build de producción nuevo servido en `http://localhost:3101`, mismo Chromium 153 con `playwright-core` (script `reverify.mjs` en el scratchpad de la sesión). Las capturas nuevas llevan el prefijo `fix-` (las de la auditoría se conservan tal cual, como prueba del problema); las móviles son a DPR 2. Medidas en bruto: `measurements/reverify.json`.

- `npx vitest run`: 35 ficheros, 363 tests correctos (incluye los nuevos de `layoutAscentBanner` en `render.test.ts`: a cada hud-scale, el cartel de inicio, "NIVEL 99" y GAME OVER con la causa más larga caben en el pozo, sobre su banda, sin solaparse y sin perder palabras). `npx eslint .` y `npx tsc --noEmit` sin errores. `npm run build` correcto (el primer intento se para con el aviso `SecurityFatalError` de Next.js; al repetirlo termina).

### Qué se cambió

| # | Cambio | Dónde |
|---|---|---|
| H-2 | "GIRA EL MÓVIL" solo en teléfonos: además de `pointer: coarse` y horizontal, `Math.min(screen.width, screen.height) <= 620` | `features/arcade/components/ArcadePlayer.tsx` (`getLandscapeTouch`, `PHONE_MAX_SHORT_SIDE_PX`) |
| H-1 | `@media (min-width: 621px) { .av-gamepad .gp-body { grid-template-columns: 1fr auto 1fr; } }` en el bloque SPEC 10 | `app/globals.css` |
| H-3 | ◂ sustituido por una flecha triangular en `<svg>` (`aria-hidden`, `currentColor`, la misma forma que las flechas del mando), 7,5×10 px | `features/player/components/Hud.tsx` (`BackArrow`), `.hud-back-arrow` en `globals.css`; texto del spec |
| H-4, H-5 | HUD compacto en rejilla fija de 6 columnas (PAUSA, COLORES y ARCADE VAULT en `span 2`; FIN y SALIR en `span 3`), letra de 10 px, `min-height: 44px`; las etiquetas pueden partirse en 2 líneas | `app/globals.css` |
| H-6, H-7, H-8 | Carteles con maquetación pura `layoutAscentBanner` (ancho máximo `RIGHT_X - LEFT_X - 16` = 324 px, entre las paredes) y una banda translúcida detrás (`skin.banner.panel`: `rgba(10,10,15,0.7)` en classic, `rgba(7,2,15,0.7)` en neon, F0 opaco en retro) que solo ocupa el pozo; en pausa no se dibujan el cartel de inicio ni el de nivel | `features/arcade/neon-ascent/engine/render.ts`, `skins.ts`, `render.test.ts` |
| H-10 | El `AudioContext` pasa a un módulo (`ascent-audio.ts`) y se crea o reanuda dentro del gesto: toque del canvas (`pointerdown` y también `pointerup`, que es el gesto que cuenta en táctil), tecla, y cada pulsación del mando mediante una prop opcional nueva `onGesture` de `Gamepad` (llamada en `pointerdown`, `pointerup` y la activación por teclado) que `NeonAscentPlayer` pasa como `pad.onGesture` | `features/arcade/neon-ascent/components/ascent-audio.ts`, `NeonAscentCanvas.tsx`, `NeonAscentPlayer.tsx`, `features/player/components/Gamepad.tsx`, `ArcadePlayer.tsx` |
| H-11 | Criterio de aceptación: "al menos 310 px de ancho" | `specs/10-neon-ascent-game.md` |
| H-12 | Falling Blocks también pasa `lives: null` (`fallingBlocksStats`), así que no se oculta con `lives === null`: prop opcional nueva `hideLives` en `Hud` y `ArcadePlayer`, que solo pasa NEON ASCENT. Falling Blocks sigue mostrando "VIDAS —" | `Hud.tsx`, `ArcadePlayer.tsx`, `NeonAscentPlayer.tsx`; spec l. 501 |

### Capturas de la re-verificación

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `player/tablet-1024/fix-no-notice.png` | Tablet táctil 1024×768 en horizontal (`landscape-primary`, `pointer: coarse`): sin aviso, juego en marcha, canvas de 307×468, HUD de escritorio sin "VIDAS" | H-2 **resuelto** |
| `player/mobile-844/fix-rotate-phone.png` | Teléfono girado (pantalla 844×390): "GIRA EL MÓVIL" sigue saliendo y el juego queda en pausa | OK (sin regresión) |
| `player/desktop-1440/fix-gamepad-one-row-{classic,neon,retro}.png` | Cruceta, SELECT/START y B/A en una sola fila en los 3 temas; el mando mide 345 px de alto con la leyenda (antes 459) | H-1 **resuelto** |
| `player/desktop-1440/fix-full-page.png` | Página entera en escritorio con el mando en una fila (sigue empezando bajo el pliegue, aceptado en el spec) | OK |
| `player/desktop-1440/fix-hud-back-arrow.png` | "◀ REGRESAR AL ARCADE VAULT" con la flecha SVG bien visible; sin el dato VIDAS | H-3 y H-12 **resueltos** |
| `player/desktop-1440/fix-paused-intro.png` | Pausa durante el intro: solo "EN PAUSA", sin "¡SUBE!" debajo | H-8 **resuelto** |
| `player/mobile-390/fix-hud-playing.png`, `fix-hud-playing-crop.png`, `fix-hud-paused-crop.png` | Rejilla 3 + 2: PAUSA/COLORES/◀ ARCADE VAULT (113 px) y FIN/SALIR (174 px), 44 px de alto, letra de 10 px. Al pausar, REANUDAR cabe en su celda y **ningún botón se mueve** (mismas x/y/ancho en juego y en pausa) | H-4 y H-5 **resueltos** |
| `player/mobile-360/fix-hud-*.png` | Igual a 360×640 (botones de 103 y 159 px); `scrollWidth` 360; mando hasta y = 622 ≤ 640 | OK |
| `player/mobile-430/fix-hud-*.png` | Igual a 430×932 (127 y 194 px); SALIR ya no ocupa sola una fila | H-5 **resuelto** |
| `player/mobile-390/fix-banner-intro-canvas.png` | "¡SUBE!" y la pista en una línea dentro del pozo, sobre la banda (tapa las líneas de la rejilla), sin tocar repisas ni paredes | H-6 y H-7 **resueltos** |
| `player/mobile-360/fix-hud-playing.png` | A 360 la pista se parte en 2 líneas y queda entre las paredes | H-6 **resuelto** |
| `player/mobile-390/fix-banner-intro-{neon,retro}-canvas.png` | La banda en neon (translúcida) y en retro (F0 opaco, con la sombra dura dentro) | OK |
| `player/mobile-390/fix-banner-level-2-canvas.png` | "NIVEL 2" alcanzado jugando (101 m) dentro del pozo, sin pisar la marca "100 m" ni las repisas | OK |
| `player/mobile-390/fix-banner-game-over-canvas.png` | GAME OVER natural ("CAÍSTE AL VACÍO · 212 m · 662 PUNTOS") dentro del pozo; la marca "200 m" queda aparte | H-7 **resuelto** |
| `player/mobile-390/fix-modal-h-a-pending.png` | El modal tras ese GAME OVER: GUARDAR PUNTUACIÓN sigue saliéndose por la derecha | H-A **pendiente** (fuera del alcance) |

H-10 (audio en iOS) se comprobó por código y por tipos: Chromium sin interfaz no reproduce la política de autoplay de iOS Safari, así que queda **resuelto en el código, pendiente de probar en un iPhone real**.

### Estado de los hallazgos

| # | Estado |
|---|---|
| H-1, H-2, H-3, H-4, H-5, H-6, H-7, H-8, H-11, H-12 | **Resueltos** (ver capturas) |
| H-10 | **Resuelto en código**; falta probarlo en un iPhone real |
| H-9 (mando `gp-cabinet` ámbar con la skin retro verde) | **Pendiente**, sin cambio en este spec (propuesta para el `skin-designer`) |
| H-A (input del modal se sale a 390 px) y H-B (zoom de iOS en el input, 14 px) | **Pendientes**: problema previo de los 5 juegos, se corregirá aparte |
| H-C (botones del modal de 41 px) | **Pendiente**, previo y compartido |
| H-D (6 px de scroll horizontal por `.av-nav` en las rutas con barra) | **Pendiente**, fuera del alcance de SPEC 10 |

## Leaderboard real (Supabase, 2026-12-21)

Migración `20261221120000_add_platform_category_and_neon_ascent_game.sql` aplicada con `npx supabase db push --linked --yes`: la tabla `games` tiene `neon-ascent` (PLATFORM, `cover-ascent`, `magenta`, `max_score` 1000000, `sort_order` 5). `npm run db:types` solo cambió el formato del CLI (`ComputedFields: never`).

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `hall-of-fame/desktop-1440/game-over-modal.png` | Modal tras una partida real (la marea alcanza a la chispa) | ✅ |
| `hall-of-fame/desktop-1440/salon-neon-ascent.png` | Pestaña NEON ASCENT del Salón con la fila guardada por `submit_score` | ✅ |
| `hall-of-fame/desktop-1440/detail-neon-ascent.png` | Top 10 del detalle con la misma fila | ✅ |

La fila de prueba (`SPEC10TEST`, id 12) se borró después; `scores` de `neon-ascent` queda vacía.

**Asesores de seguridad:** solo avisos ya existentes: `submit_score` ejecutable por `anon`/`authenticated` (intencional, documentado en CLAUDE.md) y `public.rls_auto_enable()` con el mismo aviso, función que no crea ninguna migración del repositorio (creada desde el panel; conviene revisarla aparte). La migración de SPEC 10 no añade avisos.

## Prueba en un móvil real (2026-12-21)

El usuario jugó una partida completa en su teléfono, por la Wi-Fi, contra el build de producción servido desde el PC (`npx next start -H 0.0.0.0`, ver "Probar en un móvil" en el `README.md` de la raíz).

![Partida terminada en un móvil real](player/real-device/game-over-gamepad.jpg)

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `player/real-device/game-over-gamepad.jpg` | Partida jugada solo con táctil hasta el nivel 5 (426 m, 1036 puntos), con drones y tramos peligrosos ya activos; GAME OVER con la causa "DERRIBADO POR UN DRON" y el resumen "426 m · 1036 PUNTOS" dentro del pozo, con su panel. | ✅ |
| (misma) | Pantalla inmersiva: sin barra de navegación; HUD compacto con PAUSA, COLORES, ARCADE VAULT (flecha SVG), FIN y SALIR en dos filas de botones de 44 px, sin la fila de datos; HUD del canvas con PUNTOS, NV y metros sin solaparse. | ✅ |
| (misma) | Mando compacto bajo el CRT, separado de la pantalla: cruceta con ↓ atenuado y botones B y A, sin tiras ni START/SELECT; HUD, pantalla y mando caben a la vez sin desplazar. | ✅ |

Confirma en un dispositivo real lo medido con Playwright a 390×844. Sigue pendiente comprobar el sonido en un iPhone.

## Pendientes resueltos después (2026-12-21)

- **Hallazgo 2, modal de GAME OVER a 390 px y zoom de iOS:** resuelto en `docs/evidence/game-over-modal-retro-pad/`.
- **Color del mando en `retro`:** resuelto con el tema `.gp-phosphor` (verde), en la misma carpeta.
