---
name: game-jam
description: Game jam de Arcade Vault. Dado un tema ("juego sobre café"), lanza 3 subagentes game-jam en paralelo que proponen 3 juegos distintos con spec completo; el usuario elige uno y se guarda como spec Borrador.
disable-model-invocation: true
argument-hint: '<tema del juego>'
---

# /game-jam — 3 propuestas en paralelo, eliges una

Tema: **$ARGUMENTS** (si está vacío, pregunta el tema con AskUserQuestion antes de seguir).

## Pasos

1. **Memoria**: lee `.claude/agent-memory/game-jam/MEMORY.md` (temas jugados y propuestas previas) y la tabla **Implemented games** de `CLAUDE.md`.
2. **Ángulos**: elige 3 ángulos claramente distintos para el tema, cada uno con un género/categoría diferente (p. ej. acción/reflejos `ARCADE` o `SHOOTER`, puzzle/estrategia `PUZZLE`, y al menos uno que abra una **categoría nueva**, como RACING, RHYTHM, PLATFORM o DEFENSE). Todos de un jugador y jugables enteros con táctil: **nada de VERSUS** por ahora. Evita repetir mecánicas ya registradas.
3. **Lanza en un solo mensaje** 3 llamadas Agent con `subagent_type: game-jam` (corren en paralelo). Cada prompt incluye: el tema, SU ángulo, los ángulos de los otros dos (para no solaparse), y los títulos/mecánicas previas a evitar.
4. **Compara**: muestra una tabla con las 3 fichas (título, `id`, categoría, gancho, controles, `max_score`, esfuerzo, **puntos de la rúbrica**). Revisa tú las autoevaluaciones con la misma rúbrica del agente `game-jam` (corrige notas infladas y dilo) y recomienda la de mayor total en una línea.
5. **Elige**: AskUserQuestion con las 3 propuestas (recomendada primero) más "Ninguna". Si el usuario quiere mezclar ideas, combina los specs y confirma antes de guardar.
6. **Guarda** la elegida como `specs/NN-<id>-game.md`: `NN` = siguiente número libre en `specs/`, estado `Borrador`, sustituyendo `NN` en el texto. Comprueba que el `id` no exista en `features/arcade/playable.ts`.
7. **Registra** en `.claude/agent-memory/game-jam/MEMORY.md`: una fila en "Temas jugados" y una fila por propuesta en "Registro de sugerencias" con sus puntos (`aceptada` con ruta del spec para la elegida, `rechazada` + motivo breve para las otras, o las 3 `rechazada` si fue "Ninguna").
8. **Cierra** con: ruta del spec, decisiones abiertas que trae el spec y el siguiente paso: revisarlo, cambiar el estado a aprobado y ejecutar `/spec-implement-game NN-<id>-game` (implementa y después audita skins y móvil).

## Reglas
- No escribas código, migraciones ni rutas: solo el spec y la memoria.
- Juegos originales: sin nombres, personajes, arte ni niveles de juegos existentes.
