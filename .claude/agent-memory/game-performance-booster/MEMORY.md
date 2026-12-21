# Memoria de game-performance-booster — rendimiento por juego

Lee esto antes de auditar; al terminar añade tus hallazgos y actualiza los valores medidos.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Problemas ya resueltos (no deben reaparecer en ningún juego)
| Problema | Cómo se resolvió | Origen |
|---|---|---|
| `onStats` en cada fotograma (60 renders/s del HUD de React) | Notificar solo cuando cambian score, lives o level; `onGameOver` una vez | `specs/05-asteroids-game.md` |
| Bucles propios, `dt` enorme al reanudar | `use-game-loop` compartido: rAF, `dt` ≤ 0,05 s, `dt = 0` tras reanudar, cancelado en pausa/desmontaje | `features/arcade/lib/use-game-loop.ts` |
| Glow caro en `neon` | Paredes de cada tipo, estado y lado pintadas una vez en sprites auxiliares; rejilla en canvas fijo; `shadowBlur` en vivo solo en figura, orbes, drones y cresta; ×`glowMobile` (0,5) con `pointer: coarse` | `specs/10-neon-ascent-game.md` («Rendimiento `neon`») |
| `retro` con efectos caros | Sin `shadowBlur` ni degradados; `imageSmoothingEnabled = false`; redondeo solo al dibujar | SPEC 10 y SPEC 15 |
| Estela dentro del estado del motor | Búfer del canvas fuera del estado, 8 posiciones (3 con `prefers-reduced-motion`) | SPEC 10 |
| Mundo que crece sin límite | Generar hasta `cameraY + 2×H` y descartar lo que queda bajo la marea | SPEC 10 |
| Entradas procesadas en el evento | Acumular toques, teclas y mando hasta el siguiente fotograma (`pad-presses`) | SPEC 10 y SPEC 15 |
| Objetos rápidos que atraviesan al jugador | Subpasos con `dt = 0,05` | SPEC 15 |
| Paleta leída en el bucle | `palette.ts` lee los tokens una vez tras montar; skins resueltas en el mismo efecto | SPEC 10 y SPEC 15 |
| HUD HTML y canvas desincronizados | Ambos HUD salen del mismo `GameStats` | SPEC 05 |

## Valores de referencia (2026-12-21, Next 16.4.6, Chromium headless)
Fuente: `docs/evidence/next-16-4-6-upgrade/README.md` (skin por defecto, 4 s en juego).

| Juego | Móvil 390 (normal / CPU ×4) | Escritorio 1440 (normal / ×4) |
|---|---|---|
| asteroids | 60 / 60 fps | 52 / 48 |
| falling-blocks | 60 / 60 | 55 / 56 |
| brick-breaker | 60 / 60 | 50 / 53 |
| snake | 60 / 60 | 57 / 51 |
| neon-ascent | 60 / 60 | 56 / 53 |
| circuit-cross | 60 / 60 | 56 / 57 |
| circuit-cross (2026-12-21, auditoría propia, **144 Hz**) | 131–144 / 131–138 fps, p95 ≤ 13,9 ms, trabajo hilo principal ≤ 1,6 / ≤ 6,8 ms/fot. | 143–144 / 143–144, p95 7,1 ms, ≤ 0,8 / ≤ 4,7 ms/fot. |

**Ojo:** el Chromium headless de esta máquina puede ir a 144 Hz (no 60). Compara por trabajo del hilo principal por fotograma (CDP `Performance.getMetrics` TaskDuration / fotogramas) y anota la frecuencia. Usa entradas que mantengan vivo al jugador (en circuit-cross los toques en el canvas = saltar arriba → muere en segundos y el bucle se para en GAME OVER) y cuenta `fillRect` por fotograma para verificar que el bucle pinta. Script reutilizable: `perf2.mjs` del scratchpad de la sesión (no versionado); `playwright-core` 1.66.1 con `executablePath` a `ms-playwright/chromium-1243`.

Móvil: p95 16,7 ms en todos. Escritorio: p95 ~33 ms en todos por el compositor headless (no es un fallo del juego).

Carga con 4G lenta (150 ms, 1,6 Mbps) y CPU ×4:

| Ruta | FCP | LCP | TBT | CLS |
|---|---|---|---|---|
| `/juegos/circuit-cross/jugar` | 956 ms | 1220 ms | 83 ms | 0 |
| `/juegos/neon-ascent/jugar` | 952 ms | 1220 ms | 92 ms | 0 |
| `/juegos/asteroids/jugar` | 960 ms | 960 ms | 119 ms | 0 |
| `/juegos/circuit-cross/jugar` (2026-12-21, auditoría; 3 pasadas) | 952–964 ms | 1200–1208 ms | 129–153 ms¹ | 0 |

¹ Mi TBT aproximado (tareas largas − 50 ms tras FCP hasta load + 4 s) sale más alto que la referencia también para neon-ascent en la misma sesión (113–185 ms): mide siempre un control. JS circuit-cross 153 KB, total 259 KB.

Conteo de llamadas al canvas por fotograma (móvil, en juego): circuit-cross 244 (classic/neon) / 364 (retro), 42 con `shadowBlur` en neon (**tras SPEC 16: 60 / 58, 3 con `shadowBlur`, 0 `measureText`, 0 degradados; bucle rAF móvil ×4 0,84 / 0,91 / 0,58 ms**); neon-ascent 41–92 (553 retro), 4 con `shadowBlur` en neon.

