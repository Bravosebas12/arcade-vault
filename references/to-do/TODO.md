# TO-DO — Arcade Vault

Pendientes del proyecto y decisiones que guían a los agentes (`.claude/agents/`). Marca `[x]` al terminar y enlaza la spec o el PR.

## Prioridades de la plataforma (decididas el 2026-12-21)
1. **Llenar el catálogo y abrir categorías nuevas** (p. ej. RACING, RHYTHM, PLATFORM, DEFENSE, SPORTS). Hoy: ARCADE ×2, PUZZLE ×1, SHOOTER ×1.
2. **Jugable en móvil es obligatorio**: todo juego se juega entero con táctil (y con teclado).
3. **Sin VERSUS por ahora**: solo juegos de un jugador. La categoría `VERSUS` existe en el código pero está aparcada.
4. **Sin restricciones** de tamaño ni de temática.

## Agentes y skill
- [ ] Hacer commit de los agentes, su memoria y la skill `/game-jam` (rama `chore/project-agents`) y abrir el PR.
- [ ] Reiniciar Claude Code y hacer una prueba rápida de cada agente (repetir el mismo prompt y comprobar que no repite ideas).
- [ ] Probar `/game-jam juego sobre café`.

## Móvil (prioridad 2)
- [ ] Controles táctiles para `asteroids` (METEOR STORM): hoy solo teclado.
- [ ] Controles táctiles para `falling-blocks` (FALLING BLOCKS): hoy solo teclado.
- [ ] Controles táctiles para `snake` (NEON SNAKE): hoy solo teclado.
- [ ] Primera auditoría móvil con `@mobile-porter` (390 px y horizontal).
- [ ] Preparación PWA: `app/manifest.ts`, iconos 192/512 (maskable), `apple-touch-icon`, `themeColor`.

## Catálogo (prioridad 1)
- [ ] Pedir a `@game-planner` candidatos que abran categorías nuevas.
- [ ] Para cada categoría nueva: migración que amplíe el `check` de `games.category`, el tipo `GameCategory` y `CATS`.

## Skins
- [ ] Spec del sistema de skins (`classic` por defecto, `neon`, `retro`) con `@skin-designer`.
- [ ] Las 3 skins en los 4 juegos implementados.

## Aparcado
- VERSUS / juegos de 2 jugadores.
