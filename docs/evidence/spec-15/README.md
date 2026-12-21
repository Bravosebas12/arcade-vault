# SPEC 15 — CIRCUIT CROSS: auditoría móvil y capturas

Fecha: 2026-12-21 · Rama `spec-15-circuit-cross-game` (árbol sin commit) · Servidor de producción en `http://localhost:3115`.
Herramienta: `playwright-core` 1.63 con Chromium 1243 (el MCP de Playwright no estaba disponible). En los contextos móviles se usó `hasTouch` + `isMobile`; los gestos se enviaron como toques reales por CDP (`Input.dispatchTouchEvent`), no como clics. Las capturas en bruto están en `.playwright-screenshots/player/circuit-cross/` y `.playwright-screenshots/game-detail/circuit-cross/`. Las medidas están en `player/audit-report.json` y `player/mobile-390/layout.styles.json`.

Alcance: que el código siga el diseño (prototipo, bloque GAMEPAD, pantalla inmersiva de SPEC 10) y el spec, y capturas a 390, 1440 y 1280. No es una auditoría de todo el sitio.

## Veredicto

**Se puede jugar entero con el dedo: no hay bloqueantes.** Todas las entradas táctiles mueven a BIT exactamente una casilla (posición leída de los píxeles del canvas antes y después de cada gesto):

| Entrada (táctil, 390×844) | Antes → después (col, fila) | ✓ |
| --- | --- | --- |
| Cruceta ◀ | (5,13) → (4,13) | ✓ |
| Deslizar → 80 px | (4,13) → (5,13) | ✓ |
| Deslizar ← 80 px | (5,13) → (4,13) | ✓ |
| Cruceta ▶ | (4,13) → (5,13) | ✓ |
| A (Avanzar) | (5,13) → (5,12) | ✓ |
| Cruceta ▼ | (5,12) → (5,13) | ✓ |
| Toque corto en el canvas | (5,13) → (5,12) | ✓ |
| Deslizar ↓ 60 px | (5,12) → (5,13) | ✓ |
| Cruceta ▲ / deslizar ↑ | BIT avanza al tráfico y muere (se esperaba) | ✓ |
| Ratón: arrastrar → en el canvas / clic en ◀ (1440 y 1280) | (5,13) → (6,13) → (5,13) | ✓ |

Después de todos los gestos: `scrollX = scrollY = 0`, `visualViewport.scale = 1` (tocar el canvas no hace zoom ni desplaza la página). En pausa, la cruceta y los gestos no mueven a BIT. COLORES con el dedo cambia la skin sin pausar (`?skin=neon` → mando `gp-vapor`, `?skin=retro` → `gp-phosphor`). Sin `Nav` en `/juegos/circuit-cross/jugar` (`.av-nav` no está en ningún viewport). No hubo errores de consola.

