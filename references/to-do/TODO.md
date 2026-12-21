# TO-DO — Arcade Vault

Pendientes del proyecto y decisiones que guían a los agentes (`.claude/agents/`). Marca `[x]` al terminar y enlaza la spec o el PR.

## Prioridades de la plataforma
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
- [x] Pedir a `@game-planner` candidatos que abran categorías nuevas (los tres, desde cero, porque no quedan prototipos en `references/started-games/`).
- [x] **Principal — NEON ASCENT** (`neon-ascent`, categoría nueva `PLATFORM`, 94/100, esfuerzo M): plataformas en las que se sube sin fin. La figura salta sola, la cámara solo sube y caer por el borde inferior acaba la partida; los bordes laterales conectan entre sí. Con la altura aparecen plataformas más estrechas, móviles o que se rompen, muelles y, desde el nivel 5, drones.
  - Controles: ←/→ o A/D; en táctil, arrastrar el pulgar en horizontal por cualquier parte del canvas.
  - Puntuación: 1 punto por cada 10 px de altura máxima, más un bonus por orbes; una vida; `max_score` 1000000; canvas 420×640 en vertical.
  - Riesgo: el generador de plataformas tiene que dejar siempre la siguiente alcanzable (con tests del engine).
  - Spec `specs/10-neon-ascent-game.md` (Borrador, 2026-12-21): elegida la variante C de la game jam, con salto de pared y una marea láser que sube; las variantes A y B están en `specs/game-jam/`. Aprobada el 2026-12-21 e implementada en la rama `spec-10-neon-ascent-game` (juego `/juegos/neon-ascent/jugar`, categoría `PLATFORM`, migración `20261221120000_add_platform_category_and_neon_ascent_game.sql`).
- [ ] **Alternativa 1 — SKY SHIELD** (`sky-shield`, categoría nueva `DEFENSE`, 88/100, esfuerzo M): oleadas de misiles caen sobre 6 ciudades. Al tocar un punto, el lanzador con munición más cercano dispara un interceptor que explota allí.
  - Controles: en táctil, tocar el objetivo; en teclado, mover una mira con las flechas y disparar con Espacio.
  - Puntuación: las cadenas de explosiones dan más puntos y al final de cada oleada hay un bonus por las ciudades y la munición que queden; `max_score` 1000000; canvas 480×640.
  - Riesgos: el dedo tapa el objetivo; hay que afinar el ritmo de dificultad; el tema se parece al de METEOR STORM.
- [ ] **Alternativa 2 — PULSE LANES** (`pulse-lanes`, categoría nueva `RHYTHM`, 83/100, esfuerzo L): juego de ritmo con notas que caen por 3 carriles al compás de una base generada con WebAudio; se toca el carril cuando la nota llega a la línea.
  - Puntuación: combo con multiplicador; fallar quita vida.
  - Riesgos: la sincronización entre audio e imagen y la latencia del audio en móvil (hay que usar el reloj de audio, no el `dt` de `use-game-loop`); con 3 carriles a velocidad alta, jugar con un solo pulgar se complica.
- [ ] Para cada categoría nueva: migración que amplíe el `check` de `games.category`, el tipo `GameCategory` y `CATS`.

## Skins
- [ ] Spec del sistema de skins (`classic` por defecto, `neon`, `retro`) con `@skin-designer`.
- [ ] Las 3 skins en los 4 juegos implementados.

## Aparcado
- VERSUS / juegos de 2 jugadores.
