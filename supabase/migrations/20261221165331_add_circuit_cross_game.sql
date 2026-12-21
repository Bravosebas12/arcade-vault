-- SPEC 15: register CIRCUIT CROSS (circuit-cross) in the leaderboard.
-- Texts copied verbatim from the `circuit-cross` entry of features/games/data/catalog.ts.
-- max_score 1000000: the rounds repeat forever. A perfect round gives under 3,570 points
-- (4 deliveries of at most 130 row points + (50 + 30 × 10) × 2 with the packet, plus 250), so
-- 1,000,000 is about 280 perfect rounds in a row: far beyond a real game.
-- Tables, privileges and submit_score already exist (20261121023827_create_games_and_scores.sql).

insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'circuit-cross',
  'CIRCUIT CROSS',
  'Cruza la autopista y el flujo de datos sin perder la carga.',
  'BIT, un robot mensajero, salta de casilla en casilla entre aerodeslizadores a toda velocidad y barcazas que flotan sobre un flujo de datos. Llena los cuatro puertos de carga antes de que se agote la batería; cada ronda el tráfico va más rápido y los bloques glitch se desvanecen bajo tus pies.',
  'ARCADE',
  'cover-cross',
  'cyan',
  1000000,
  6
);
