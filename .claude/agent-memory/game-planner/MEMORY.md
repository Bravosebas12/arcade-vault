# Memoria de game-planner — juegos nuevos para la plataforma

Lee esto antes de proponer; añade una fila por sugerencia al terminar.
Estados: `propuesta` · `aceptada` · `rechazada` (con motivo) · `implementada` (spec/PR).
Si el registro supera ~150 líneas, mueve las filas antiguas a `archivo-<año>.md` y enlázalo aquí.

## Estado de la plataforma (2026-12-21)
Juegos implementados (no proponerlos de nuevo): `asteroids` METEOR STORM (SHOOTER), `falling-blocks` FALLING BLOCKS (PUZZLE), `brick-breaker` BRICK BREAKER (ARCADE), `snake` NEON SNAKE (ARCADE). Prioridades (2026-12-21): llenar el catálogo y abrir categorías nuevas; jugable en móvil obligatorio (hoy solo `brick-breaker` tiene táctil); VERSUS aparcada (solo juegos de un jugador); sin límites de tamaño ni de temática. `references/started-games/` (02–05) ya está todo portado: cualquier juego nuevo se diseña desde cero.

## Registro de sugerencias
| Fecha | Sugerencia | Juego/ámbito | Puntos | Estado | Ref |
|---|---|---|---|---|---|
| 2026-12-21 | NEON ASCENT (`neon-ascent`, cat. nueva PLATFORM): saltador vertical infinito, salto automático, arrastre horizontal con el pulgar; canvas 420×640; `max_score` 1000000 (tope generoso) | juego nuevo | 94 | propuesta | recomendación principal |
| 2026-12-21 | SKY SHIELD (`sky-shield`, cat. nueva DEFENSE): defensa antimisiles por oleadas, tocar donde detonar; canvas 480×640; `max_score` 1000000 | juego nuevo | 88 | propuesta | alternativa 1 |
| 2026-12-21 | PULSE LANES (`pulse-lanes`, cat. nueva RHYTHM): notas en 3 carriles con ritmo procedural WebAudio, tocar el carril; canvas 420×640 | juego nuevo | 83 | propuesta | alternativa 2; riesgo: latencia de audio en móvil |
