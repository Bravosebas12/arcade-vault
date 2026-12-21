# Memoria de game-jam — propuestas de game jam

Lee esto antes de proponer; añade una fila por sugerencia al terminar.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Estado de la plataforma (2026-12-20)
Juegos implementados (no proponerlos de nuevo): `asteroids` METEOR STORM (SHOOTER), `falling-blocks` FALLING BLOCKS (PUZZLE), `brick-breaker` BRICK BREAKER (ARCADE), `snake` NEON SNAKE (ARCADE). Prioridades (2026-12-21): llenar el catálogo y abrir categorías nuevas; jugable en móvil obligatorio (hoy solo `brick-breaker` tiene táctil); VERSUS aparcada (solo juegos de un jugador); sin límites de tamaño ni de temática.
Esta memoria la escribe la skill `/game-jam` (no los participantes en paralelo).

## Temas jugados
| Fecha | Tema | Elegida | Spec |
|---|---|---|---|
| 2026-12-21 | NEON ASCENT (`neon-ascent`, PLATFORM): 3 variantes del juego principal del TODO | C (salto de pared) | `specs/10-neon-ascent-game.md` |

## Registro de sugerencias
| Fecha | Sugerencia | Juego/ámbito | Puntos | Estado | Ref |
|---|---|---|---|---|---|
| 2026-12-21 | NEON ASCENT A: salto automático, arrastre horizontal, bordes conectados, drones pisables | `neon-ascent` (PLATFORM) | 96 auto / 93 revisada | rechazada: se eligió C; el salto automático engancha menos y es lo más visto del género | `specs/game-jam/10-neon-ascent-game-a-auto-jump.md` |
| 2026-12-21 | NEON ASCENT B: salto cargado (mantener/soltar), parábola guía, aterrizaje PERFECTO + combo, pantalla que sube sola | `neon-ascent` (PLATFORM) | 93 auto / 88 revisada | rechazada: se eligió C; el pulgar tapa la guía y el `max_score` se alcanza demasiado pronto | `specs/game-jam/10-neon-ascent-game-b-charged-jump.md` |
| 2026-12-21 | NEON ASCENT C: pozo con salto de pared a un toque, marea láser que sube, paredes heladas/electrificadas | `neon-ascent` (PLATFORM) | 96 auto / 94 revisada | aceptada | `specs/10-neon-ascent-game.md` |
