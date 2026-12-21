// Copied from references/templates/data.jsx; GAMES keeps only the real (playable) games.
import type { CategoryFilter, Game } from "@/features/games/model/game";

export const GAMES: readonly Game[] = [
  {
    id: "brick-breaker",
    title: "BRICK BREAKER",
    short: "Rebota la pelota y destruye muros de neón.",
    long: "Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?",
    cat: "ARCADE",
    cover: "cover-bricks",
    color: "cyan",
    best: 28450,
    plays: "12.4K",
  },
  {
    id: "falling-blocks",
    title: "FALLING BLOCKS",
    short: "Encaja las piezas antes de que el techo te aplaste.",
    long: "Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.",
    cat: "PUZZLE",
    cover: "cover-tetro",
    color: "magenta",
    best: 184220,
    plays: "31.8K",
  },
  {
    id: "asteroids",
    title: "METEOR STORM",
    short: "Pulveriza asteroides en gravedad cero.",
    long: "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.",
    cat: "SHOOTER",
    cover: "cover-rocas",
    color: "yellow",
    best: 41200,
    plays: "15.6K",
  },
  {
    // SPEC 09 (titled SERPENTINA until renamed to NEON SNAKE); the long text now describes the fruits and maps.
    id: "snake",
    title: "NEON SNAKE",
    short: "Crece sin morder tu propia cola.",
    long: "Una serpiente de luz recorre cinco mapas buscando frutas de neón. Cada bocado la alarga y cada mapa la hace más veloz. Un movimiento en falso y se devora a sí misma.",
    cat: "ARCADE",
    cover: "cover-snake",
    color: "green",
    best: 7820,
    plays: "9.1K",
  },
  {
    // SPEC 10: designed from scratch (game-jam variant C, wall jump).
    id: "neon-ascent",
    title: "NEON ASCENT",
    short: "Salta de pared en pared antes de que suba el láser.",
    long: "Una chispa de luz trepa por un pozo sin fondo saltando de una pared de neón a la otra. Bajo sus pies sube una marea láser cada vez más rápida, y arriba esperan paredes heladas, tramos electrificados y drones. Un salto a destiempo y la luz te alcanza.",
    cat: "PLATFORM",
    cover: "cover-ascent",
    color: "magenta",
    best: 3600,
    plays: "1.2K",
  },
  {
    // SPEC 15: designed from scratch (lane-crossing genre, from the game-jam proposal).
    id: "circuit-cross",
    title: "CIRCUIT CROSS",
    short: "Cruza la autopista y el flujo de datos sin perder la carga.",
    long: "BIT, un robot mensajero, salta de casilla en casilla entre aerodeslizadores a toda velocidad y barcazas que flotan sobre un flujo de datos. Llena los cuatro puertos de carga antes de que se agote la batería; cada ronda el tráfico va más rápido y los bloques glitch se desvanecen bajo tus pies.",
    cat: "ARCADE",
    cover: "cover-cross",
    color: "cyan",
    best: 2400,
    plays: "980",
  },
];

export const CATS: readonly CategoryFilter[] = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "PLATFORM", "VERSUS"];

export const PLAYERS: readonly string[] = [
  "PX_KAI", "NEONFOX", "Z3R0COOL", "M00NRYU", "VAULT_07", "GLITCHA",
  "ATARI_KID", "CYBER_LU", "MAGENTA88", "SCANLINE", "BIT_LORD", "ARKADYA",
  "DROID_X", "RGB_QUEEN", "PIXEL_DAD", "RETROVIRA", "VECTORX", "JOY_STK",
];

export function findGame(id: string): Game | undefined {
  return GAMES.find((g) => g.id === id);
}
