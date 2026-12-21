# Memoria de skin-designer — skins por juego (classic, neon, retro)

Lee esto antes de proponer; añade una fila por sugerencia al terminar.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Estado de la plataforma (2026-12-21)
Juegos implementados (no proponerlos de nuevo): `asteroids` METEOR STORM (SHOOTER), `falling-blocks` FALLING BLOCKS (PUZZLE), `brick-breaker` BRICK BREAKER (ARCADE), `snake` NEON SNAKE (ARCADE). En spec (Borrador): `neon-ascent` NEON ASCENT (PLATFORM, `specs/10-neon-ascent-game.md`), que trae sus 3 skins como datos. Prioridades (2026-12-21): llenar el catálogo y abrir categorías nuevas; jugable en móvil obligatorio; VERSUS aparcada; sin límites de tamaño ni de temática.
No existe sistema de skins global todavía (selector + preferencia): sigue pendiente su spec.

## Notas
- [Carpeta de diseños de skins](project_skin-designs-folder.md) — los diseños por juego van en `references/templates/games with themes/<id>/` (README + preview.html)

## Matriz de cobertura
| Juego | classic | neon | retro |
|---|---|---|---|
| asteroids | ✅ (actual) | ❌ | ❌ |
| falling-blocks | ✅ (actual) | ❌ | ❌ |
| brick-breaker | ✅ (actual) | ❌ | ❌ |
| snake | ✅ (actual) | ❌ | ❌ |
| neon-ascent | parcial (diseñada, sin implementar) | parcial (diseñada) | parcial (diseñada) |

## Registro de sugerencias
| Fecha | Sugerencia | Juego/ámbito | Puntos | Estado | Ref |
|---|---|---|---|---|---|
| 2026-12-21 | classic: tokens del portal; cian = agarrable (paredes y repisas), magenta = mortal, amarillo = rayo/orbes, verde solo la chispa; shock encendida con cara magenta | neon-ascent | 92 | aceptada | `references/templates/games with themes/neon-ascent/` |
| 2026-12-21 | neon: fondo `#14052c`→`#07020f` con rejilla en túnel, tubos dobles cian con glow pre-pintado en sprites, chispa blanca con estela verde, rayo apagado violeta `#9d6bff` | neon-ascent | 91 | aceptada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | retro «Fósforo de pozo» (`#031a09` `#0b4a1d` `#2fa84f` `#b6f5a0`), rejilla de 4 px, ladrillos, marea en tablero, orbe = cruz, dron = aro con puntas | neon-ascent | 85 | aceptada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | Aviso eléctrico como zigzag discontinuo estático en vez de parpadeo (> 3 Hz en 0,4 s) | neon-ascent | — | aceptada | `specs/10-neon-ascent-game.md` (Skins) |
| 2026-12-21 | Elegir skin sin sistema global: `?skin=` leído tras montar en `NeonAscentPlayer`, sin persistencia (opción B) | neon-ascent | — | aceptada | `specs/10-neon-ascent-game.md` (Convenciones → Skin) |