## Capturas

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| [player/mobile-390/intro.png](player/mobile-390/intro.png) | Cartel "¡CRUZA!" + "FLECHAS O DESLIZA PARA MOVERTE"; HUD compacto 3+2; mando compacto | OK (la pista mide 8,6 px en pantalla: H-1) |
| [player/mobile-390/playing.png](player/mobile-390/playing.png) | HUD, CRT y mando a la vez: CRT 374×495, canvas 362×483 (el ancho completo), el mando acaba en 818,7 ≤ 844 | OK |
| [player/mobile-390/after-pad-swipe.png](player/mobile-390/after-pad-swipe.png) | Después de la cruceta y los deslizamientos: BIT ha vuelto a la columna 5, el paquete está en la mediana | OK |
| [player/mobile-390/paused.png](player/mobile-390/paused.png) | PAUSA con el dedo: el botón dice REANUDAR, el tablero se oscurece, sale "EN PAUSA" del CRT y la batería se congela | OK |
| [player/mobile-390/colores-neon.png](player/mobile-390/colores-neon.png) · [colores-retro.png](player/mobile-390/colores-retro.png) | COLORES con el dedo: neon (BIT blanco, carretera violeta, mando vapor) y retro (fósforo, rejilla de 5 px, mando fósforo) | OK (COLORES se queda resaltado después del toque: H-4) |
| [player/mobile-390/canvas-game-over.png](player/mobile-390/canvas-game-over.png) | "GAME OVER" en el canvas con la causa "TE ARROLLÓ UN AERODESLIZADOR" en una línea, sin iconos de vida | OK (causa a 8,6 px: H-1) |
| [player/mobile-390/game-over-modal.png](player/mobile-390/game-over-modal.png) | Modal: input de 16 px a lo ancho de la columna; GUARDAR / JUGAR DE NUEVO / VOLVER de 312×44 dentro del modal (borde derecho en 351) | OK |
| [player/mobile-390/game-over-keyboard-500h.png](player/mobile-390/game-over-keyboard-500h.png) | Teclado virtual simulado (viewport de 390×500) con el foco en el input: los tres botones siguen visibles (el último acaba en 437); no aparece GIRA EL MÓVIL; al enfocar, `visualViewport.scale = 1` | OK |
| [player/mobile-390/playing-390x664.png](player/mobile-390/playing-390x664.png) | Safari con barras (390×664): el canvas baja a 232 px de ancho, el HUD pasa a "000000 / R01", la batería a "BAT"; todo cabe sin scroll | OK |
| [player/mobile-360/playing-360x740.png](player/mobile-360/playing-360x740.png) · [player/mobile-430/playing-430x932.png](player/mobile-430/playing-430x932.png) | 360 y 430 px: sin scroll horizontal (`scrollWidth` igual al ancho), el mando entero visible | OK |
| [player/mobile-844/rotate-notice.png](player/mobile-844/rotate-notice.png) | Teléfono táctil en horizontal (844×390, `landscape-primary`, `pointer: coarse`): "GIRA EL MÓVIL / CIRCUIT CROSS SE JUEGA EN VERTICAL" y el juego en pausa debajo | OK |
| [player/mobile-844/back-portrait.png](player/mobile-844/back-portrait.png) | De vuelta en vertical: el aviso desaparece y el juego sigue en pausa (REANUDAR) hasta que el jugador lo reanuda | OK (como se diseñó) |
| [player/desktop-1440/intro.png](player/desktop-1440/intro.png) · [playing.png](player/desktop-1440/playing.png) | Escritorio: HUD completo (JUGADOR, PUNTUACIÓN, VIDAS ♥♥♥, NIVEL) + COLORES: CLASSIC + ◂ REGRESAR AL ARCADE VAULT; canvas de 420×560 a escala 1 | OK (el mando queda por debajo del pliegue: H-3) |
| [player/desktop-1440/skin-neon.png](player/desktop-1440/skin-neon.png) | Neon: glow, BIT blanco, carretera violeta, "COLORES: NEON", mando vapor | OK (se parece mucho a classic, como ya dijo la auditoría de skins) |
| [player/desktop-1440/skin-retro-full.png](player/desktop-1440/skin-retro-full.png) | Retro a página completa: tablero fósforo, mando `gp-phosphor` con 3 columnas en una fila, leyenda "FLECHAS / WASD MOVER · ESPACIO AVANZAR · P PAUSA", pie | OK |
| [player/desktop-1440/paused.png](player/desktop-1440/paused.png) | Pausa con P | OK |
| [player/desktop-1440/game-over-modal.png](player/desktop-1440/game-over-modal.png) | FIN abre el modal al momento (input y GUARDAR en una fila en escritorio) | OK |
| [player/desktop-1280/playing.png](player/desktop-1280/playing.png) | 1280×720: el CRT se encoge a 315×420 para caber de alto; el pie del CRT pasa a 3 líneas | OK |
| [game-detail/mobile-390/full-page.png](game-detail/mobile-390/full-page.png) | Detalle a 390: portada `.cover-cross`, chips, descripción, JUGAR AHORA 290×63, "SÉ EL PRIMERO…" | OK (`scrollWidth` 396: el fallo ya conocido de la barra de navegación, no de este spec) |
| [game-detail/desktop-1440/app.png](game-detail/desktop-1440/app.png) | Detalle en escritorio | OK |

## Hallazgos (primero los más graves)

Prioridad = Severidad × Alcance (ver el agente `mobile-porter`). **No hay bloqueantes.**

