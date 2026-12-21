-- SPEC 10: new PLATFORM category and the neon-ascent (NEON ASCENT) row, in one migration: the
-- category only exists for this game, so both apply or fail together.
--
-- The category check was declared inline on games.category in
-- 20261121023827_create_games_and_scores.sql without a name, so Postgres named it
-- games_category_check (<table>_<column>_check). It is widened, not dropped, so the column keeps
-- validating its values. games is a tiny, read-only table: the short ACCESS EXCLUSIVE lock and the
-- re-validation of its rows are instant.
alter table public.games drop constraint games_category_check;
alter table public.games add constraint games_category_check
  check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'PLATFORM', 'VERSUS'));

-- Texts copied verbatim from the `neon-ascent` entry of features/games/data/catalog.ts.
-- max_score 1000000: the shaft never ends. Every 100 m give at most ~460 points (100 of height,
-- ~4 orbs and a perfect chain), so 1,000,000 needs ~2,200,000 px of climbing: almost 3 hours
-- without a mistake at the top tide speed. A generous ceiling no real game reaches, like
-- METEOR STORM and NEON SNAKE.
-- Tables, privileges and submit_score already exist (20261121023827_create_games_and_scores.sql).
insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'neon-ascent',
  'NEON ASCENT',
  'Salta de pared en pared antes de que suba el láser.',
  'Una chispa de luz trepa por un pozo sin fondo saltando de una pared de neón a la otra. Bajo sus pies sube una marea láser cada vez más rápida, y arriba esperan paredes heladas, tramos electrificados y drones. Un salto a destiempo y la luz te alcanza.',
  'PLATFORM',
  'cover-ascent',
  'magenta',
  1000000,
  5
);
