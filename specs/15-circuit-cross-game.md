# SPEC 15 — Juego y leaderboard: CIRCUIT CROSS (cruce de carriles)

> **Estado:** Implementado (PR #37, 2026-12-21)
> **Depende de:** SPEC 05, SPEC 06, SPEC 10 (mando virtual, modo compacto, pantalla inmersiva)
> **Fecha:** 2026-12-21
> **Objetivo:** Crear desde cero el juego `circuit-cross` ("CIRCUIT CROSS"), un cruce de carriles por casillas en el que un robot mensajero atraviesa una autopista de aerodeslizadores y un flujo de datos con plataformas a la deriva para entregar su carga en cuatro puertos, aislado en `features/arcade/circuit-cross/` y servido por su ruta `/juegos/circuit-cross/jugar`, con su canvas vertical de 420×560, sus controles de teclado, mando virtual y táctiles (deslizar), sus tres skins (`classic`, `neon` y `retro`) y su HUD; y registrarlo en el leaderboard de Supabase (Salón, Detalle y MEJOR GLOBAL).

---

## Por qué existe este spec

Sale de la propuesta de la game jam `specs/game-jam/frogger/frogger.md` (rama `docs/frogger-spec`, estado "Propuesto"), que no se podía implementar tal cual:

- **Era una recreación de un juego existente:** usaba su nombre ("FROGGER"), su personaje (una rana) y su tablero exacto (troncos, tortugas que se sumergen, cinco bocas). Arcade Vault solo publica juegos con nombre y diseño propios (METEOR STORM, NEON SNAKE, NEON ASCENT). Este spec conserva el **género** (cruzar carriles saltando de casilla en casilla) y le da identidad propia: un robot mensajero (BIT), una autopista de aerodeslizadores, un flujo de datos con barcazas y bloques *glitch*, cuatro puertos de carga, una batería en vez de un reloj, un paquete opcional que duplica la entrega y bordes que bloquean en vez de matar.
- **No seguía la arquitectura actual:** rutas antiguas (`components/games/`, `app/games/frogger/play`), un spec de dependencia que no existe, columnas de `games` que no existen (`short`, `long`, `cat`), sin `max_score` ni `sort_order`, inserción directa en `scores` (solo se puede guardar con `submit_score`) y sin el contrato de `ArcadePlayer` (`runId`, `onStats`, `onGameOver`).
- **Dejaba fuera el móvil**, cuando la plataforma ya tiene mando virtual, modo compacto y pantalla inmersiva (SPEC 10).

Se diseña **desde cero**: no hay carpeta en `references/started-games/`. Este spec define todas las mecánicas, constantes, controles y textos.

Relación con la plataforma:

- **Catálogo:** hoy hay ARCADE ×2, PUZZLE ×1, SHOOTER ×1 y PLATFORM ×1. Este juego entra en `ARCADE` (no hace falta categoría nueva).
- **Móvil:** canvas vertical como NEON ASCENT; reutiliza el mando virtual (aquí la cruceta es el control principal), el modo compacto, la pantalla sin barra de navegación, el botón REGRESAR AL ARCADE VAULT y el aviso "GIRA EL MÓVIL", todo a través de las props opcionales de `ArcadePlayer` que ya existen.
- **Leaderboard:** hoy no tiene fila en `games`. Este spec la añade (`sort_order` 6) en la misma entrega.

---

## Alcance

**Entra:**

- **Juego:**
  - **Mecánica:**
    - tablero de 12 columnas × 14 filas de 35 px; de arriba abajo: fila 0 de **puertos**, filas 1–5 de **flujo de datos**, fila 6 de **mediana** (segura), filas 7–12 de **autopista** y fila 13 de **salida** (segura)
    - el robot BIT empieza en la fila 13, columna 5. Cada pulsación lo hace **saltar una casilla** (arriba, abajo, izquierda o derecha) en 0,1 s; una pulsación durante un salto se guarda (solo la última) y se ejecuta al aterrizar
    - **autopista:** 6 carriles de aerodeslizadores (coches de 1 casilla, furgones de 2 y camiones de 3) que se mueven en horizontal a velocidad fija por carril, alternando sentido, y reaparecen por el lado contrario; tocarlos mata
    - **flujo de datos:** 5 carriles con **barcazas** (2–4 casillas) y grupos de **bloques glitch** (2–3 casillas); sobre ellos BIT se deja llevar. Caer al flujo sin apoyo mata. Los bloques glitch tienen un ciclo de 5 s: 3 s sólidos, 0,8 s de aviso (siguen sirviendo de apoyo) y 1,2 s desaparecidos (no sirven); en cada carril glitch los grupos están desfasados para que siempre haya uno sólido
    - **bordes:** en tierra (mediana, autopista y salida) BIT no puede salir del tablero: la pulsación no hace nada. En el flujo, si la plataforma lo arrastra hasta que su centro sale del canvas, muere
    - **puertos:** 4 puertos en las columnas 1, 4, 7 y 10 de la fila 0. Subir desde la fila 1 entra en un puerto libre si el centro de BIT está a media casilla o menos del centro del puerto; si no hay puerto libre alineado (pared o puerto lleno), la pulsación no hace nada (suena un golpe) y BIT sigue en su plataforma
    - **entrega:** al entrar en un puerto, queda ocupado, se suman los puntos y BIT vuelve a la salida con la batería llena para el siguiente viaje
    - **ronda:** con los 4 puertos ocupados se completa la ronda: cartel "RONDA N", bonus, puertos vacíos, nivel + 1 y todo un 12 % más rápido (hasta el doble)
    - **batería:** cada viaje empieza con `max(20, 30 − 2 × (nivel − 1))` s y baja 1 por segundo; al llegar a 0, BIT muere
    - **paquete:** en cada viaje aparece un paquete amarillo en una casilla al azar de la mediana; pisarlo lo recoge y la siguiente entrega vale el doble. Se pierde al morir
    - **3 vidas.** Al morir (atropello, flujo, glitch, arrastre fuera del mapa o batería), fase `dying` (1 s), se pierde una vida y BIT vuelve a la salida; con 0 vidas, "GAME OVER" con la causa
  - **Controles:**
    - **teclado:** flechas y WASD = saltar en esa dirección; Espacio = saltar hacia arriba. Una casilla por pulsación (sin autorrepetición).
    - **mando virtual** (debajo de la pantalla, en PC y en móvil): la cruceta salta en las 4 direcciones; A y B saltan hacia arriba; START = pausa; SELECT = colores.
    - **táctil y ratón en el canvas:** deslizar el dedo al menos 20 px CSS salta en la dirección dominante; un toque corto salta hacia arriba.
    - P y Escape (pausa), FIN, SALIR y REGRESAR AL ARCADE VAULT son del contenedor (`ArcadePlayer`).
  - **Canvas:** 420×560 en vertical (12 × 35 = 420; 16 × 35 = 560: una banda de HUD, 14 filas de tablero y una banda de batería). HUD interno arriba ("PUNTOS 000000", "RONDA 01" e iconos de vida), barra "BATERÍA" abajo, cartel de inicio "¡CRUZA!" con la pista "FLECHAS O DESLIZA PARA MOVERTE", cartel "RONDA N" y pantalla "GAME OVER" con la causa (en pausa el tablero se oscurece y el texto "EN PAUSA" lo pone el CRT). Tres skins: `classic` (por defecto), `neon` y `retro`.
  - **Sonidos:** pitidos sintetizados con WebAudio (salto, golpe, paquete, entrega, ronda, muerte). Sin archivos de audio.
  - **Integración:**
    - entrada del catálogo con la portada nueva `cover-cross`
    - ruta propia y `circuit-cross` en `PLAYABLE_GAME_IDS`
    - la ruta entra en `IMMERSIVE_PATHS` (sin barra de navegación)
    - `ArcadePlayer` con `arena` de 420×560, `compact`, `home`, `pad` y `skin`. Las vidas sí se muestran.
  - **Tests del motor**, incluidos los de los carriles (siempre se puede cruzar).
- **Leaderboard:**
  - Migración `add_circuit_cross_game` con la fila de `games`: los mismos textos que el catálogo, `max_score` 1000000 y `sort_order` 6.
  - GUARDAR envía la puntuación y el nombre exactos por `submit_score`, y escribe `av_scores` y `av_player_name` (ya lo hace `ArcadePlayer`).
  - Pestaña propia en el Salón de la Fama (top 12, después de NEON ASCENT), top 10 en el Detalle y MEJOR GLOBAL real.
  - La tarjeta de la Biblioteca y ACTIVIDAD EN VIVO de la Home la incluyen automáticamente.
  - Sin puntuaciones: "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA". Sin Supabase: filas simuladas y guardado solo local.

**Fuera de alcance (para specs futuros):**

- El sistema de skins de la plataforma (preferencia guardada). Igual que NEON ASCENT, la skin se elige con `?skin=classic|neon|retro` y con el botón COLORES / SELECT.
- Mantener pulsado para saltar varias casillas seguidas, power-ups, enemigos en el flujo, puertos con bonus, personajes desbloqueables.
- Mandos físicos (API Gamepad), vibración, silencio o volumen.
- Animaciones de muerte elaboradas (más allá de un destello y un cartel).
- Antitrampas fuerte, aparte del `max_score`.

---

## Modelo de datos

### Juego

Constantes en `features/arcade/circuit-cross/engine/constants.ts`. Coordenadas del tablero: `x` en px dentro del canvas (0 a 420, borde izquierdo de BIT); `row` de 0 (puertos) a 13 (salida). La `y` en pantalla de la fila `r` es `TOP + r × CELL`. Velocidades en px/s; tiempos en s.

```ts
export const W = 420, H = 560;
export const CELL = 35, COLS = 12, ROWS = 14;
export const TOP = 35;                       // banda del HUD (una casilla)
export const BOTTOM = TOP + ROWS * CELL;     // 525: empieza la banda de batería
export const BOT_SIZE = 25;                  // hitbox de BIT, centrada en la casilla

export const DOCK_ROW = 0, STREAM_ROWS = [1, 2, 3, 4, 5], MEDIAN_ROW = 6, ROAD_ROWS = [7, 8, 9, 10, 11, 12], START_ROW = 13;
export const DOCK_COLS = [1, 4, 7, 10];
export const START_COL = 5;
export const DOCK_TOLERANCE = CELL / 2;      // distancia máxima (px) entre centros para entrar en un puerto

export const HOP_TIME = 0.1;
export const SUBSTEP = 1 / 120;              // choques resueltos en subpasos

export const LIVES = 3;
export const BATTERY_BASE = 30, BATTERY_PER_LEVEL = 2, BATTERY_MIN = 20;
export const SPEED_PER_LEVEL = 0.12, SPEED_MAX = 2;

export const GLITCH_CYCLE = 5, GLITCH_SOLID = 3, GLITCH_WARN = 0.8;   // 1,2 s desaparecido

export const ROW_POINTS = 10, DELIVERY_POINTS = 50, BATTERY_POINTS = 10, ROUND_BONUS = 250, PACKET_MULTIPLIER = 2;

export const INTRO_TIME = 1.5, DYING_TIME = 1.0, ROUND_TIME = 1.5;
export const SWIPE_MIN_PX = 20;              // px CSS para que un arrastre cuente como deslizar

export type Dir = "up" | "down" | "left" | "right";
export type VehicleKind = "car" | "van" | "truck";
export type FloatKind = "barge" | "glitch";
export type DeathCause = "vehicle" | "stream" | "glitch" | "edge" | "battery";
```

### Carriles (`engine/lanes.ts`)

Cada carril repite un **patrón** de piezas `{ len, gap }` (en casillas). Su **periodo** `P = Σ(len + gap) × CELL` es al menos `W + 3 × CELL` (15 casillas), así una pieza que sale por un lado reaparece por el otro sin saltos visibles. `dir` es `1` (hacia la derecha) o `−1`.

| Fila | Zona | Sentido | Velocidad nivel 1 | Tipo | Patrón (len/gap) | Periodo |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | flujo | ← | 70 | barcaza | 2/2, 3/2, 2/2, 3/2 | 18 |
| 2 | flujo | → | 55 | glitch | 3/2 ×3 | 15 |
| 3 | flujo | ← | 75 | barcaza | 4/2, 4/2, 3/2 | 17 |
| 4 | flujo | → | 60 | glitch | 2/3 ×3 | 15 |
| 5 | flujo | ← | 45 | barcaza | 3/2 ×3 | 15 |
| 7 | autopista | → | 70 | furgón, camión | 2/4, 3/6 | 15 |
| 8 | autopista | ← | 130 | coche | 1/7 ×2 | 16 |
| 9 | autopista | → | 50 | camión | 3/5 ×2 | 16 |
| 10 | autopista | ← | 100 | coche | 1/4 ×3 | 15 |
| 11 | autopista | → | 80 | furgón | 2/4 ×3 | 18 |
| 12 | autopista | ← | 60 | coche | 1/3 ×4 | 16 |

```ts
export type Piece = { id: number; x: number; len: number; kind: VehicleKind | FloatKind; phase: number }; // phase: desfase del glitch (s)
export type Lane = { row: number; dir: 1 | -1; speed: number; period: number; pieces: Piece[] };

export function createLanes(rng: () => number): Lane[];      // desfase inicial al azar por carril; glitch con phase = i × GLITCH_CYCLE / n + desfase
export function speedFactor(level: number): number;          // min(1 + 0,12 × (nivel − 1), 2)
export function advanceLanes(lanes: Lane[], level: number, dt: number): void; // x += dir × speed × factor × dt, con vuelta al periodo
export function glitchState(piece: Piece, clock: number): "solid" | "warn" | "gone";   // (clock + phase) mod 5: < 3 sólido, < 3,8 aviso, resto desaparecido
export function supportAt(lane: Lane, centerX: number, clock: number): Piece | null;   // pieza flotante bajo el centro (glitch "gone" no cuenta)
```

Reglas que hacen el cruce siempre posible (se prueban):

1. En los carriles de flujo, el hueco entre dos piezas consecutivas es de 2 o 3 casillas y ninguna pieza flotante es más corta que 2 casillas: siempre llega una plataforma esperando en la fila de abajo.
2. En cada carril glitch, en cualquier instante del ciclo hay al menos un grupo sólido o en aviso (los grupos están desfasados `GLITCH_CYCLE / n`, y 1,2 s desaparecido < 5/3 s).
3. En la autopista ningún carril tiene un hueco menor que 3 casillas.

### Estado y funciones (`engine/state.ts`)

```ts
export type CrossPhase = "intro" | "playing" | "dying" | "round" | "gameover";
export type CrossInput = { dirs: Dir[] };               // pulsaciones desde el paso anterior, en orden
export type CrossEvent = "hop" | "bump" | "packet" | "deliver" | "round" | "die";

export type Bot = {
  x: number; row: number;                            // x en px; row entera (la de destino durante un salto)
  hop: { fromX: number; fromRow: number; t: number } | null;
  queued: Dir | null;
  carrying: boolean;                                 // lleva el paquete
};

export type CrossState = {
  phase: CrossPhase;
  timer: number;                    // s restantes de intro / dying / round
  clock: number;                    // s de juego, para el ciclo glitch y animaciones
  bot: Bot;
  lanes: Lane[];
  docks: boolean[];                 // 4, true = ocupado
  packetCol: number | null;         // columna del paquete en la mediana, null si no hay
  battery: number;
  bestRow: number;                  // fila más alta alcanzada en este viaje (para ROW_POINTS)
  lives: number; score: number; level: number;
  cause: DeathCause | null;
  events: CrossEvent[];             // sonidos de este paso
};

export function createCrossState(rng: () => number): CrossState;  // fase "intro", BIT en (START_COL × CELL, 13)
export function stepCross(state: CrossState, input: CrossInput, dt: number, rng: () => number): CrossState;
export function crossStats(state: CrossState): GameStats;         // { score, lives, level }
export function batteryFor(level: number): number;                 // max(20, 30 − 2 × (nivel − 1))
export function keyToDir(code: string): Dir | null;                // flechas, WASD, Espacio = "up"
export function padToDir(button: PadButton): Dir | null;           // cruceta; A y B = "up"; START, SELECT = null
export function swipeToDir(dx: number, dy: number, minPx: number): Dir; // por debajo de minPx = "up" (toque)
```

Reglas de `stepCross` (todo dentro de subpasos de `SUBSTEP`):

- **Intro:** `timer` baja; las pulsaciones se ignoran; al llegar a 0, fase `playing`. La batería no baja.
- **Pulsaciones** (en `playing`): sin salto en curso, se intenta saltar con la primera; con salto en curso, la última pulsación queda en `queued` y se intenta al aterrizar.
- **Intentar un salto** en dirección `d` desde (`x`, `row`):
  - `left` / `right`: destino `x ∓ CELL`; si la fila de destino (la misma) es de tierra, se redondea a la columna y se bloquea si sale de `[0, (COLS − 1) × CELL]`. En el flujo, se bloquea si el destino sale de ese mismo rango.
  - `down`: bloqueado en la fila 13. `up`: desde la fila 1, solo si hay un puerto libre con `|centro de BIT − centro del puerto| ≤ DOCK_TOLERANCE`; el destino toma la `x` del puerto. Si no, bloqueado.
  - Al pasar a una fila de tierra, la `x` de destino se redondea a la columna más cercana.
  - Bloqueado: evento `"bump"`, sin moverse. Si no: `hop = { fromX: x, fromRow: row, t: 0 }`, `row` = destino, `x` = destino, evento `"hop"`.
- **Salto en curso:** `hop.t += dt`; al llegar a `HOP_TIME`, `hop = null` y se resuelve la casilla de llegada. La posición dibujada se interpola entre origen y destino.
- **Llegada:**
  - si `row < bestRow`: `score += ROW_POINTS × (bestRow − row)`, `bestRow = row`.
  - mediana en la columna del paquete: `carrying = true`, `packetCol = null`, evento `"packet"`.
  - fila 0: entrega (ver abajo).
  - fila de flujo sin apoyo bajo el centro: muerte (`"glitch"` si la casilla tenía un glitch desaparecido, `"stream"` si no).
- **Apoyo:** mientras BIT está en el flujo sin saltar, se mueve con su pieza (`x += dir × speed × factor × dt`); si la pieza es un glitch que pasa a `gone`, muere (`"glitch"`); si su centro sale de `[0, W]`, muere (`"edge"`).
- **Vehículos:** en cada subpaso (también durante el salto) el rectángulo de BIT (25 × 25, centrado en su casilla y en la posición interpolada) contra los vehículos de su fila con un margen de 3 px: si se solapan, muerte (`"vehicle"`).
- **Batería:** `battery −= dt` en `playing`; en 0, muerte (`"battery"`).
- **Entrega:** `docks[i] = true`; `puntos = (DELIVERY_POINTS + floor(battery) × BATTERY_POINTS) × (carrying ? 2 : 1)`; evento `"deliver"`; nuevo viaje (BIT a la salida, `carrying = false`, `bestRow = 13`, batería `batteryFor(level)`, paquete nuevo en una columna al azar). Si los 4 puertos están ocupados: `score += ROUND_BONUS`, evento `"round"`, fase `round` con `timer = ROUND_TIME`; al terminar, puertos vacíos, `level += 1` y fase `playing`.
- **Muerte:** fase `dying` (`timer = DYING_TIME`), `cause`, evento `"die"`, `lives −= 1`, `carrying = false`. Al terminar: con vidas, nuevo viaje y fase `playing`; sin vidas, `gameover`. **Después de `gameover`, el estado no cambia salvo `clock`.**
- **Carriles:** avanzan en `intro`, `playing`, `dying` y `round` (el mundo sigue vivo), nunca en `gameover`.
- **Puntuación:** solo sube. **Nivel** = ronda actual.
- **Aleatoriedad:** solo el `rng` inyectado (`features/arcade/lib/rng.ts` en el canvas, con semilla en los tests): desfases de carriles y columna del paquete.

### Skins (`engine/skins.ts`)

Datos puros, igual que NEON ASCENT: `type CrossSkinId = "classic" | "neon" | "retro"`, `isCrossSkinId`, `nextCrossSkin`, `CROSS_SKINS` (resueltas con `DEFAULT_ARCADE_PALETTE`) y `resolveCrossSkin(id, palette)`. Opciones: `glow` (`shadowBlur`), `glowMobile` (factor con `pointer: coarse`), `pixel` (rejilla de dibujo, 0 = sin ajuste) y `scanlines`.

**Significado de los colores:** cian = apoyo seguro (barcazas, puertos libres); magenta = mata (vehículos); amarillo = paquete y batería; verde = solo BIT. Cada pieza se distingue también por su **forma**: los coches llevan faro en el sentido de la marcha, los camiones cabina + remolque, las barcazas remaches y los glitch bloques separados (aviso: contorno discontinuo fijo, **sin parpadeo**; desaparecido: solo un contorno de puntos tenue).

| Elemento | `classic` (por defecto) | `neon` | `retro` («Fósforo»: `#031a09` F0, `#0b4a1d` F1, `#2fa84f` F2, `#b6f5a0` F3) |
| --- | --- | --- | --- |
| Fondo | autopista `#15151f` con líneas discontinuas `--ink-dim`; flujo `#061226` con ondas `--line`; mediana y salida `--bg` con bordillo `--cyan` | degradado violeta `#14052c`→`#07020f`, flujo con rejilla cian al 12 % | F0; flujo con rayas F1; tierra con puntos F1 |
| Vehículos | `--magenta` con faro `--ink`; camión con cabina `--yellow` | magenta con `glow` 12 | F2 con faro F3 (cabina F2 con ventana F0), bloques de 5 px |
| Barcazas | relleno `#0b2a3a`, borde `--cyan` | contorno cian con `glow` 10 | F1 con borde F2 |
| Glitch | sólido: bloques `--cyan` al 70 %; aviso: contorno discontinuo `--yellow`; desaparecido: puntos `--ink-dim` | igual con `glow` | F2 → contorno discontinuo F3 → puntos F1 |
| Puertos | marco `--cyan`; ocupado: BIT apagado dentro | marco con `glow` | marco F2; ocupado F3 |
| BIT | cuadrado `--green` con contorno `--bg` de 2 px, visor `--bg` y antena; paquete `--yellow` con contorno a la espalda | blanco con contorno y visor `#07020f`, ojos verdes y `glow` | bloque F3 con contorno y visor F0 (rejilla de 5 px) |
| Paquete | cubo `--yellow` con brillo `--ink` | amarillo con halo que late | cruz de bloques F3 |
| HUD y carteles | `--ink-dim` / `--ink` / `--yellow` en `--pixel`; GAME OVER `--magenta` | igual con `glow` 8 | etiquetas F2, valores F3; scanlines propias solo sobre el tablero |
| Batería | barra `--green`; ≤ 33 % `--yellow`; ≤ 15 % `--magenta` partida en bloques (forma, sin parpadeo) | igual con `glow` | F3 → F2 → F3 en bloques |

- `retro` dibuja con `imageSmoothingEnabled = false`, sin `shadowBlur` ni degradados, y redondea a múltiplos de `pixel` (5) solo las posiciones de dibujo, nunca el motor.
- Con `prefers-reduced-motion` no hay halos que laten ni estelas.
- Contraste ≥ 3:1 en los elementos y ≥ 4.5:1 en el HUD en las tres skins. Ninguna skin cambia la física, las hitboxes ni la puntuación, ni la portada `.cover-cross`.
- El mando sigue a la skin (`classic` → `.gp`, `neon` → `.gp-vapor`, `retro` → `.gp-phosphor`), como en NEON ASCENT.

### Leaderboard

Migración `supabase/migrations/<timestamp>_add_circuit_cross_game.sql`:

```sql
-- SPEC 15: register CIRCUIT CROSS (circuit-cross) in the leaderboard.
-- Texts copied verbatim from the `circuit-cross` entry of features/games/data/catalog.ts.
insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'circuit-cross',
  'CIRCUIT CROSS',
  'Cruza la autopista y el flujo de datos sin perder la carga.',
  'BIT, un robot mensajero, salta de casilla en casilla entre aerodeslizadores a toda velocidad y barcazas que flotan sobre un flujo de datos. Llena los cuatro puertos de carga antes de que se agote la batería; cada ronda el tráfico va más rápido y los bloques glitch se desvanecen bajo tus pies.',
  'ARCADE', 'cover-cross', 'cyan', 1000000, 6
);
```

**`max_score` 1000000:** el juego no tiene final. Una entrega da como mucho 130 puntos de filas (13 filas × 10) más `(50 + 30 × 10) × 2 = 700` con el paquete y la batería llena (imposible en la práctica: cruzar cuesta varios segundos); con el bonus de ronda, una ronda perfecta da menos de 4 × 830 + 250 ≈ 3 570 puntos. Llegar a 1 000 000 exigiría unas 280 rondas perfectas seguidas, con el tráfico al doble de velocidad desde la ronda 9. Es un techo generoso que ninguna partida real alcanza y que rechaza valores absurdos, igual que METEOR STORM, NEON SNAKE y NEON ASCENT.

Las tablas `scores`, los permisos y `submit_score` ya existen (SPEC 06) y no se tocan.

### Catálogo

`features/games/data/catalog.ts`, después de `neon-ascent`:

```ts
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
```

`app/globals.css`: nueva regla `.cover-cross` (y su `::after`) junto a las demás portadas: mitad superior azul oscuro con ondas cian (el flujo) y dos barcazas, una franja de mediana, mitad inferior gris con líneas discontinuas y dos aerodeslizadores magenta, y un cuadrado verde (BIT) sobre la mediana. Es un añadido documentado al CSS portado, como `.cover-ascent`.

### Pantalla de juego

Igual que NEON ASCENT (SPEC 10, "Pantalla de juego"), sin cambios en las piezas compartidas:

- `/juegos/circuit-cross/jugar` entra en `IMMERSIVE_PATHS`: sin barra de navegación.
- HUD: PAUSA, COLORES, REGRESAR AL ARCADE VAULT, FIN y SALIR; las vidas se ven (sin `hideLives`).
- Mando:

| Botón | Acción |
| --- | --- |
| ↑ ↓ ← → | saltar una casilla en esa dirección |
| A y B | saltar hacia arriba |
| START | pausa / reanuda |
| SELECT | colores: pasa a la skin siguiente |

  Etiquetas accesibles: "Arriba", "Abajo", "Izquierda", "Derecha", "Avanzar", "Pausa", "Cambiar colores". Marca: "ARCADE VAULT ◆ CIRCUIT CROSS". Leyenda: "FLECHAS / WASD MOVER · ESPACIO AVANZAR · P PAUSA".
- `compact`: en móvil vertical se usa el mismo presupuesto que NEON ASCENT; con 420×560 (más ancho en proporción que 420×640), a 390×844 el canvas ocupa todo el ancho disponible.
- En horizontal en un teléfono táctil: "GIRA EL MÓVIL" y pausa (lo hace `ArcadePlayer` con `compact`).

### Convenciones

- `dt` en segundos, limitado a 0,05 por `use-game-loop`; subpasos de 1/120 s dentro de `stepCross` (un coche a 260 px/s avanza 2,2 px por subpaso, nunca atraviesa a BIT).
- Sin DOM, reloj ni `Math.random` en `engine/`; `skins.ts` solo tiene datos.
- **Táctil y ratón:** `pointerdown` guarda el punto de inicio (`setPointerCapture`), `pointerup` calcula `dx`, `dy` en px CSS y suma `swipeToDir(dx, dy, SWIPE_MIN_PX)`; `pointercancel` descarta el gesto. El canvas lleva `touch-action: none`, `user-select: none` y `preventDefault` en `pointerdown`. Botón derecho ignorado. En pausa los gestos se ignoran.
- **Teclado:** `useKeyDown(..., { ignoreRepeat: true })`: una casilla por pulsación física.
- **Sonido:** `AudioContext` propio del juego (`components/cross-audio.ts`, sin importar el de NEON ASCENT), creado o reanudado dentro del gesto del usuario (tecla, `pointerup`, `pad.onGesture`); se cierra al desmontar y no suena en pausa.
- **Textos del canvas:** "PUNTOS", "RONDA", "BATERÍA", "¡CRUZA!", "FLECHAS O DESLIZA PARA MOVERTE", "RONDA N", "+N", "GAME OVER" y la causa ("TE ARROLLÓ UN AERODESLIZADOR", "CAÍSTE AL FLUJO DE DATOS", "EL GLITCH TE TRAGÓ", "ARRASTRADO FUERA DEL MAPA", "BATERÍA AGOTADA"), escalados con `hud-scale` y partidos en dos líneas si no caben.
- **Skin:** `CircuitCrossCanvas` toma la skin de un contexto propio (`CrossSkinContext`), y `CircuitCrossPlayer` la lee de `?skin=` con `useSyncExternalStore` y la escribe con `history.replaceState`, como NEON ASCENT (sin compartir código con él).

---

## Estructura de archivos

```
features/games/data/catalog.ts                 # + circuit-cross
features/games/lib/filter-games.test.ts        # catálogo con 6 juegos; ARCADE incluye circuit-cross
app/globals.css                                # + .cover-cross
features/arcade/playable.ts                    # + "circuit-cross"
shared/lib/immersive-paths.ts (+ test)         # + /juegos/circuit-cross/jugar
app/juegos/circuit-cross/jugar/page.tsx        # <CircuitCrossPlayer game={getGameById("circuit-cross")} />
features/arcade/circuit-cross/
  engine/constants.ts
  engine/lanes.ts (+ lanes.test.ts)            # carriles, velocidad por nivel, ciclo glitch, apoyo, reglas de cruce
  engine/state.ts (+ state.test.ts)            # saltos, choques, flujo, puertos, batería, paquete, rondas, fases, entradas
  engine/skins.ts (+ skins.test.ts)            # classic / neon / retro como datos
  engine/render.ts                             # tablero, carriles, piezas, puertos, BIT, paquete, HUD, batería, carteles
  components/cross-audio.ts                    # AudioContext del juego
  components/skin-context.ts                   # CrossSkinContext
  components/CircuitCrossCanvas.tsx            # bucle, gestos, teclado, mando, WebAudio, onStats/onGameOver
  components/CircuitCrossPlayer.tsx            # ArcadePlayer 420×560 + compact, home, pad y skin
supabase/migrations/<ts>_add_circuit_cross_game.sql
docs/evidence/spec-15/                         # capturas revisadas + README
```

- `features/arcade/circuit-cross/` no importa nada de otro juego. No necesita archivos en `public/games/circuit-cross/`.
- No se cambian `ArcadePlayer`, `Hud`, `Gamepad`, `Nav` ni el contrato del canvas.

---

## Plan de implementación

1. **Catálogo, portada, ruta y pantalla inmersiva (test primero).** Actualizar `filter-games.test.ts` (6 juegos; ARCADE → `["brick-breaker", "snake", "circuit-cross"]`; buscar "circuit" → `["circuit-cross"]`) y `immersive-paths.test.ts`; añadir la entrada del catálogo, `.cover-cross`, el id en `PLAYABLE_GAME_IDS`, la ruta en `IMMERSIVE_PATHS` y la página con un `CircuitCrossPlayer` mínimo (canvas vacío). Prueba manual: el build lista `/juegos/circuit-cross/jugar` y la Biblioteca muestra 6 juegos.
2. **Motor con test primero (`rng` con semilla, `dt` de 1/60).**
   - **Carriles:** todos con periodo ≥ 15 casillas; huecos del flujo de 2–3 casillas y piezas flotantes ≥ 2; huecos de autopista ≥ 3; en cada carril glitch, muestreando el ciclo cada 0,05 s, siempre hay un grupo no desaparecido; `glitchState` en 0, 2,9 → sólido, 3,0 y 3,7 → aviso, 3,8 y 4,9 → desaparecido; `speedFactor(1) = 1`, `speedFactor(9) = 1,96`, `speedFactor(20) = 2`; una pieza que sale por un lado reaparece por el otro tras recorrer el periodo.
   - **Inicio:** fase `intro`, BIT en la fila 13 columna 5, 3 vidas, 0 puntos, nivel 1, batería 30, puertos vacíos y paquete en la mediana. Las pulsaciones durante la intro se ignoran; la intro dura 1,5 s.
   - **Salto:** "up" deja a BIT en la fila 12 tras 0,1 s, suma 10 y emite `"hop"`; volver a bajar y subir no suma otra vez; una pulsación durante el salto se ejecuta al aterrizar (y si hay dos, solo la última).
   - **Bordes:** "left" en la columna 0 y "down" en la fila 13 emiten `"bump"` sin moverse.
   - **Vehículo:** con un coche sobre la casilla de destino, muerte `"vehicle"`, 2 vidas, y tras 1 s BIT vuelve a la salida con la batería llena.
   - **Flujo:** saltar a la fila 5 sin pieza debajo → `"stream"`; sobre una barcaza, BIT se desplaza con ella; arrastrado hasta que el centro sale del canvas → `"edge"`; sobre un glitch que desaparece → `"glitch"`.
   - **Puertos:** desde la fila 1 alineado con un puerto libre, entrega: puerto ocupado, `score += 50 + floor(batería) × 10`, `"deliver"` y nuevo viaje; desalineado o con el puerto lleno → `"bump"` y sigue en la fila 1.
   - **Paquete:** pisarlo pone `carrying`; la entrega siguiente vale el doble; morir lo pierde.
   - **Ronda:** con los 4 puertos llenos, +250, `"round"`, fase `round` 1,5 s, después puertos vacíos, nivel 2 y batería `batteryFor(2) = 28`.
   - **Batería:** baja 1 por segundo solo en `playing`; en 0 → `"battery"`. `batteryFor(1) = 30`, `batteryFor(6) = 20`, `batteryFor(10) = 20`.
   - **Fin:** con la última vida, `gameover`; después el estado no cambia salvo `clock`. `crossStats` devuelve `{ score, lives, level }`.
   - **Entradas:** `keyToDir` (flechas, WASD, Espacio → "up", otras → null), `padToDir` (cruceta, A/B → "up", START/SELECT → null), `swipeToDir` (dominante; por debajo de 20 → "up").
   - **Subpasos:** con `dt = 0,05` un coche rápido nunca atraviesa a BIT sin matarlo.
   - **Determinismo:** misma semilla y mismas pulsaciones → mismo estado tras 600 pasos.
   - **Skins:** las tres definen todas las claves con valores CSS válidos; `classic` sale de `DEFAULT_ARCADE_PALETTE`; `retro` tiene `pixel > 0`, `glow = 0` y como mucho 4 colores opacos; el color de BIT no coincide con el de los vehículos en ninguna skin.
3. **Render y componentes.** `render.ts` (estado, skin, opciones de escala y pausa), `cross-audio.ts`, `skin-context.ts`, `CircuitCrossCanvas.tsx` (acumula direcciones de teclado, gestos y mando hasta el siguiente fotograma; reproduce `events`; `onStats` solo cuando cambian puntuación, vidas o nivel; `onGameOver` una vez) y `CircuitCrossPlayer.tsx` (arena 420×560, `compact`, `home`, `pad`, `skin` con `?skin=`). Prueba manual en escritorio y en emulación táctil: los dos HUD coinciden; las tres skins se ven bien.
4. **Leaderboard.** Crear la migración `add_circuit_cross_game` con los textos copiados de `catalog.ts`, aplicarla con `npx supabase db push --linked --yes`, ejecutar `npm run db:types` y revisar los asesores.
5. **Verificación con Playwright** a 1440×900, 1280×720 y 390×844 (con `hasTouch`), del juego (tres skins, pausa, GAME OVER) y del leaderboard, con cada captura revisada y versionada en `docs/evidence/spec-15/`. Borrar las filas de prueba de `scores` al terminar.
6. **Documentación.** Actualizar `CLAUDE.md` (Project state, rutas, `IMMERSIVE_PATHS`, tabla **Implemented games** con `circuit-cross`, ARCADE, 1000000, 420×560) y `references/implemented-games/Implement Games.md`.

---

## Criterios de aceptación

**Juego:**

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores, y el build lista `/juegos/circuit-cross/jugar`.
- [ ] `features/arcade/circuit-cross/` no importa nada de otro juego, y `ArcadePlayer`, `Hud`, `Gamepad` y `Nav` no cambian.
- [ ] La Biblioteca muestra 6 juegos; el chip ARCADE incluye CIRCUIT CROSS con la portada `cover-cross`.
- [ ] Al entrar se ve "¡CRUZA!" y "FLECHAS O DESLIZA PARA MOVERTE" durante 1,5 s; después BIT responde.
- [ ] Flechas, WASD, la cruceta y deslizar en el canvas mueven a BIT una casilla por pulsación; Espacio, A, B y un toque corto lo hacen avanzar. Tocar o deslizar no hace zoom ni desplaza la página a 390 px.
- [ ] En tierra BIT no sale del tablero; en el flujo viaja sobre barcazas y glitch, y muere al caer al flujo, al desaparecer el glitch o al ser arrastrado fuera.
- [ ] Un glitch avisa (contorno discontinuo, sin parpadeo) antes de desaparecer.
- [ ] Un aerodeslizador mata a BIT; la batería baja y al agotarse mata.
- [ ] Entrar en un puerto libre alineado suma puntos y devuelve a BIT a la salida; un puerto lleno o una pared bloquean sin matar. El paquete duplica la entrega siguiente.
- [ ] Con los 4 puertos llenos aparece "RONDA 2", los puertos se vacían y el tráfico va más rápido.
- [ ] El HUD del canvas (puntos, ronda, vidas) coincide con el del Reproductor.
- [ ] Al perder la última vida se ve "GAME OVER" con la causa y, 1,5 s después, el modal. FIN lo abre al instante.
- [ ] PAUSA, P, Escape y START congelan el juego, la batería y el sonido; al reanudar nada salta. JUGAR DE NUEVO empieza con 3 vidas, 0 puntos y ronda 1.
- [ ] Con `?skin=neon` y `?skin=retro` se ven esas skins, y con `?skin=otra`, `classic`; COLORES y SELECT cambian la skin sin pausar ni reiniciar, y el mando sigue a la skin.
- [ ] No hay barra de navegación en `/juegos/circuit-cross/jugar`; REGRESAR AL ARCADE VAULT lleva a la Home.
- [ ] A 390×844 en vertical, HUD, pantalla y mando se ven a la vez sin desplazar; en horizontal en un teléfono aparece "GIRA EL MÓVIL" y el juego se pausa.
- [ ] Hay un solo bucle de animación, también al salir y volver; el canvas cabe a 1440×900 y 1280×720.
- [ ] La consola no muestra errores y ningún recurso, nombre ni texto viene de un juego o marca existente.

**Leaderboard:**

- [ ] `games` tiene la fila `circuit-cross` con los textos de `catalog.ts`, `max_score` 1000000 y `sort_order` 6.
- [ ] GUARDAR crea en `scores` una fila con `game_id` `circuit-cross`, el nombre y la puntuación exactos y `user_id` `null`. `submit_score` rechaza 1000001 y un segundo envío antes de 10 s.
- [ ] El Salón muestra las pestañas METEOR STORM, FALLING BLOCKS, BRICK BREAKER, NEON SNAKE, NEON ASCENT y CIRCUIT CROSS, en ese orden, con su top 12. El Detalle muestra el top 10 y MEJOR GLOBAL igual al #01.
- [ ] Sin puntuaciones, el Salón y el Detalle muestran "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA"; sin Supabase, filas simuladas y guardado solo local.
- [ ] Los asesores de Supabase no muestran avisos nuevos, aparte del de `submit_score`, que es intencionado.

---

## Decisiones

- **Sí:** id `circuit-cross` y título "CIRCUIT CROSS", con un robot mensajero (BIT), aerodeslizadores, flujo de datos, barcazas, bloques glitch y puertos de carga. Mantiene el género de la propuesta de la game jam sin copiar el nombre, el personaje ni el tablero de un juego existente.
- **Sí:** 4 puertos (no 5), batería por viaje (no reloj de ronda), paquete opcional en la mediana que duplica la entrega, y bordes y puertos llenos que **bloquean** en vez de matar: reglas propias y más amables en táctil.
- **Sí:** canvas vertical 420×560 y la pantalla inmersiva de SPEC 10 (mando, compacto, sin barra, REGRESAR, GIRA EL MÓVIL), solo con las props que ya existen.
- **Sí:** movimiento por casillas con salto de 0,1 s y una pulsación guardada; en el flujo la `x` es continua (la arrastra la plataforma) y al volver a tierra se redondea a la columna.
- **Sí:** deslizar en el canvas como control táctil y toque corto = avanzar (el movimiento más frecuente).
- **No:** mantener pulsado para avanzar varias casillas: en táctil y en el mando provoca saltos no deseados.
- **Sí:** 3 vidas, `max_score` 1000000 (techo generoso), categoría `ARCADE`, color `cyan`, `sort_order` 6, y valores de relleno del catálogo (`best` 2400, `plays` "980") como los demás juegos.
- **Sí:** tres skins como datos del juego, elegidas con `?skin=` y COLORES / SELECT, como NEON ASCENT.
- **Sí:** portada nueva `.cover-cross`, añadido documentado al CSS portado.
- **Sí:** juego y leaderboard en un solo spec, como exige la skill `arcade-game-spec`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un carril de flujo o glitch deja un tramo imposible de cruzar. | Patrones fijos con huecos de 2–3 casillas, grupos glitch desfasados y tests que lo comprueban en todo el ciclo. |
| `dt` grande hace que un coche atraviese a BIT. | `dt` limitado a 0,05 y subpasos de 1/120 s, con test. |
| Un deslizamiento corto se confunde con un toque. | Umbral de 20 px CSS y dirección dominante; el toque solo avanza, que es lo más frecuente. |
| El dedo tapa a BIT en móvil. | El mando está debajo de la pantalla y deslizar funciona en cualquier punto del canvas. |
| Zoom, desplazamiento o selección al tocar. | `touch-action: none`, `user-select: none` y `preventDefault`; criterio a 390×844 con `hasTouch`. |
| La batería de 20 s en rondas altas no da tiempo a cruzar. | Un cruce directo son 13 saltos (1,3 s más esperas); 20 s deja margen. Se ajusta en la verificación. |
| `max_score` arbitrario deja pasar puntuaciones infladas por debajo del techo. | Misma defensa que en los otros juegos; el antitrampas fuerte queda fuera. |

---

## Lo que **no** entra en este spec

- Sistema de skins de la plataforma (preferencia guardada).
- Avanzar manteniendo pulsado, power-ups, enemigos en el flujo, puertos con bonus, personajes desbloqueables.
- Mandos físicos, vibración, silencio y volumen.
- Animaciones de muerte elaboradas.
- Antitrampas fuerte.

Cada uno de estos puntos, si llega, irá en su propio spec.