| # | Hallazgo | Dónde | Severidad | Alcance | Prioridad | Propuesta |
| --- | --- | --- | --- | --- | --- | --- |
| H-2 | **La página aún se desplaza 65 px en vertical durante la partida.** Deslizar en el HUD o en la franja de debajo del mando desplaza la página (`scrollY` 0 → 65) porque el `Footer` sigue debajo del mando (`scrollHeight` 909 a 844; 812 a 740). El CRT y el mando se mueven bajo el dedo. Deslizar en el canvas y en el mando no desplaza nada (`touch-action: none`). Pasa en las dos pantallas inmersivas (CIRCUIT CROSS y NEON ASCENT). | `app/layout.tsx:56` (`<Footer />` siempre se monta); `globals.css` `.av-player.av-arena-compact { touch-action: manipulation }` | Media (2) | Varios juegos (2) | 4 | Que el `Footer` haga lo mismo que `Nav` y devuelva `null` en las rutas de `IMMERSIVE_PATHS`, o como mínimo `body:has(.av-arena-compact) footer { display: none }` en vertical a ≤ 620 px. Con eso la página mide la altura de la pantalla y no queda nada que desplazar. |
| H-1 | **Algunos textos del canvas miden menos de 10 px en pantalla.** Con `hudScale`, la pista del cartel inicial y la causa del GAME OVER (base 9) miden 8,6 px de CSS a 390 y 8,9 px a 360. La etiqueta "BATERÍA"/"BAT" (base 8, tope 14) mide 7,8 px a 390 y 7,7 px a 390×664. El HUD de arriba (base 10) sí llega: 10,3 px. | `features/arcade/circuit-cross/engine/render.ts:447` (batería), `:517` (pista), `:537` (causa) | Media (2) | Un juego (1) | 2 | Base 10 en los tres textos y tope 18 en la batería, como en el HUD de arriba (`render.ts:395`). Con base 10 y `hudScale` sin tope, el texto mide 10 px en cualquier ancho de pantalla. A 390 caben las dos frases más largas en una línea (≈ 300 y 325 px lógicos de los 388 disponibles). |
| H-3 | En escritorio el mando queda por debajo del pliegue (a 1440×900 empieza en y = 850 y la cruceta en y = 935; a 1280×720, en 728). El spec lo pone "en PC y en móvil". Con teclado y ratón (arrastrar en el canvas funciona) no hace falta, pero quien lo use con el mando tiene que desplazar la página. Pasa lo mismo en NEON ASCENT. | `arena-fit.ts` (`CHROME_HEIGHT_PX` 300 no cuenta el mando) | Baja (1) | Varios juegos (2) | 2 | Para decidir en un spec futuro de las pantallas inmersivas: aceptarlo (el teclado es el control principal en PC) o reservar el alto del mando en escritorio. No hace falta cambiar nada para este spec. |
| H-4 | En táctil, COLORES (y cualquier `.btn` del HUD) se queda con el estilo `:hover` (texto cian) después del toque, hasta tocar en otro sitio. Es cosmético y lo comparten todos los HUD. | `app/globals.css:269` (`.btn:hover` sin `@media (hover: hover)`) | Baja (1) | Varios (2) | 2 | Envolver los estilos `:hover` de `.btn` del HUD inmersivo en `@media (hover: hover)`, como ya hace el mando (`.av-gamepad` con `hover: none`). Es un añadido documentado; no cambia la regla del prototipo. |

### Notas (no son hallazgos)

- **Toque en PAUSA justo después de deslizar:** en la emulación, si se toca PAUSA menos de 100 ms después de deslizar en el canvas, `pointerdown`/`pointerup` llegan al botón pero Chromium no genera el `click`. A los 300 ms o más funciona siempre. Parece un efecto de los gestos sintéticos de CDP (que no tienen velocidad real) y no se ha podido reproducir de otra forma. Hay que comprobarlo en un teléfono real antes de tratarlo como fallo.
- Los acentos en mayúsculas de Press Start 2P (Í, Ó, Á) son más bajos que el resto de letras ("BATERÍA", "GIRA EL MÓVIL", "PUNTUACIÓN"). Es el diseño de la fuente: el glifo existe y mide 16 px, igual que "I". También pasa en el prototipo.
- La cruceta compacta tiene botones de 46×46 a 3 px en diagonal, y A/B de 64×64 separados 16 px. Es la geometría de cruz del prototipo; cada botón supera los 44 px.
- El HUD del Reproductor oculta las estadísticas en modo compacto; las vidas se ven en el HUD del canvas (iconos de BIT), que es lo que pide el spec (sin `hideLives`). En escritorio, los dos HUD muestran las mismas 3 vidas (♥ en el DOM, iconos en el canvas).
- Para las skins siguen pendientes los mismos puntos opcionales de su auditoría: dar a neon un aspecto más propio (en las capturas se parece mucho a classic) y algunos detalles de retro en la rejilla de 5 px.

