# Memoria de mobile-porter — auditoría móvil y PWA

Lee esto antes de proponer; añade una fila por sugerencia al terminar.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Estado de la plataforma (2026-12-21)
Juegos implementados (no proponerlos de nuevo): `asteroids` METEOR STORM (SHOOTER), `falling-blocks` FALLING BLOCKS (PUZZLE), `brick-breaker` BRICK BREAKER (ARCADE), `snake` NEON SNAKE (ARCADE), `neon-ascent` NEON ASCENT (PLATFORM, 420×640, SPEC 10; implementado sin commit en la rama `spec-10-neon-ascent-game` el 2026-12-21). `circuit-cross` CIRCUIT CROSS (ARCADE, 420×560, SPEC 15; sin commit en `spec-15-circuit-cross-game` el 2026-12-21; inmersivo como neon-ascent: deslizar + mando). Desde los SPECs 11–14 (rama `spec-14-snake-mobile-gamepad`, auditada el 2026-12-21) **los 6 juegos son inmersivos (`compact home pad`) y se juegan enteros con el táctil**; el mando llega al canvas solo por `padBus` (`read()` pulsaciones, `held()` mantenidos). Prioridades (2026-12-21): llenar el catálogo y abrir categorías nuevas; jugable en móvil obligatorio; VERSUS aparcada (solo juegos de un jugador); sin límites de tamaño ni de temática.
Sigue sin manifest/PWA (sin `app/manifest.ts`, sin `export const viewport` ni `themeColor` en `app/layout.tsx`).
Herramienta: si no está el MCP de Playwright, `playwright-core` en el scratchpad + Chromium de `%LOCALAPPDATA%/ms-playwright/chromium-1243` (ver plan).

## Planes
- [Plan de auditoría post-implementación SPEC 10](plan-auditoria-spec-10.md) — ejecutado el 2026-12-21; informe en `docs/evidence/spec-10/README.md`. Plantilla para cualquier juego inmersivo.
- SPEC 15 auditado el 2026-12-21: `docs/evidence/spec-15/README.md`. Método: posición del personaje leída por píxeles del canvas antes/después de cada gesto; gestos con CDP `Input.dispatchTouchEvent`; `playwright-core` de `C:/Users/Prueb/dev-deps/Vector-Break` + `chromium-1243/chrome-win64/chrome.exe` (no hay Python en esta máquina: usar node).
- Rama integrada 11–14 auditada el 2026-12-21: `docs/evidence/mobile-audit-2026-12-21/README.md`; scripts `scratchpad/pw/mobile-porter/audit.cjs` y `smoke2.cjs` (smoke de NEON SNAKE: centroide del color de la cabeza `#b6ffd9`, tras la intro; CIRCUIT CROSS: `.hud-stat` textContent, ↑ = +10). Un diff de píxeles de todo el canvas no sirve en juegos que se mueven solos.

