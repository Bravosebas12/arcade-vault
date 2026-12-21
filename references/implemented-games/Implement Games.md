# Juegos implementados — Arcade Vault

Listado de los juegos reales (jugables) que hay hasta hoy, con los datos para consultarlos en la base de datos de Supabase. Fuente: `features/games/data/catalog.ts`, `features/arcade/playable.ts` (`PLAYABLE_GAME_IDS`) y las migraciones de `supabase/migrations/`.

> Si se agrega un juego, actualiza también este archivo (ver "To add a game" en `CLAUDE.md`).

## Resumen

| # (`sort_order`) | `id` (clave en BD) | Título | Categoría | Portada | Color | `max_score` | Ruta de juego | Spec | Origen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `asteroids` | METEOR STORM | SHOOTER | `cover-rocas` | yellow | 1 000 000 | `/juegos/asteroids/jugar` | `specs/05-asteroids-game.md` | `references/started-games/02-asteroids/` |
| 2 | `falling-blocks` | FALLING BLOCKS | PUZZLE | `cover-tetro` | magenta | 10 000 000 | `/juegos/falling-blocks/jugar` | `specs/07-falling-blocks-game.md` | `references/started-games/03-tetris/` |
| 3 | `brick-breaker` | BRICK BREAKER | ARCADE | `cover-bricks` | cyan | 2 080 | `/juegos/brick-breaker/jugar` | `specs/08-brick-breaker-game.md` | `references/started-games/04-arkanoid/` |
| 4 | `snake` | NEON SNAKE | ARCADE | `cover-snake` | green | 1 000 000 | `/juegos/snake/jugar` | `specs/09-snake-game.md` | `references/started-games/05-snake/` |
| 5 | `neon-ascent` | NEON ASCENT | PLATFORM | `cover-ascent` | magenta | 1 000 000 | `/juegos/neon-ascent/jugar` | `specs/10-neon-ascent-game.md` | diseñado desde cero (game jam, variante C) |
| 6 | `circuit-cross` | CIRCUIT CROSS | ARCADE | `cover-cross` | cyan | 1 000 000 | `/juegos/circuit-cross/jugar` | `specs/15-circuit-cross-game.md` | diseñado desde cero (género de cruce de carriles, a partir de la propuesta de la game jam) |

Detalle de cada juego: `/juegos/<id>`. Código: `features/arcade/<id>/`.

## Detalle por juego

### 1. METEOR STORM — `asteroids`

- **Descripción corta:** Pulveriza asteroides en gravedad cero.
- **Tamaño lógico del canvas:** 800×600.
- **`max_score`:** 1 000 000 (tope amplio).
- **Historial de título:** ASTEROIDES → METEOR STORM (migración `20261122190000_rename_game_titles_english.sql`).
- **Migración de alta:** `20261121023827_create_games_and_scores.sql` (SPEC 06).

### 2. FALLING BLOCKS — `falling-blocks`

- **Descripción corta:** Encaja las piezas antes de que el techo te aplaste.
- **Tamaño lógico del canvas:** 420×600.
- **`max_score`:** 10 000 000 (los puntos por línea se multiplican por un nivel sin límite; el tope solo rechaza valores absurdos).
- **Historial de título:** CAÍDA → FALLING BLOCKS (migración `20261121041836_rename_falling_blocks_title.sql`).
- **Migración de alta:** `20261121035608_add_falling_blocks_game.sql` (SPEC 07).

### 3. BRICK BREAKER — `brick-breaker`

- **Descripción corta:** Rebota la pelota y destruye muros de neón.
- **Tamaño lógico del canvas:** 800×600.
- **`max_score`:** 2 080 (techo real: 208 bloques en 5 niveles × 10 puntos).
- **Assets:** sprites y sonidos en `public/games/brick-breaker/`.
- **Migración de alta:** `20261121230234_add_brick_breaker_game.sql` (SPEC 08).

### 4. NEON SNAKE — `snake`

- **Descripción corta:** Crece sin morder tu propia cola.
- **Tamaño lógico del canvas:** 672×520.
- **`max_score`:** 1 000 000 (los 5 mapas se repiten sin fin, cada vez más rápido; no hay techo exacto).
- **Historial de título:** SERPENTINA → NEON SNAKE (migración `20261122190000_rename_game_titles_english.sql`).
- **Migración de alta:** `20261122150508_add_snake_game.sql` (SPEC 09).

### 5. NEON ASCENT — `neon-ascent`

- **Descripción corta:** Salta de pared en pared antes de que suba el láser.
- **Tamaño lógico del canvas:** 420×640 (vertical).
- **`max_score`:** 1 000 000 (el pozo no tiene fin; unos 460 puntos cada 100 m como mucho, así que el tope exige casi 3 horas sin fallar).
- **Skins:** `classic` (por defecto), `neon` y `retro`, con `?skin=` en la ruta de juego o el botón COLORES; diseño en `references/templates/games with themes/neon-ascent/`.
- **Migración de alta:** `20261221120000_add_platform_category_and_neon_ascent_game.sql` (SPEC 10; también abre la categoría `PLATFORM` en el `check` de `games.category`).

### 6. CIRCUIT CROSS — `circuit-cross`

- **Descripción corta:** Cruza la autopista y el flujo de datos sin perder la carga.
- **Tamaño lógico del canvas:** 420×560 (vertical).
- **`max_score`:** 1 000 000 (las rondas no tienen fin; una ronda perfecta da menos de 3 570 puntos, así que el tope exige unas 280 rondas perfectas seguidas).
- **Skins:** `classic` (por defecto), `neon` y `retro`, con `?skin=` en la ruta de juego o el botón COLORES.
- **Migración de alta:** `20261221165331_add_circuit_cross_game.sql` (SPEC 15).

## Consultar la base de datos por juego

Tablas: `public.games` (un registro por juego, solo lectura para la app) y `public.scores` (puntajes; se insertan únicamente con la RPC `public.submit_score`). Las consultas se pueden ejecutar en el SQL Editor del dashboard de Supabase.

### Listar los juegos registrados

```sql
select id, title, category, cover, color, max_score, sort_order
from public.games
order by sort_order;
```

### Top 10 de un juego

Cambia `'snake'` por el `id` del juego (`asteroids`, `falling-blocks`, `brick-breaker`, `snake`, `neon-ascent`, `circuit-cross`).

```sql
select player_name, score, created_at
from public.scores
where game_id = 'snake'
order by score desc, created_at asc
limit 10;
```

### Resumen de puntajes por juego

```sql
select g.sort_order,
       g.id,
       g.title,
       count(s.id)              as partidas,
       count(distinct s.player_name) as jugadores,
       coalesce(max(s.score), 0) as mejor_puntaje,
       max(s.created_at)        as ultimo_puntaje
from public.games g
left join public.scores s on s.game_id = g.id
group by g.sort_order, g.id, g.title
order by g.sort_order;
```

### Mejor puntaje de cada jugador en un juego

```sql
select player_name, max(score) as mejor, count(*) as partidas
from public.scores
where game_id = 'brick-breaker'
group by player_name
order by mejor desc;
```

### Desde el cliente de Supabase (TypeScript)

```ts
const { data } = await supabase
  .from("scores")
  .select("player_name, score, created_at")
  .eq("game_id", "falling-blocks")
  .order("score", { ascending: false })
  .order("created_at", { ascending: true })
  .limit(10);
```

En la app esto ya lo hace `features/leaderboard/` (`getLeaderboardGames`, `getLeaderboard`).
