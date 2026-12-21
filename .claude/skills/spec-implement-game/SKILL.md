---
name: spec-implement-game
description: Implementa un spec de juego aprobado (specs/NN-<id>-game.md) siguiendo el flujo de /spec-impl y, al terminar, lanza uno detrás de otro el agente skin-designer y después mobile-porter, con pausa y confirmación antes de cada uno.
disable-model-invocation: true
argument-hint: <NN-id-game>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(cat:*), Bash(ls:*)
---

# /spec-implement-game — /spec-impl para juegos + skins + móvil

## Contexto de la sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "The specs/ folder does not exist"`

Configuración de ramas:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, no config file)"`

---

## Instrucciones

Argumento recibido: `$ARGUMENTS`

Sigue estas fases en orden estricto. **No avances si la anterior no terminó bien.**

### Fase 0 — Cargar el flujo base de /spec-impl

1. Lee `.claude/skills/spec-impl/SKILL.md` con la herramienta Read. Si no existe, para y dile al usuario que falta la skill `spec-impl` (este comando depende de ella).
2. Ese archivo es la **fuente única** de las fases 1–4 (identificar el spec, validar el estado Aprobado, crear/cambiar a la rama `spec-NN-slug`, implementar paso a paso con pausas). Síguelas **al pie de la letra**, usando `$ARGUMENTS` como su argumento y el contexto de sesión de arriba como el suyo, incluidas todas sus reglas: mensajes de error, nunca commitear, una pausa por paso, no improvisar ante ambigüedades, nada fuera de alcance.
3. Las únicas diferencias son las de las secciones siguientes.

### Añadido a la Fase 1 — Debe ser un spec de juego

- El spec localizado debe ser de un juego: `specs/NN-<id>-game.md`. Si no lo es (p. ej. `06-leaderboard`), para y di: `Este spec no es de un juego. Usa /spec-impl <spec> en su lugar.`
- Anota `NN`, el `id` del juego y su título; los usarás en las fases 5 y 6.

### Cambio en el final de la Fase 4

Cuando termines el último paso del plan, **no** muestres el mensaje final de spec-impl ("All steps of the plan are implemented..."). En su lugar:

```
✅ Todos los pasos del plan están implementados.

Siguiente: auditoría de skins (skin-designer) y después de móvil (mobile-porter),
uno detrás de otro.
```

Pregunta con AskUserQuestion si lanzar `skin-designer` ahora (opciones: lanzar / saltar a mobile-porter / terminar aquí). Espera la respuesta.

### Fase 5 — skin-designer

Lanza **una** llamada Agent con `subagent_type: skin-designer`, en primer plano (no en segundo plano, no en paralelo con nada). El prompt debe incluir:

- Ruta del spec, `id`, título y que el juego **acaba de implementarse** en la rama actual.
- Archivos a revisar: `features/arcade/<id>/` (sobre todo `engine/render.ts` y `components/`), `public/games/<id>/` si existe, `features/arcade/lib/palette`, `app/globals.css`.
- Qué devolver: matriz classic / neon / retro **de este juego** (✅ / ❌ / parcial), la rúbrica con puntos, colores fijos en el código frente a los de `palette`, y por skin que falte: paleta, fondo, trazo/glow, HUD, sprites y contraste.
- Que lea y actualice su `MEMORY.md` y que **no edite código de la app** ni haga commits.

Muestra al usuario un resumen de su resultado (matriz, puntos, lo que falta).

### Pausa

Pregunta con AskUserQuestion si lanzar `mobile-porter` (opciones: lanzar / terminar aquí). Espera la respuesta.

### Fase 6 — mobile-porter

Solo después de que skin-designer haya terminado (nunca en paralelo). Lanza **una** llamada Agent con `subagent_type: mobile-porter`, en primer plano, con el alcance **limitado a dos cosas**:

1. **Coherencia del código** con el diseño (prototipo de `references/`, bloque GAMEPAD de `app/globals.css`, skins — pásale el resumen de skin-designer) y con el spec del juego: controles táctiles, ajuste del CRT, HUD, pausa y modal de GAME OVER en móvil.
2. **Capturas con el MCP de Playwright** del juego (`/juegos/<id>` y `/juegos/<id>/jugar`, `mobile-390` y `desktop-1440`, y horizontal si el canvas es apaisado), organizadas según la regla de `CLAUDE.md` en `.playwright-screenshots/<screen>/<feature>/<viewport>/`, copiando las relevantes a `docs/evidence/spec-NN/` con su `README.md` (captura → qué muestra → veredicto).

Pídele que no rediseñe, que no edite código de la app, que no haga commits, que actualice su `MEMORY.md` y que pare el servidor al terminar.

### Cierre

Muestra:

- Resumen de los dos agentes, con los hallazgos **bloqueantes primero** (un juego no jugable entero con táctil siempre es bloqueante).
- Los arreglos que propongan **no** se aplican por sorpresa: si están dentro del alcance del spec, propónlos como pasos extra y espera confirmación; si no, sugiere anotarlos para otro spec.
- Próximos pasos:

```
Siguiente:
  1. Verifica los criterios de aceptación del spec uno a uno.
  2. Si pasan, cambia el estado del spec a "Implementado".
  3. Actualiza la tabla "Implemented games" de CLAUDE.md y
     references/implemented-games/Implement Games.md.
  4. Haz el commit final (solo cuando tú lo pidas) y abre el PR con la evidencia de docs/evidence/spec-NN/.
```

## Reglas

- Nunca commitees por tu cuenta.
- Los agentes van **uno detrás de otro**: skin-designer, y solo cuando termine, mobile-porter.
- Los agentes no editan código de la app; solo escriben en `specs/`, `docs/evidence/`, `.playwright-screenshots/` y su memoria.
