# Memoria de skin-designer — skins por juego (classic, neon, retro)

Lee esto antes de proponer; añade una fila por sugerencia al terminar.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Estado de la plataforma (2026-12-21)
Juegos implementados (no proponerlos de nuevo): `asteroids` METEOR STORM (SHOOTER), `falling-blocks` FALLING BLOCKS (PUZZLE), `brick-breaker` BRICK BREAKER (ARCADE), `snake` NEON SNAKE (ARCADE), `neon-ascent` NEON ASCENT (PLATFORM, SPEC 10, 3 skins como datos). En rama `spec-15-circuit-cross-game` (sin commit, 2026-12-21): `circuit-cross` CIRCUIT CROSS (cruce de carriles 420×560, SPEC 15), 3 skins como datos en `engine/skins.ts` con el patrón de NEON ASCENT. Prioridades (2026-12-21): llenar el catálogo y abrir categorías nuevas; jugable en móvil obligatorio; VERSUS aparcada; sin límites de tamaño ni de temática.
No existe sistema de skins global todavía (preferencia guardada): cada juego nuevo copia el patrón por juego (`?skin=` + COLORES/SELECT + contexto propio). Sigue pendiente su spec.

## Notas
- [Carpeta de diseños de skins](project_skin-designs-folder.md) — los diseños por juego van en `references/templates/games with themes/<id>/` (README + preview.html)

## Matriz de cobertura
| Juego | classic | neon | retro |
|---|---|---|---|
| asteroids | ✅ (actual) | ❌ | ❌ |
| falling-blocks | ✅ (actual) | ❌ | ❌ |
| brick-breaker | ✅ (actual) | ❌ | ❌ |
| snake | ✅ (actual) | ❌ | ❌ |
| neon-ascent | ✅ (SPEC 10, sin auditar) | ✅ (sin auditar) | ✅ (sin auditar) |
| circuit-cross | ✅ 86 (BIT sobre glitch 1.95:1) | parcial 62 (barcazas/HUD sin glow, casi igual a classic, visor 1.34:1) | parcial 81 (batería crítica 1.74:1, paquete = color de BIT, etiqueta HUD 4.15:1 bajo scanlines) |

## Registro de sugerencias
| Fecha | Sugerencia | Juego/ámbito | Puntos | Estado | Ref |
|---|---|---|---|---|---|
| 2026-12-21 | classic: tokens del portal; cian = agarrable (paredes y repisas), magenta = mortal, amarillo = rayo/orbes, verde solo la chispa; shock encendida con cara magenta | neon-ascent | 92 | implementada | `references/templates/games with themes/neon-ascent/` |
| 2026-12-21 | neon: fondo `#14052c`→`#07020f` con rejilla en túnel, tubos dobles cian con glow pre-pintado en sprites, chispa blanca con estela verde, rayo apagado violeta `#9d6bff` | neon-ascent | 91 | implementada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | retro «Fósforo de pozo» (`#031a09` `#0b4a1d` `#2fa84f` `#b6f5a0`), rejilla de 4 px, ladrillos, marea en tablero, orbe = cruz, dron = aro con puntas | neon-ascent | 85 | implementada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | Aviso eléctrico como zigzag discontinuo estático en vez de parpadeo (> 3 Hz en 0,4 s) | neon-ascent | — | implementada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | Elegir skin sin sistema global: `?skin=` leído tras montar en `NeonAscentPlayer`, sin persistencia (opción B) | neon-ascent | — | implementada | `specs/10-neon-ascent-game.md` (Convenciones → Skin) |
| 2026-12-21 | Auditoría: `bot.outline` oscuro (classic `--bg`, neon `#07020f`, retro F0) alrededor de BIT y del paquete que lleva; BIT sobre glitch sólido 1.95 / 2.39 / 2.42:1 y paquete sobre BIT 1.23 / 1.09 / 1.0:1 | circuit-cross (3 skins) | — | propuesta | render.ts:286-300 |
| 2026-12-21 | neon: visor `#07020f` con ojos verdes (hoy visor verde sobre blanco 1.34:1); glow en barcazas (spec dice 10, render no llama a glow) y en HUD/carteles (spec dice 8) | circuit-cross | 62 | propuesta | skins.ts:86, render.ts:195, 362 |
| 2026-12-21 | neon: identidad propia frente a classic: rejilla cian real en el flujo (hoy rayas al 12 %, 1.23:1), autopista con degradado violeta, barcazas solo contorno | circuit-cross | — | propuesta | render.ts:73-123 |
| 2026-12-21 | retro: batería crítica F3 segmentada (no F1, 1.74:1), paquete con contorno F0 o en cruz, scanlines solo en el tablero (etiqueta F2 baja a 4.15:1), sin globalAlpha (5º tono en puerto ocupado y aviso glitch) | circuit-cross | 81 | propuesta | skins.ts:112-114, render.ts:146, 224, 509 |
| 2026-12-21 | Añadir `bg2`/`bg3` a `ArcadePalette` para no duplicar `BG3` en cada skins.ts | plataforma | — | propuesta | palette.ts, skins.ts:42 |