JS por página: 150–167 KB comprimidos; total 250–318 KB.

## Registro de hallazgos
| Fecha | Juego | Skin | Hallazgo | Severidad | Estado | Referencia |
|---|---|---|---|---|---|---|
| 2026-12-21 | circuit-cross | todas | Tablero estático (muro, tierra, carretera, líneas de carril) repintado cada fotograma; 2 `createLinearGradient`/fotograma en neon → capa fija en canvas auxiliar por skin (`render.ts:67-131`) | Media (6) | implementada (SPEC 16, sin commit aún) | `specs/16-circuit-cross-performance.md` (prioridad 2); `docs/evidence/perf-circuit-cross-2026-12-21/` |
| 2026-12-21 | circuit-cross | todas | `stepCross` clona todo el estado por fotograma (~50 objetos: `cloneLanes` + bot/docks/events) → variante en el sitio para el canvas (`state.ts:329-337`, `lanes.ts:122-124`) | Media (6) | implementada (SPEC 16, sin commit aún) | SPEC 16 (prioridad 4) |
| 2026-12-21 | circuit-cross | neon | 42 dibujos con `shadowBlur` por fotograma (vehículos, barcazas, glitch, puertos, HUD, batería) vs 4 en neon-ascent → sprites con glow por tipo/largo/sentido; glow vivo solo BIT, paquete y carteles (`render.ts:57-61` y llamadas) | Media (4) | implementada (SPEC 16, sin commit aún) | SPEC 16 (prioridad 3) |
| 2026-12-21 | circuit-cross | todas | HUD y batería redibujados con 5 `measureText` + 2 `font`/fotograma; `fitFont` por fotograma en carteles; scanlines retro 131 `fillRect` → cachear HUD, memoizar `fitFont`, scanlines en canvas (`render.ts:389-438`, `:347-365`, `:476-479`) | Baja (3) | implementada (SPEC 16, sin commit aún) | SPEC 16 (prioridad 5) |
| 2026-12-21 | circuit-cross | todas | ~20 `setLineDash([..])` con array nuevo por fotograma; `forEach`/`some`/`find` en bucle → constantes de módulo y `for` (`render.ts:90,123,240,246`) | Baja (3) | implementada (SPEC 16, sin commit aún) | SPEC 16 (prioridad 5) |
| 2026-12-21 | compartido (ArcadePlayer/Gamepad; circuit-cross y neon-ascent) | todas | Cada pulsación del mando virtual da fotogramas de 40–90 ms con CPU ×4 en móvil (no con teclado ni toques en el canvas): `setPadPresses` + `setHeld` re-renderizan todo el reproductor → confirmar con React Profiler; `memo` de Hud/CrtScreen/Canvas o pulsaciones por ref/emisor (`ArcadePlayer.tsx:123,171-174`, `Gamepad.tsx:89`) | Media (6) | implementada (SPEC 16, PadBus: 0 renders de React por toque; los picos de headless con toques sintéticos siguen, también en main) | SPEC 16 (prioridad 1); `neonAscentPadControl` en report.json |
| 2026-12-21 | circuit-cross | todas | `AudioContext` no se suspende en pausa (solo se cierra al desmontar) → `suspend()`/`resume()` en el efecto de `paused` (`cross-audio.ts`, `CircuitCrossCanvas.tsx:112-116`) | Baja (3) | implementada (SPEC 16, sin commit aún) | SPEC 16 (prioridad 5) |

## Lecciones de SPEC 16 (2026-12-21)

- **Mide el bucle, no solo `TaskDuration`.** Con DPR 3, ~5 ms por fotograma con CPU ×4 son entrada, estilo, composición y subida del canvas, que no dependen del juego. Envuelve `requestAnimationFrame` (script `docs/evidence/spec-16/scripts/loopcost.mjs`) para medir lo que el juego controla, y no fijes criterios del tipo «≤ 80 % de `TaskDuration`».
- **Picos con toques sintéticos en headless.** `touchscreen.tap` sobre un botón del mando da picos de 35–90 ms (EventDispatch y FinishPaintRenderPass en la GPU), también en main y en neon-ascent; el primer toque, que crea el `AudioContext`, es el peor. Haz un toque de calentamiento y compara con un control antes de reportarlo.
- **Un canvas auxiliar no hereda `letter-spacing`.** El canvas visible hereda el CSS (body 0.01em → 0.14px), aunque `ctx.letterSpacing` lea `''`; uno fuera del DOM usa 0px. Al cachear texto, copia `getComputedStyle(canvas).letterSpacing`. Probablemente afecta al HUD cacheado de neon-ascent (pendiente de comprobar).
- **Contornos finos en sprite.** Las líneas discontinuas de 1–2 px se emborronan en sprite a medio píxel: si no tienen glow, dibújalas en vivo.
- **Paridad determinista.** `page.clock.install` + `pauseAt` + `runFor` (la semilla depende de `Date.now()`); diff por umbral (> 2, > 24) porque el glow en sprite cambia el halo 1–2 niveles.