## Coherencia del código con el diseño y el spec

| Comprobación | Resultado |
| --- | --- |
| `CircuitCrossPlayer` pasa `arena` 420×560, `compact`, `home`, `pad`, `skin` y no pasa `hideLives` (spec §Móvil) | ✓ `CircuitCrossPlayer.tsx:67-75` |
| Mando: cruceta en 4 direcciones, A/B = avanzar, START = pausa, SELECT = colores; etiquetas "Arriba/Abajo/Izquierda/Derecha/Avanzar/Pausa/Cambiar colores"; marca "CIRCUIT CROSS"; leyenda | ✓ `CircuitCrossPlayer.tsx:18-33`, `state.ts:371` (`padToDir`); `ArcadePlayer.tsx:171-175` |
| Deslizar: `pointerdown` con `preventDefault` + `setPointerCapture`; `pointerup` → `swipeToDir(dx, dy, 20)`; `pointercancel`/`lostpointercapture` descartan; botón derecho ignorado; nada en pausa; `touch-action: none` y `user-select: none` | ✓ `CircuitCrossCanvas.tsx:131-149, 258-278`; `state.ts:378` |
| El audio se desbloquea en `pointerup`, con las teclas y con `pad.onGesture` | ✓ `CircuitCrossCanvas.tsx:124, 144`; `CircuitCrossPlayer.tsx:32` |
| Las pulsaciones del mando se consumen fotograma a fotograma y se descartan al pausar o reiniciar | ✓ `CircuitCrossCanvas.tsx:200-206, 215, 229-237` |
| Modo compacto: la misma fórmula que NEON ASCENT (`--arena-w/h`, 354 px de margen); a 390×844 el canvas ocupa todo el ancho disponible | ✓ medido: canvas de 362 px de ancho (390 − 2×8 − 2×6) |
| GIRA EL MÓVIL: solo en teléfonos táctiles en horizontal (`screen.orientation`, lado corto ≤ 620), pausa y no reanuda solo; no sale con el modal | ✓ `ArcadePlayer.tsx:81-128, 141-144`; capturas en mobile-844 |
| Sin `Nav`: la ruta está en `IMMERSIVE_PATHS` | ✓ `shared/lib/immersive-paths.ts:6` |
| HUD: PAUSA, COLORES, REGRESAR AL ARCADE VAULT (flecha SVG), FIN, SALIR; en compacto, rejilla fija de 6 columnas, 44 px de alto y 10 px de letra | ✓ medido: 113×44 / 174×44, 10 px |
| El mando sigue a la skin (`classic` → `.gp`, `neon` → `.gp-vapor`, `retro` → `.gp-phosphor`) | ✓ medido tras COLORES |
| Textos del canvas escalados con `hud-scale` y partidos en dos líneas | ✓, pero los textos de base 9 y 8 se quedan por debajo de 10 px (H-1) |
| `ArcadePlayer`, `Hud`, `Gamepad` y `Nav` no cambian (spec §Archivos) | ✓ no aparecen en `git status` |

## Correcciones aplicadas después de la auditoría

| Hallazgo | Corrección | Evidencia |
| --- | --- | --- |
| Textos del canvas por debajo de 10 px a 390 (pista de inicio, causa del GAME OVER, "BATERÍA") | Tamaño base 10 escalado con `hud-scale` sin tope de 2 (`render.ts`, `drawBanner` y `drawBattery`) | `player/mobile-390/intro-text-10px.png` |
| Contraste de skins (auditoría de `skin-designer`: BIT y el paquete sobre glitch, visor neon, batería crítica retro, scanlines sobre el HUD) | Contorno oscuro de 2 px en BIT y el paquete, visor oscuro en neon, batería crítica en bloques, scanlines solo sobre el tablero, brillo en barcazas y HUD neon; tests de contraste en `skins.test.ts` | capturas de `player/` |

Resuelto después (2026-12-21, `docs/evidence/immersive-footer-hover/`): el `Footer` ya no se muestra en las pantallas inmersivas y el resaltado de los botones del HUD no se queda pegado en táctil. El mando por debajo del borde de la ventana en escritorio se mantiene por decisión del usuario (se juega con teclado).