## Registro de sugerencias
| Fecha | Hallazgo | Pantalla/juego | Prioridad | Estado | Ref |
|---|---|---|---|---|---|
| 2026-12-21 | Plan de auditoría post-implementación de SPEC 10 | player / neon-ascent | — | implementada | plan-auditoria-spec-10.md |
| 2026-12-21 | Presupuesto de altura del modo compacto irreal → ocultar stats, quitar `.crt-bottom`, márgenes 8 | spec 10 / neon-ascent | 4 | implementada (medido: mando acaba en 826 ≤ 844) | evidence spec-10 |
| 2026-12-21 | `.hud-actions` sin `flex-wrap` → scroll horizontal | Hud / neon-ascent | 3 | implementada (solo en compacto) | globals.css l. 1844 |
| 2026-12-21 | Botones `.btn` ≈ 41 px de alto (< 44) | player (todos) | 6 | propuesta (en compacto ya miden 44; el modal y el HUD de escritorio siguen a 41) | globals.css l. 245 |
| 2026-12-21 | `orientation: landscape` salta con el teclado de Android → usar `screen.orientation` y no mostrarlo con el modal | neon-ascent | 4 | implementada | ArcadePlayer.tsx l. 91 |
| 2026-12-21 | Falta acción `pause` (solo `togglePause`) | play-state | 3 | implementada (con test) | play-state.ts |
| 2026-12-21 | Spec 10: "200 px reservados" vs "336 px" | spec 10 | 1 | implementada (ahora 354 en los dos sitios) | — |
| 2026-12-21 | Input del modal de 14 px → zoom en iOS | modal (todos) | 9 | implementada (PR #32, columna ≤620 px, 16 px, botones 44 px) | globals.css l. 820 |
| 2026-12-21 | Sin `export const viewport` / themeColor / manifest; safe areas | layout / PWA | 3 | propuesta | app/layout.tsx |
| 2026-12-21 | Etiquetas `--ink-faint` ≈ 2.3:1 | player (todos) | 6 | propuesta | globals.css l. 667 |
| 2026-12-21 | GUARDAR PUNTUACIÓN se sale del modal a 390 (borde derecho en 425,8): `.input-row` sin wrap e input sin `min-width: 0` | modal (todos) | Alta×3 = 9 | implementada (medido en spec 15: botones 312×44 dentro del modal) | globals.css l. 817; H-A |
| 2026-12-21 | `scrollWidth` 396 a 390 en todas las rutas con `.av-nav`; la causa es el botón `.hamburger` (borde derecho en 396,3), recortado 6 px | shared/nav (todas) | Alta×3 = 9 | propuesta (sigue en la auditoría del 2026-12-21: gap 12 + auth-btn margin 0 a ≤420) | H-D; mobile-audit-2026-12-21 H-1 |
| 2026-12-21 | "GIRA EL MÓVIL" también en tablets en horizontal (1024×768): limitar a `min(screen.w,h) ≤ 620` | neon-ascent | Alta×1 = 3 | implementada (`PHONE_MAX_SHORT_SIDE_PX`) | ArcadePlayer.tsx l. 81; H-2 |
| 2026-12-21 | Mando en escritorio: A/B bajan a una 2.ª fila (`.gp-body` 1fr 1fr con 3 columnas) → `1fr auto 1fr` en > 620 px | neon-ascent (Gamepad) | Media×1 = 2 | implementada (`@media (min-width: 621px)`) | H-1 |
| 2026-12-21 | Glifo ◂ casi invisible con Press Start 2P → "<" o SVG | Hud / neon-ascent | 2 | implementada (SVG `BackArrow`) | Hud.tsx; H-3 |
| 2026-12-21 | Botones del HUD compacto a 9 px → 10 px | Hud / neon-ascent | 2 | implementada | globals.css; H-4 |
| 2026-12-21 | La rejilla del HUD compacto se recoloca al pausar (FIN salta) → rejilla fija de 6 columnas | Hud / neon-ascent | 2 | implementada | H-5 |
| 2026-12-21 | Carteles del canvas más anchos que el pozo (`W-40`), sin fondo, y el intro bajo EN PAUSA | neon-ascent render | 1 | propuesta | render.ts l. 849, 968; H-6/7/8 |
| 2026-12-21 | Retro verde frente al mando `gp-cabinet` ámbar → tema de mando "fósforo" en el spec de skins | neon-ascent / skins | 1 | implementada (`.gp-phosphor`, PR #32) | H-9 |
| 2026-12-21 | Audio desbloqueado fuera del gesto con solo el mando (iOS) | neon-ascent | 1 | implementada (`pad.onGesture`) | H-10 |
| 2026-12-21 | Spec 10: ancho mínimo 310 (l. 365) vs 330 (l. 478); medido 321,6 | spec 10 | 1 | propuesta | H-11 |
| 2026-12-21 | Corrección: `brick-breaker` NO admitía táctil (solo `mousemove`) | brick-breaker | — | implementada (SPEC 13: arrastre con captura + mando) | spec 13 |
| 2026-12-21 | Mando + modo compacto + sin Nav en METEOR STORM | asteroids | 8 | implementada (SPEC 11, rama integrada) | specs/11-asteroids-mobile-gamepad.md |
| 2026-12-21 | Mando con autorrepetición (DAS/ARR) en FALLING BLOCKS | falling-blocks | 8 | implementada (SPEC 12, rama integrada) | specs/12-falling-blocks-mobile-gamepad.md |
| 2026-12-21 | Mando + arrastre de pala con el dedo en BRICK BREAKER | brick-breaker | 8 | implementada (SPEC 13, rama integrada) | specs/13-brick-breaker-mobile-gamepad.md |
| 2026-12-21 | Mando + swipe opcional + HUD del canvas legible en NEON SNAKE | snake | 8 | implementada (SPEC 14, rama integrada) | specs/14-snake-mobile-gamepad.md |
| 2026-12-21 | Forma común de botones mantenidos: `PadHeld` (Record), `EMPTY_PAD_HELD`, `setPadHeld`, `Gamepad.onRelease`; HUD compacto 2×2 sin COLORES | player (compartido) | — | implementada sobre `PadBus` (`hold`/`held()`/`releaseAll`; no hay prop `padHeld`) | pad-bus.ts |
| 2026-12-21 | Pendiente: layout apaisado con el mando a los lados para los 3 juegos apaisados (hoy aviso GIRA EL MÓVIL) | asteroids / brick-breaker / snake | 3 | propuesta (spec compartido futuro) | specs 11, 13, 14 |
| 2026-12-21 | Spec 15: jugable entero en táctil (cruceta, A/B, toque y deslizar en 4 direcciones, verificado por píxeles); sin bloqueantes | circuit-cross | — | dato verificado | evidence spec-15 |
| 2026-12-21 | La página se desplaza 65 px durante la partida (Footer bajo el mando) → `Footer` null en `IMMERSIVE_PATHS` | neon-ascent / circuit-cross | Media×2 = 4 | implementada (`Footer` null en rutas inmersivas; `scrollHeight` = 844 en los 6) | Footer.tsx |
| 2026-12-21 | Textos del canvas < 10 px a 390: pista y causa (base 9) 8,6 px, BATERÍA (base 8) 7,8 px → base 10 | circuit-cross render | Media×1 = 2 | propuesta | render.ts:447/517/537; spec-15 H-1 |
| 2026-12-21 | Mando bajo el pliegue en escritorio (1440×900 y 1280×720) | neon-ascent / circuit-cross | Baja×2 = 2 | rechazada (2026-12-21: el usuario elige mantenerlo; en escritorio se juega con teclado, como decidió SPEC 10. Con mando compacto la pantalla bajaría a ~360 px y para que quepa entero, a ~260 px) | spec-15 H-3 |
| 2026-12-21 | `.btn:hover` se queda pegado tras un toque (COLORES) → `@media (hover: hover)` | HUD (todos) | Baja×2 = 2 | implementada en compacto (`@media (hover: none)`) | globals.css:1887 |
| 2026-12-21 | Nota: toque en PAUSA < 100 ms después de deslizar no genera click en emulación CDP; comprobar en teléfono real | circuit-cross | — | por verificar | spec-15 notas |
| 2026-12-21 | Auditoría de la rama integrada 11–14: los 6 juegos pasan (390/360/844/1440, toque CDP); sin bloqueantes | todos | — | dato verificado | docs/evidence/mobile-audit-2026-12-21 |
| 2026-12-21 | Caja del nombre del modal a 312×23 a ≤620 (`flex: 1` en `.input-row` en columna le gana a `height: 44`) → `flex: none` | modal (todos) | Media×3 = 6 | propuesta | globals.css:847/1980; H-2 |
| 2026-12-21 | Enter/Espacio en un botón del mando con foco lo deja mantenido para siempre (`onPad` hace `hold` y el teclado nunca llama a `onRelease`) → `onRelease` después de `onPress` en la rama de teclado | asteroids / falling-blocks / brick-breaker | Media×2 = 4 | propuesta | Gamepad.tsx:110; ArcadePlayer.tsx:199; H-3 |
| 2026-12-21 | Juegos 4:3 a 390×844: unos 230 px vacíos bajo el mando, que queda a media pantalla → anclarlo abajo en compacto | asteroids / brick-breaker / snake | Baja×2 = 2 | propuesta | H-4 |
| 2026-12-21 | Protecciones del canvas desiguales (falta `onContextMenu` en asteroids y brick-breaker; falta `WebkitTouchCallout` en asteroids y falling-blocks) | 3 juegos | Baja×2 = 2 | propuesta | H-5 |
| 2026-12-21 | Textos del canvas de 6–7 px a 360×640 en los juegos verticales (columna CONTROLS de falling-blocks) | falling-blocks / neon-ascent / circuit-cross | Baja×2 = 2 | propuesta | H-6 |
| 2026-12-21 | Los specs 11–14 siguen describiendo la prop `padHeld` (el código usa `PadBus`); `padPresses` es código muerto en NA y CC | docs / contrato | Baja×2 = 2 | propuesta | H-7, H-8 |
| 2026-12-21 | iOS: ¿suena BRICK BREAKER (`HTMLAudio` desde el bucle, sin `onGesture`) jugando solo con el táctil? | brick-breaker | — | por verificar | mobile-audit-2026-12-21 |
