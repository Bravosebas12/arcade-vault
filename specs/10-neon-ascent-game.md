# SPEC 10 — Juego y leaderboard: NEON ASCENT (salto de pared)

> **Estado:** Implementado (PR #30, 2026-12-21)
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-21
> **Objetivo:** Crear desde cero el juego `neon-ascent` ("NEON ASCENT"), una subida sin fin por un pozo vertical saltando de pared a pared mientras sube una marea láser, aislado en `features/arcade/neon-ascent/` y servido por su ruta `/juegos/neon-ascent/jugar`, con su canvas vertical de 420×640, sus controles táctiles (tocar en cualquier parte) y de teclado, sus tres skins (`classic`, `neon` y `retro`) y su HUD; abrir la categoría nueva `PLATFORM` y registrar el juego en el leaderboard de Supabase (Salón, Detalle y MEJOR GLOBAL).

---

## Por qué existe este spec

NEON ASCENT es el juego "Principal" de `references/to-do/TODO.md` (categoría nueva `PLATFORM`, canvas vertical 420×640, una vida, `max_score` 1000000, 1 punto por cada 10 px de altura máxima más bonus). Esta es la **variante C** de la game jam: en lugar de saltar sobre plataformas, la figura sube por un **pozo** entre dos paredes de neón y solo sabe hacer una cosa: **saltar a la pared contraria**, agarrarse y deslizarse despacio. Debajo sube una marea láser cada vez más rápida. Toda la decisión del jugador es **cuándo** saltar.

Se diseña **desde cero**: no hay carpeta en `references/started-games/` (ya no quedan prototipos sin portar), así que este spec define todas las mecánicas, constantes, controles y textos. No hay nada que importar ni que limpiar.

Relación con la plataforma:

- **Catálogo:** hoy hay ARCADE ×2, PUZZLE ×1 y SHOOTER ×1. Este juego abre `PLATFORM`, que no existe: hace falta ampliar el `check` de `games.category`, el tipo `GameCategory` y `CATS`.
- **Móvil:** es el primer juego diseñado para vertical y para un pulgar. Se juega entero tocando el canvas en cualquier punto, sin botones virtuales encima del juego; además, debajo de la pantalla hay un mando virtual (el bloque GAMEPAD del prototipo) que funciona en PC y en móvil, y la pantalla de juego no tiene barra de navegación.
- **Leaderboard:** hoy no tiene fila en `games`. Este spec la añade (`sort_order` 5) en la misma entrega.
- **Distinto de las variantes A y B:** A salta sola sobre plataformas y se dirige arrastrando el pulgar en horizontal; B carga el salto manteniendo y soltando. C no tiene plataformas que pisar (salvo repisas de descanso), no tiene control horizontal ni carga: un toque = un salto de pared, y el peligro viene de abajo y de las paredes.

---

## Alcance

**Entra:**

- **Juego:**
  - **Mecánica:**
    - pozo vertical de 340 px de ancho entre dos paredes de 40 px; el mundo se mide en **altitud** (px hacia arriba desde la base, que está a 0)
    - la figura (una chispa de 16×22) empieza agarrada a la pared izquierda, de pie sobre la base
    - **agarrada**, se desliza hacia abajo a 60 px/s (en pared normal); un toque la lanza a la pared contraria con un arco fijo: tarda 0,6 s en cruzar y llega unos 126 px más arriba
    - **en el aire no hay segunda acción** (no hay rebote ni doble salto): el juego tiene una sola acción. Un toque en el aire se guarda 0,12 s (búfer) y se ejecuta al agarrarse; para esquivar un tramo peligroso de la pared contraria se espera deslizándose o de pie en una **repisa**, que por eso abundan
    - las paredes se generan por **tramos** de 80 px, con un tipo por lado:
      - `normal`: se agarra y se desliza a 60 px/s
      - `slick` (helada): se agarra, pero se desliza a 300 px/s
      - `void` (hueco sin agarre): no se puede agarrar; la figura rebota con la mitad de velocidad horizontal y sigue cayendo hacia la otra pared
      - `shock` (electrificada): ciclo de 1,8 s (1,2 s apagada, 0,4 s de aviso dentro de esa ventana, 0,6 s encendida); tocarla o estar agarrada a ella mientras está encendida mata; apagada se agarra como una normal
    - **repisas** (`ledge`): salientes finos de 36×8 pegados a un tramo normal; son de un solo sentido (se atraviesan desde abajo) y sobre ellas la figura no se desliza: sirven para esperar a que se apague un tramo eléctrico sin perder altura. Como no hay rebote, son el recurso principal para esperar: salen en el 30 % de los tramos normales, nunca pasan más de 4 tramos sin una y hay una garantizada frente a cada tramo eléctrico (ver Generador)
    - **drones**: esferas de radio 9 que cruzan el pozo en horizontal rebotando entre las paredes; tocarlos mata
    - **orbes**: esferas amarillas de radio 7 en el centro del pozo; cada una suma 50 puntos
    - **marea láser**: una banda de luz que sube desde abajo; empieza 240 px bajo la base, se pone en marcha 1 s después del cartel de inicio y sube a `min(40 + 7 × (nivel − 1), 140)` px/s (curva suave: llega al tope en el nivel 16, a 1500 m); además nunca se queda más de 80 px por debajo del borde inferior de la pantalla (la cámara la arrastra)
    - **cámara**: solo sube; mantiene la figura al menos 260 px por encima del borde inferior
    - **cadena**: saltar en los 0,3 s siguientes a agarrarse suma 1 a la cadena (máximo 10) y da `2 × cadena` puntos; un salto lento la pone a 0
    - **nivel**: `1 + floor(altitudMáxima / 1000)` (uno cada 100 m); cada nivel acelera la marea y hace aparecer peligros nuevos (helada desde el 2, huecos desde el 3, electricidad desde el 4, drones desde el 5; después, más densidad y drones más rápidos)
    - **una vida**: la tocan la marea, un dron o un tramo eléctrico encendido, o cae por el borde inferior → fase `dying` (1 s, la figura se deshace en chispas) → "GAME OVER" con la causa.
  - **Controles:**
    - **táctil:** tocar en cualquier parte del canvas = saltar (en el aire, el toque se guarda para el siguiente agarre). No hay arrastres, ni botones virtuales, ni zonas: se juega con un pulgar en vertical.
    - **mando virtual** (debajo de la pantalla, en PC y en móvil): ↑, A y B = saltar; ← y → = saltar si apuntan a la pared contraria; START = pausa; SELECT = colores (ver Pantalla de juego).
    - **teclado:** Espacio, ↑ o W = saltar; ←/A y →/D = saltar si apuntan a la pared contraria.
    - **ratón:** clic en el canvas o en el mando = saltar (mismo evento `pointerdown`).
    - P y Escape (pausa) y FIN son del contenedor (`ArcadePlayer`).
  - **Canvas:** 420×640 en vertical, con HUD interno de 36 px arriba ("PUNTOS 000000", "123 m" y "NV 01"), indicador de cadena "×N" junto a la figura, cartel de inicio "¡SUBE!" con la pista "TOCA O ESPACIO PARA SALTAR", cartel "NIVEL N" al subir de nivel y pantalla "GAME OVER" con la causa. Los carteles se ajustan al ancho del pozo (entre las paredes, `layoutAscentBanner`, con test) sobre una banda translúcida propia de cada skin, y en pausa no se dibuja el de inicio ni el de nivel (manda "EN PAUSA"; auditoría móvil, H-6 a H-8). Tres skins: `classic` (por defecto), `neon` y `retro`.
  - **Sonidos:** pitidos sintetizados con WebAudio (salto, agarre, orbe, nivel, muerte). Sin archivos de audio.
  - **Integración:**
    - categoría nueva `PLATFORM` (tipo, `CATS`, chip de la Biblioteca)
    - entrada del catálogo con su portada nueva `cover-ascent`
    - ruta propia y `neon-ascent` en `PLAYABLE_GAME_IDS`
    - `ArcadePlayer` con `arena` de 420×640.
  - **Tests del motor**, incluidos los del generador (siempre hay un siguiente agarre alcanzable).
- **Leaderboard:**
  - Migración `add_platform_category_and_neon_ascent_game`: amplía el `check` de `games.category` con `PLATFORM` e inserta la fila de `games` con los mismos textos que el catálogo, `max_score` 1000000 y `sort_order` 5.
  - GUARDAR envía la puntuación y el nombre exactos por `submit_score`, y escribe `av_scores` y `av_player_name`.
  - Pestaña propia en el Salón de la Fama (top 12, después de METEOR STORM, FALLING BLOCKS, BRICK BREAKER y NEON SNAKE), top 10 en el Detalle y MEJOR GLOBAL real.
  - La tarjeta de la Biblioteca y ACTIVIDAD EN VIVO de la Home la incluyen automáticamente.
  - Sin puntuaciones: "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA". Sin Supabase: filas simuladas y guardado solo local.

**Fuera de alcance (para specs futuros):**

- El **sistema de skins** de la plataforma (selector en la UI, preferencia guardada, skins de los otros juegos). Este juego define sus tres skins como datos y las dibuja; mientras no exista ese sistema, la skin se elige con el parámetro `?skin=classic|neon|retro` de su propia ruta y con el botón COLORES del HUD (ver Pantalla de juego y Convenciones).
- Mandos físicos (API Gamepad del navegador) y vibración: el mando de este spec es solo virtual, en pantalla.
- Mando virtual, modo inmersivo sin barra de navegación y botón REGRESAR AL ARCADE VAULT en los otros 4 juegos: las props son opcionales y quedan listas para que un spec de móvil los active.
- Salto corto/largo según la duración del toque, deslizar para otras acciones, power-ups (escudo, imán), personajes o figuras desbloqueables.
- Botón de silencio o volumen; vibración (`navigator.vibrate`).
- Retos diarios con semilla compartida, fantasma del mejor intento.
- Antitrampas fuerte, aparte del `max_score`.

---

## Modelo de datos

### Juego

Constantes en `features/arcade/neon-ascent/engine/constants.ts`. Coordenadas: `x` de 0 a 420 de izquierda a derecha; `y` es **altitud** en px, hacia arriba, con la base en 0. Velocidades en px/s; tiempos en s.

```ts
export const W = 420, H = 640, HUD_H = 36;
export const WALL_W = 40;
export const LEFT_X = WALL_W;               // 40: cara interior de la pared izquierda
export const RIGHT_X = W - WALL_W;          // 380: cara interior de la pared derecha
export const PLAYER_W = 16, PLAYER_H = 22;  // y del jugador = altitud de sus pies

export const GRAVITY = 1500;
export const JUMP_VX = 540, JUMP_VY = 660;  // cruza 324 px en 0,6 s y sube ≈126 px
export const JUMP_BUFFER = 0.12;            // un toque en el aire espera 0,12 s al siguiente agarre
export const MAX_FALL = 700;                // velocidad máxima de caída en el aire
export const SLIDE_SPEED = 60, SLICK_SLIDE = 300;
export const VOID_BOUNCE = 0.5;             // fracción de vx que conserva al rebotar en un hueco

export const SEGMENT_H = 80;
export const SAFE_SEGMENTS = 3;             // tramos 0..2 siempre normales
export const LEDGE_W = 36, LEDGE_H = 8;
export const LEDGE_CHANCE = 0.3, LEDGE_MAX_GAP = 4; // 30 % de los tramos normales; nunca más de 4 tramos sin repisa
export const SHOCK_PERIOD = 1.8, SHOCK_ON = 0.6, SHOCK_WARN = 0.4;
export const DRONE_R = 9, DRONE_GAP = 4;    // al menos 4 tramos entre drones
export const DRONE_SPEED_BASE = 70, DRONE_SPEED_PER_LEVEL = 8, DRONE_SPEED_MAX = 150;
export const ORB_R = 7, ORB_POINTS = 50, ORB_CHANCE = 0.35;

export const QUICK_WINDOW = 0.3, CHAIN_MAX = 10, CHAIN_POINTS = 2;
export const LEVEL_HEIGHT = 1000;           // 100 m por nivel
export const PX_PER_POINT = 10;             // 1 punto = 1 m = 10 px

export const TIDE_START = -240, TIDE_GRACE = 1.0;
export const TIDE_BASE = 40, TIDE_PER_LEVEL = 7, TIDE_MAX = 140; // curva suave: tope en el nivel 16
export const TIDE_LAG = 80;                 // la marea nunca queda más de 80 px bajo la pantalla
export const CAMERA_LEAD = 260;             // la figura queda al menos 260 px sobre el borde inferior

export const INTRO_TIME = 1.5, DYING_TIME = 1.0, LEVEL_BANNER = 1.0;

export type Side = "left" | "right";
export type WallKind = "normal" | "slick" | "void" | "shock";
export type DeathCause = "tide" | "shock" | "drone" | "fall";
```

**Comprobación del arco:** con `JUMP_VX` 540 la figura recorre 340 − 16 = 324 px en 0,6 s; con `JUMP_VY` 660 y gravedad 1500 sube 660·0,6 − 750·0,36 = 126 px, con un pico de 145 px a los 0,44 s. Saltar en cadena da unos 210 px/s de subida, muy por encima del tope de la marea (140 px/s, un margen del 50 %): un jugador experto escapa con holgura y el medio puede permitirse pausas en las repisas.

**Curva de dificultad (decidida el 2026-12-21: la suave):** el objetivo es que un jugador medio dure de 3 a 5 minutos. La marea arranca a 40 px/s y sube 7 px/s por nivel hasta 140; los peligros y los drones aparecen en los mismos niveles que antes, pero con menos densidad y drones más lentos. Hasta el nivel 4 (300 m) la marea va a menos de 61 px/s, más despacio que el deslizamiento combinado con saltos tranquilos, así que los primeros minutos sirven para aprender. Las constantes se ajustan en la verificación con el bot y partidas manuales.

### Introducción de peligros por nivel

| Nivel | Altura    | Novedad                                   | Prob. de tramo peligroso por lado | Drones               | Marea (px/s) |
| ----- | --------- | ----------------------------------------- | --------------------------------- | -------------------- | ------------ |
| 1     | 0–99 m    | solo paredes normales, repisas y orbes    | 0                                 | no                   | 40           |
| 2     | 100–199 m | `slick`                                   | 0,10                              | no                   | 47           |
| 3     | 200–299 m | `void`                                    | 0,14                              | no                   | 54           |
| 4     | 300–399 m | `shock`                                   | 0,18                              | no                   | 61           |
| 5     | 400–499 m | drones                                    | 0,22                              | 0,08 por tramo, 102  | 68           |
| L ≥ 6 | …         | más densidad                              | `min(0,10 + 0,04 × (L − 2), 0,45)` | `min(0,08 + 0,02 × (L − 5), 0,25)`, `min(70 + 8 × (L − 1), 150)` | `min(40 + 7 × (L − 1), 140)` |

El tipo peligroso se elige al azar, con la misma probabilidad, entre los ya desbloqueados. Las repisas aparecen en el 30 % de los tramos normales desde el nivel 1, más las forzadas por las reglas 5b y 5c del generador.

### Generador (`engine/generator.ts`)

```ts
export type Segment = {
  index: number;                    // tramo k cubre la altitud [80k, 80k + 80)
  left: WallKind; right: WallKind;
  ledge: Side | null;               // repisa en la parte alta del tramo, solo en un lado normal
  shockOffset: number;              // desfase del ciclo eléctrico, en s (0..SHOCK_PERIOD)
};
export function isGrabbableKind(kind: WallKind): boolean;  // normal y slick; shock no cuenta (depende del tiempo)
export function generateSegment(prev: readonly Segment[], index: number, level: number, rng: () => number): {
  segment: Segment; drone: Drone | null; orb: Orb | null;
};
```

Reglas, que garantizan que **siempre hay un siguiente agarre alcanzable** sin depender del tiempo:

1. Los tramos 0, 1 y 2 son normales en los dos lados, sin drones.
2. **Nunca dos tramos no agarrables** (`void` o `shock`) **seguidos en el mismo lado**: si el tramo k − 1 de un lado no es agarrable, el tramo k de ese lado se fuerza a `normal` o `slick`.
3. **Nunca los dos lados no agarrables en el mismo tramo**: si salen los dos, el derecho se fuerza a `normal`.
4. **Consecuencia** (la que se prueba): desde cualquier punto agarrable de un lado, un salto llega a la pared contraria entre 0 y 145 px más arriba, es decir, al tramo k + 1 o k + 2 del otro lado (según dónde se salte dentro del tramo k); la regla 2 asegura que al menos uno de los dos es agarrable, y la figura puede elegir el momento deslizándose. Así existe un camino infinito que no depende del ciclo eléctrico.
5. Las repisas solo van en lados `normal` y nunca en el tramo que está justo encima de un `void` del mismo lado. Además, como no hay rebote en el aire:
   - 5b. **Nunca más de `LEDGE_MAX_GAP` (4) tramos seguidos sin repisa**: si los 4 anteriores no tienen, este tramo lleva una en un lado `normal` (si los dos lo son, se elige al azar).
   - 5c. **Repisa frente a cada tramo eléctrico**: cuando el tramo k de un lado es `shock`, el tramo k − 1 o k − 2 del lado contrario (el más alto que sea `normal`) lleva repisa, para poder esperar de pie a que se apague antes de saltar. Si ninguno de los dos es `normal`, el `shock` se cambia a `slick`.
6. Un dron solo aparece si no hay otro en los 4 tramos anteriores; nace en el centro del tramo, con `x` al azar entre las paredes y `vx = ±velocidad(nivel)`.
7. Un orbe aparece con probabilidad 0,35 en un tramo sin dron, con `x` entre `LEFT_X + 60` y `RIGHT_X − 60`.
8. El ciclo eléctrico de un tramo es `(clock + shockOffset) mod SHOCK_PERIOD`: está encendido si el resultado es ≥ 1,2; avisa entre 0,8 y 1,2 (zigzag discontinuo fijo, sin parpadeo; ver Skins). La ventana apagada (1,2 s) es el doble del vuelo (0,6 s).

Los tramos se generan de forma perezosa hasta dos pantallas por encima de la cámara, y los que quedan más de 200 px bajo la marea se descartan (junto con sus drones y orbes).

### Estado y funciones (`engine/state.ts`)

```ts
export type AscentPhase = "intro" | "playing" | "dying" | "gameover";
export type AscentInput = { taps: number };          // toques y pulsaciones desde el paso anterior
export type AscentEvent = "jump" | "grab" | "orb" | "level" | "die";

export type Player = {
  x: number; y: number; vx: number; vy: number;     // y = altitud de los pies
  mode: "cling" | "air";
  side: Side;                                        // pared agarrada o hacia la que vuela
  onLedge: boolean;
  airTime: number; clingTime: number;
  buffer: number;                                    // s restantes de un toque guardado
};
export type Drone = { id: number; x: number; y: number; vx: number };
export type Orb = { id: number; x: number; y: number };

export type AscentState = {
  phase: AscentPhase;
  timer: number;                    // s restantes de intro / dying
  clock: number;                    // s de juego (fase playing), para ciclos y parpadeos
  levelBanner: number;              // s restantes del cartel "NIVEL N"
  player: Player;
  cameraY: number;                  // altitud del borde inferior de la pantalla
  tideY: number;                    // altitud del borde superior de la marea
  tideDelay: number;                // s que faltan para que la marea arranque
  segments: Segment[];              // ventana visible + margen, ordenada por index
  drones: Drone[]; orbs: Orb[];
  nextId: number;
  maxAltitude: number;
  orbBonus: number; chainBonus: number; chain: number;
  score: number; level: number;
  cause: DeathCause | null;
  events: AscentEvent[];            // sonidos de este paso
};

export function createAscentState(rng: () => number): AscentState;   // fase "intro", jugador agarrado a la izquierda en y = 0
export function stepAscent(state: AscentState, input: AscentInput, dt: number, rng: () => number): AscentState;
export function ascentStats(state: AscentState): GameStats;         // { score, lives: null, level }
export function tideSpeedFor(level: number): number;
export function levelFor(maxAltitude: number): number;
export function wallAt(state: AscentState, side: Side, y: number): WallKind;
export function isShockOn(segment: Segment, clock: number): boolean;
```

Reglas de `stepAscent`:

- **Intro:** `timer` baja; los toques se ignoran; al llegar a 0, fase `playing` y `tideDelay = TIDE_GRACE`.
- **Toques** (en `playing`), uno por cada `input.taps`:
  - agarrada: salto a la pared contraria (`vx = ±JUMP_VX`, `vy = JUMP_VY`, `mode = "air"`, `side` = contraria, `airTime = 0`), evento `"jump"`; si `clingTime ≤ QUICK_WINDOW`, `chain = min(chain + 1, 10)` y `chainBonus += 2 × chain`; si no, `chain = 0`. Al saltar desde una repisa, igual.
  - en el aire: `buffer = JUMP_BUFFER` (no hay rebote ni doble salto).
- **Agarrada:** `y −= velocidad × dt` (60 en `normal` o `shock` apagado, 300 en `slick`, 0 en repisa); si el tramo bajo los pies pasa a `void`, la figura se suelta (`mode = "air"`, `vx = 0` hacia la pared, `vy = 0`); si `buffer > 0` al agarrarse, salta en ese mismo paso (cuenta como salto rápido).
- **Aire:** `vy = max(vy − GRAVITY × dt, −MAX_FALL)`, `x += vx × dt`, `y += vy × dt`, `airTime += dt`. Al tocar la cara interior de una pared se mira el tipo en la altitud del centro de la figura:
  - `normal`, `slick` o `shock` apagado: se agarra (`mode = "cling"`, `x` pegada a la pared, `vx = vy = 0`, `clingTime = 0`), evento `"grab"`.
  - `shock` encendido: muerte (`"shock"`).
  - `void`: `vx = −vx × VOID_BOUNCE`, invierte `side`; sigue en el aire.
  - Si cae sobre la parte alta de una repisa con `vy ≤ 0`: se queda de pie (`mode = "cling"`, `onLedge = true`).
- **Choques letales:** agarrada a un `shock` encendido; círculo de dron contra el rectángulo de la figura; `player.y ≤ tideY`; `player.y + PLAYER_H < cameraY`. Fase `dying` con `timer = DYING_TIME`, `cause`, evento `"die"`; al terminar, `gameover`. **Después de `gameover`, el estado no cambia salvo `clock`.**
- **Orbes:** al solaparse, `orbBonus += 50`, se quita y evento `"orb"`.
- **Drones:** `x += vx × dt`; rebotan en `LEFT_X + DRONE_R` y `RIGHT_X − DRONE_R`.
- **Puntuación:** `maxAltitude = max(maxAltitude, player.y)`; `score = floor(maxAltitude / 10) + orbBonus + chainBonus`. Deslizarse hacia abajo nunca resta.
- **Nivel:** `level = levelFor(maxAltitude)`; si sube, evento `"level"` y `levelBanner = 1`.
- **Cámara y marea:** `cameraY = max(cameraY, player.y − CAMERA_LEAD)`; con `tideDelay` agotado, `tideY += tideSpeedFor(level) × dt`; siempre `tideY = max(tideY, cameraY − TIDE_LAG)`.
- **Mundo:** genera tramos hasta `cameraY + 2 × H` y descarta los que quedan por debajo de `tideY − 200`.
- **Aleatoriedad:** solo el `rng` inyectado (`features/arcade/lib/rng.ts` en el canvas, con semilla en los tests).

### Skins (`engine/skins.ts`)

Datos puros: `type AscentSkinId = "classic" | "neon" | "retro"`, `isAscentSkinId`, `ASCENT_SKINS: Record<AscentSkinId, AscentSkin>` (resueltas con `DEFAULT_ARCADE_PALETTE`) y `resolveAscentSkin(id, palette)`, que el canvas llama en el mismo efecto que lee la paleta, porque `classic` y `neon` siguen los tokens del sitio. `AscentSkin` tiene los colores de cada elemento y estas opciones de dibujo: `glow` (`shadowBlur`), `glowMobile` (factor con `pointer: coarse`), `trail`, `pixel` (rejilla de dibujo, 0 = sin ajuste), `scanlines` y `backdrop` (`"altitude" | "tunnel" | "ticks"`). Solo importa el tipo `ArcadePalette`; `--bg-3` va como literal `#15151f` porque `ArcadePalette` no lo incluye. Diseño completo y vista previa: `references/templates/games with themes/neon-ascent/` (`README.md`, `preview.html`).

**Significado de los colores (`classic` y `neon`):** cian = se agarra (paredes y repisas); magenta = mata (marea, drones y la cara de un tramo eléctrico encendido); amarillo = rayo y orbes; verde = solo la figura. **Cada peligro se distingue por su forma** en las tres skins: la helada es el tramo más claro, con rayas diagonales; el hueco está vacío, con contorno discontinuo o de puntos; el eléctrico lleva un zigzag (fino apagado, discontinuo en aviso, grueso y con chispas hacia el pozo encendido).

| Elemento | `classic` (por defecto) | `neon` | `retro` («Fósforo de pozo»: `#031a09` F0, `#0b4a1d` F1, `#2fa84f` F2, `#b6f5a0` F3) |
| --- | --- | --- | --- |
| Fondo del pozo | `--bg` liso, línea `--line` cada 10 m y etiqueta `--ink-dim` cada 50 m | degradado `#14052c`→`#07020f` con rejilla en túnel cian al 10 % (parallax 0,5) | F0 liso, marcas F1 en las caras cada 10 m |
| Pared `normal` | relleno `--bg-3`, cara de 3 px `--cyan` | tubo doble cian con `glow` 14 | ladrillos F1 con llagas F0, cara F2 de 4 px |
| Pared `slick` | relleno `--ink` con rayas diagonales `--bg-3` | rayas `#d8fbff` tenues, tubo `#d8fbff` y destellos blancos que bajan | F3 con escalera diagonal F1 |
| Pared `void` | negro con borde discontinuo `--ink-dim`, sin cara cian | borde discontinuo magenta que pulsa | F0 con contorno de puntos F2 |
| Pared `shock` | apagada: zigzag `--ink-dim`; aviso: zigzag y cara `--yellow` discontinuos; encendida: relleno `#2a0016`, zigzag `--yellow` de 4 px, cara `--magenta` y chispas | apagada: zigzag violeta `#9d6bff`; aviso: amarillo discontinuo; encendida: amarillo con núcleo blanco, `glow` 20 y chispas | F0 sin ladrillos; zigzag F2 → F3 (aviso, cara de puntos) → F3 de 8 px con chispas |
| Repisa | barra `--cyan` con escuadra | contorno cian con `glow` 10 | barra F2 con mitad superior F3 |
| Figura | rombo `--green`, núcleo `--ink`, contorno `--bg` de 2 px | rombo blanco, núcleo y brillo verdes, estela verde de 8 posiciones (`trail`) | sprite de 4×6 bloques F3, núcleo F2, contorno F0 (`pixel` 4) |
| Marea | `--magenta` al 55 % con franjas, borde ondulado `--magenta` y cresta `--ink` | degradado magenta→`#3c001e`, borde con `glow` 24 | tablero F2/F0 (50 % y 75 %) con cresta escalonada F3 |
| Orbe | círculo `--yellow` con brillo `--ink` | amarillo con halo que late | cruz de 3×3 bloques F3/F2 a 2 Hz |
| Dron | círculo `--magenta` con aspas en X `--ink` | igual con `glow` y 3 fantasmas | aro de 5×5 bloques F3 con puntas |
| HUD y carteles | `--ink-dim` / `--ink` / `--yellow` / `--cyan` en `--pixel`; GAME OVER `--magenta` | igual con `glow` 8 (cacheado); etiquetas `#b9a8ff` | etiquetas F2, valores F3, sombra dura F1 en carteles, scanlines propias cada 4 px |

- `retro` dibuja con `imageSmoothingEnabled = false` y redondea a múltiplos de `pixel` las posiciones de dibujo y el desplazamiento de cámara, nunca el motor (el sprite mide 16×24; la hitbox sigue siendo 16×22). No usa `shadowBlur` ni degradados.
- **Rendimiento `neon`:**
  - las paredes de cada tipo, estado y lado se pintan una vez en sprites auxiliares y la rejilla en un canvas fijo;
  - `shadowBlur` en vivo solo en figura, orbes, drones y cresta de la marea, multiplicado por `glowMobile` (0,5) en táctil;
  - la estela es un búfer del canvas, fuera de `AscentState`.
- **Seguridad:** el aviso eléctrico no parpadea (en 0,4 s superaría 3 destellos/s): es un zigzag discontinuo fijo. Con `prefers-reduced-motion` no hay destellos, pulsos ni giro de aspas, y la estela se acorta a 3 posiciones.
- Contraste ≥ 3:1 en los elementos y ≥ 4.5:1 en el HUD en las tres skins. Ninguna skin cambia la física, las hitboxes ni la puntuación, ni la portada `.cover-ascent`.

### Leaderboard

Migración `supabase/migrations/<timestamp>_add_platform_category_and_neon_ascent_game.sql`:

```sql
-- SPEC 10: new PLATFORM category and the neon-ascent row.
alter table public.games drop constraint games_category_check;
alter table public.games add constraint games_category_check
  check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'PLATFORM', 'VERSUS'));

insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'neon-ascent',
  'NEON ASCENT',
  'Salta de pared en pared antes de que suba el láser.',
  'Una chispa de luz trepa por un pozo sin fondo saltando de una pared de neón a la otra. Bajo sus pies sube una marea láser cada vez más rápida, y arriba esperan paredes heladas, tramos electrificados y drones. Un salto a destiempo y la luz te alcanza.',
  'PLATFORM', 'cover-ascent', 'magenta', 1000000, 5
);
```

Antes de aplicar, confirmar el nombre real de la restricción con `select conname from pg_constraint where conrelid = 'public.games'::regclass and contype = 'c';` (Postgres la llama `games_category_check` por defecto). `category` es `text`, así que `database.types.ts` no cambia de forma, pero se regenera igualmente.

**`max_score` 1000000:** el juego no tiene final. Por cada 1000 px (100 m) se ganan 100 puntos de altura, unos 4 orbes (≈ 200, con 0,35 orbes por tramo de 80 px y sin contar los tramos con dron) y, con cadena perfecta, unos 8 saltos × 20 = 160: como mucho unos 460 puntos cada 100 m. Llegar a 1 000 000 exige unos 2 200 000 px de subida; a 210 px/s (el máximo físico, saltando siempre al instante) son casi 3 horas sin fallar a velocidad máxima de marea y densidad máxima de peligros. Es un techo generoso que ninguna partida real alcanza y que rechaza valores absurdos, igual que METEOR STORM y NEON SNAKE.

Las tablas `scores`, los permisos y `submit_score` ya existen (SPEC 06) y no se tocan.

### Catálogo y categoría

- `features/games/model/game.ts`: `GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "PLATFORM" | "VERSUS"`.
- `features/games/data/catalog.ts`: `CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "PLATFORM", "VERSUS"]` y la entrada:

```ts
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
```

- `visibleCategories` muestra el chip PLATFORM sin cambios de código, porque ya filtra `CATS` por los juegos que existen.
- `app/globals.css`: nueva regla `.cover-ascent` (y su `::after`) junto a las demás portadas: degradado vertical de `#1a0030` a `#0a0a18`, dos bandas laterales cian como paredes, una chispa verde a media altura y una franja magenta abajo como la marea. Es un añadido documentado al CSS portado, igual que la corrección de `.cover-snake`.

### Pantalla de juego: mando virtual, HUD y barra de navegación

Decidido el 2026-12-21. Este juego estrena una pantalla de juego "inmersiva" que funciona igual en PC y en móvil. Todo es opcional en `ArcadePlayer`: los otros 4 juegos no pasan las props nuevas y se ven y juegan igual que antes.

**1. Sin barra de navegación.** En `/juegos/neon-ascent/jugar` no se renderiza el `Nav` (ni su `MobileMenu`): no se oculta con CSS ni deja hueco, simplemente no está. `shared/components/Nav.tsx` devuelve `null` cuando `usePathname()` está en una lista nueva `IMMERSIVE_PATHS` (`shared/lib/immersive-paths.ts`, hoy solo con esta ruta). El fondo de la app (capas de `layout.tsx`) y el pie se mantienen. Para salir hay dos botones en el HUD (punto 2).

**2. HUD del reproductor.** Los botones de `hud-actions` quedan, en este orden:

| Botón | Clase | Acción |
| --- | --- | --- |
| PAUSA / REANUDAR | `btn yellow` | igual que hoy (también P y Escape) |
| COLORES: CLASSIC / NEON / RETRO | `btn cyan` | pasa a la skin siguiente (`classic` → `neon` → `retro` → `classic`) sin pausar ni reiniciar la partida |
| ◀ REGRESAR AL ARCADE VAULT (flecha SVG) | `btn ghost` | vuelve al menú principal (`/`, la Home) con `leaveTo("/")`, que reinicia el estado del reproductor antes de navegar; la partida en curso se pierde sin pedir confirmación |
| FIN | `btn magenta` | igual que hoy |
| SALIR | `btn ghost` | igual que hoy (detalle del juego) |

- `Hud` acepta props opcionales `skinLabel` + `onCycleSkin` y `onHome`; cada botón nuevo solo aparece si recibe su prop. En pantallas ≤ 620 px los botones van en una fila que puede pasar a dos, y el de regresar se acorta a "ARCADE VAULT" (con la misma flecha).
- **Colores (skin):** el valor inicial sale de `?skin=` (ver Convenciones → Skin). Al cambiarla, `NeonAscentPlayer` actualiza la URL con `history.replaceState` (sin navegar ni volver a renderizar la ruta), así que recargar conserva la skin; no se guarda en `localStorage`. La preferencia global llega con el spec del sistema de skins.

**3. Mando virtual (bloque GAMEPAD del prototipo).** Debajo del CRT se dibuja el mando con las clases que ya están portadas en `globals.css` (`.gp`, `.gp-body`, `.gp-dpad` con `.dp-up/down/left/right` y `.dp-hub`, `.gp-pill` START/SELECT, `.gp-actions` con `.ab.a` y `.ab.b`), en un componente compartido nuevo `features/player/components/Gamepad.tsx` que solo pinta y avisa de pulsaciones; cada juego decide qué hace cada botón.

- **Separación:** 16 px entre el borde inferior del CRT y el mando (dentro del margen pedido de 10–20 px), con `margin-top: 16px` en el contenedor del mando; en móvil, la misma distancia hasta la fila de la cruceta.
- **Asignación en NEON ASCENT** (una sola acción, saltar):

| Botón | Acción |
| --- | --- |
| ↑ de la cruceta, A y B | saltar a la pared contraria (igual que tocar el canvas o Espacio) |
| ← y → de la cruceta | saltar solo si la flecha apunta a la pared contraria (agarrada a la izquierda, → salta y ← no hace nada); en el aire, el toque se guarda en el búfer igual que un toque normal |
| ↓ de la cruceta | sin función: se dibuja atenuado y con `aria-disabled` |
| START | pausa / reanuda (igual que PAUSA) |
| SELECT | colores: pasa a la skin siguiente (igual que COLORES) |

  El teclado gana la misma regla de ←/→ (y A/D), además de Espacio, ↑ y W.
- **Entrada:** cada botón usa `pointerdown` (con `preventDefault` y `touch-action: none` en todo el mando, para que no haya zoom ni desplazamiento ni retraso de clic), marca su estado `.on` mientras se pulsa (lo quita en `pointerup`, `pointercancel` y `lostpointercapture`, para que ningún botón se quede marcado) y llama a `onPad(button)`. El mando lleva además `user-select: none`, `-webkit-touch-callout: none` y `-webkit-tap-highlight-color: transparent`, y el estilo `:hover` solo se aplica con `@media (hover: hover)`, para que no quede pegado tras tocar. `ArcadePlayer` reenvía las pulsaciones al canvas por una prop opcional nueva del contrato, `padPresses` (contador por botón que el canvas consume en el siguiente fotograma, igual que los toques), así que el motor no cambia: un botón de salto suma un toque en `AscentInput.taps` y ←/→ envían `taps` solo si apuntan a la pared contraria. En pausa los botones de juego no hacen nada; START y SELECT sí funcionan.
- **Aspecto:** el mando sigue a la skin: `classic` usa `.gp` tal cual (cian), `neon` usa `.gp-vapor` (magenta) y `retro` usa `.gp-phosphor` (verde, con la paleta «Fósforo de pozo»; añadido documentado en `globals.css` el 2026-12-21, porque el ámbar de `.gp-cabinet` chocaba con el canvas verde). En `.gp-brand` dice "ARCADE VAULT ◆ NEON ASCENT".
- **PC:** el mando se ve y funciona con el ratón (útil en portátiles táctiles), pero el ajuste del canvas a la ventana no lo tiene en cuenta: en 1280×720 puede quedar por debajo del borde y hay que desplazar para verlo, porque en PC el control principal es el teclado. Debajo del mando, una leyenda (`.gp-legend`) recuerda las teclas: "ESPACIO / ↑ / W SALTAR · ← → HACIA LA OTRA PARED · P PAUSA".
- **Móvil (≤ 620 px, vertical):** se usa el diseño compacto del prototipo (`@media (max-width: 620px)`: cruceta de 144 px y botones A/B de 64 px) y, para ganar altura, se ocultan las tiras `.gp-top` y `.gp-bottom`, las etiquetas `.gp-col-label`, la fila START/SELECT (ya están en el HUD como PAUSA y COLORES; decidido el 2026-12-21, aunque la pausa quede arriba y no bajo el pulgar) y la leyenda. Los botones `.dp` de la cruceta miden 46 px con 3 px de separación: se acepta por ser una cruceta. El mando ocupa así unos 190 px de alto, y el ajuste del canvas sí lo descuenta (ver Convenciones → Ajuste en móvil), de modo que HUD, pantalla y mando caben sin desplazar la página.
- **Estructura del componente** (el prototipo solo trae el CSS, así que se fija aquí): `div.gp[.gp-vapor|.gp-phosphor][role=group]` > `div.gp-top` (`.gp-leds` + `.gp-brand`) + `div.gp-body` > (`div.gp-col.gp-col-left` > `.gp-col-label` + `div.gp-dpad` > `button.dp.dp-up|dp-down|dp-left|dp-right` con `svg.dp-arrow` + `div.dp-hub` > `.dp-hub-gem`) + (`div.gp-col.gp-col-mid` > `div.gp-mid-frame` > `button.gp-pill` SELECT + `button.gp-pill.primary` START con `.pill-dot.start`) + (`div.gp-col.gp-col-right` > `.gp-col-label` + `div.gp-actions` > `button.ab.b` + `button.ab.a`, cada uno con `.ab-ring` y `.ab-letter`) + `div.gp-bottom`; debajo, `div.gp-legend`.
- **Accesibilidad:** cada botón es un `<button>` con `aria-label` ("Saltar", "Saltar a la izquierda", "Saltar a la derecha", "Pausa", "Cambiar colores"); el mando entero tiene `role="group"` y `aria-label="Mando"`. Con `prefers-reduced-motion` no hay animaciones en los LED ni en los anillos de A/B.

### Convenciones

- `dt` en segundos, limitado a 0,05 por `use-game-loop`. Como un paso de 0,05 s mueve como mucho 27 px en horizontal y 35 px en vertical, el choque con paredes, repisas y drones se resuelve con subpasos de 1/120 s dentro de `stepAscent` para que nada se atraviese.
- Sin DOM, reloj ni `Math.random` en `engine/`; `skins.ts` solo tiene datos.
- **Táctil y ratón:** `pointerdown` en el `<canvas>` suma un toque (multitáctil: cada dedo cuenta) y llama a `preventDefault`; el canvas lleva `touch-action: none` y `user-select: none` para que no haya zoom por doble toque, desplazamiento ni selección. En pausa los toques se ignoran. El botón PAUSA del HUD del contenedor está fuera del canvas.
- **Ajuste en móvil (vertical):** con el ajuste actual de `arena-fit` (300 px reservados para la interfaz de escritorio y 24 px de marco del CRT por lado), a 390×844 el canvas se queda en unos 320×490 px, y en un iPhone con la barra de Safari visible (unos 660 px de alto útil) baja a unos 235×360. Por eso este juego activa un **modo compacto** solo suyo:
  - `ArcadePlayer` acepta `compact?: boolean` (por defecto `false`, así que los otros 4 juegos no cambian) y `NeonAscentPlayer` lo pasa a `true`.
  - Con `compact`, en pantallas estrechas en vertical (`@media (max-width: 620px) and (orientation: portrait)`, el mismo corte que el mando compacto), esta pantalla sin barra de navegación se recorta así (revisión de `mobile-porter`, 2026-12-21): `.av-player` con márgenes de 8 px; el HUD **oculta la fila de datos** (`.hud-stat`: el HUD del canvas ya muestra PUNTOS, m y NV) y deja solo los botones, con `flex-wrap` en dos filas como mucho; el marco del CRT pasa de 24 a 6 px por lado y se oculta su pie `.crt-bottom`. Presupuesto reservado: 8 (margen) + ≈112 (botones en dos filas) + 8 + 12 (marco) + 16 (separación) + ≈190 (mando) + 8 ≈ **354 px**, en una constante `COMPACT_CHROME_HEIGHT_PX`. La pantalla ocupa todo el ancho disponible y el alto que quede, sin pasar nunca de 420×640. Como `arcadeArenaFit` devuelve estilos en línea, la media query va en una clase nueva de `globals.css` (`.av-arena-compact`) que lee el tamaño del juego desde variables CSS (`--arena-w`, `--arena-h`); `fitArenaScreen` recibe la misma opción para que su test cubra las dos fórmulas.
  - Objetivo a 390×844 (decidido el 2026-12-21): HUD, pantalla y mando visibles a la vez sin desplazar, con la pantalla de **al menos 310 px de ancho** (≈ 320×490 previsto) y `document.documentElement.scrollWidth ≤ 390`. Con 660 px de alto útil (Safari con barra), la pantalla baja a unos 200×306: se acepta, porque tocar el canvas sigue funcionando; se decidió mantener el mando siempre visible (pregunta 7).
  - El texto del HUD del canvas sigue escalado con `hud-scale`, y la banda superior del canvas crece con la misma escala (`HUD_H × escala`) para que "PUNTOS", "m" y "NV" no se solapen; la disposición se prueba con la escala máxima. Si "TOCA O ESPACIO PARA SALTAR" no cabe, se parte en dos líneas.
  - Botones del HUD en compacto: `min-height: 44px`; las etiquetas cortas son "PAUSA", "COLORES" (sin el nombre de la skin, que sí se muestra en escritorio) y "ARCADE VAULT" precedido de una flecha triangular en `<svg>` (`aria-hidden`, `fill: currentColor`), igual que las flechas del mando: Press Start 2P no tiene el glifo ◂ y la fuente de respaldo lo dibujaba como un punto (auditoría móvil, H-3). Los botones del HUD compacto van en una rejilla fija de 6 columnas (PAUSA, COLORES y ARCADE VAULT ocupan 2; FIN y SALIR, 3), con letra de 10 px, para que PAUSA ↔ REANUDAR no mueva ningún botón (H-4, H-5).
  - **Móvil en horizontal:** en un pozo vertical el canvas quedaría diminuto, así que, con `pointer: coarse`, `screen.orientation.type` horizontal y un lado corto de pantalla ≤ 620 px (solo teléfonos: una tablet en horizontal tiene sitio y juega sin aviso; auditoría móvil, H-2) (no la media query `orientation`, que también salta al abrir el teclado en Android), se muestra el aviso "GIRA EL MÓVIL" en una capa `position: fixed` (texto `--pixel`) y el juego se pausa con una acción nueva `pause` de `play-state` (no `togglePause`, para no reanudar una partida que ya estaba en pausa), con su test. El aviso no aparece mientras el juego está parado o el modal de GAME OVER está abierto. Al volver a vertical, el jugador reanuda con el botón de pausa. En escritorio no hay aviso.
  - La página no se desplaza ni hace zoom al tocar el canvas (`touch-action: none` en el canvas); en modo inmersivo, `.av-player` lleva `touch-action: manipulation` (sin zoom por doble toque en los huecos) y la página `overscroll-behavior-y: contain` (tirar hacia abajo no recarga en Android). El canvas ignora el botón derecho del ratón (`e.button !== 0`). `app/layout.tsx` no bloquea el zoom (no se usa `userScalable: false` ni `maximumScale`).
- **Teclado:** `useKeyDown` (pulsaciones sueltas, sin autorrepetición: se ignora `event.repeat`). Espacio, ↑ y W suman un toque; ←/A y →/D suman un toque solo si apuntan a la pared contraria (ver Mando virtual). P y Escape son del contenedor; las flechas y Espacio no desplazan la página.
- **Sonido:** el `AudioContext` se crea (o se reanuda) dentro del gesto del usuario: el primer toque en el canvas (`pointerdown` y `pointerup`), tecla o pulsación del mando (prop opcional `onGesture` de `Gamepad` / `pad.onGesture`, para que iOS Safari no lo deje suspendido; auditoría móvil, H-10); se cierra al desmontar y no suena nada en pausa.
- **Textos del canvas:** "PUNTOS", "m", "NV", "×N", "¡SUBE!", "TOCA O ESPACIO PARA SALTAR", "NIVEL N", "GAME OVER" y la causa ("TE ALCANZÓ EL LÁSER", "ELECTROCUTADO", "DERRIBADO POR UN DRON", "CAÍSTE AL VACÍO"), escalados con `hud-scale`. No hay pantalla de título, pausa propia ni reintento.
- **Skin:** `NeonAscentCanvas` acepta `skin?: AscentSkinId` (por defecto `"classic"`). `NeonAscentPlayer` lee `?skin=` de `window.location.search` en un efecto tras montar (sin `useSearchParams`, para no sacar la ruta del prerenderizado ni necesitar `<Suspense>`), lo valida con `isAscentSkinId` y lo pasa al canvas; un valor ausente o desconocido cae a `classic` (también al volver a la ruta, porque Cache Components conserva el estado: el efecto vuelve a leer la URL en cada montaje). Después se cambia con el botón COLORES del HUD o con SELECT del mando (ver Pantalla de juego), que actualizan `?skin=` con `history.replaceState`. No se guarda en `localStorage`: la preferencia global llega con el spec del sistema de skins. Ejemplos: `/juegos/neon-ascent/jugar?skin=neon`, `/juegos/neon-ascent/jugar?skin=retro`.

---

## Estructura de archivos

```
features/games/model/game.ts                   # + "PLATFORM" en GameCategory
features/games/data/catalog.ts                 # + neon-ascent y "PLATFORM" en CATS
features/games/lib/*.test.ts                   # catálogo con 5 juegos; chips TODOS, ARCADE, PUZZLE, SHOOTER, PLATFORM
app/globals.css                                # + .cover-ascent y .av-arena-compact (modo compacto en móvil vertical)
features/arcade/playable.ts                    # + "neon-ascent"
features/arcade/lib/arena-fit.ts (+ test)         # opción compact en fitArenaScreen
features/arcade/components/ArcadePlayer.tsx    # props opcionales compact, pad, skin y home; aviso "GIRA EL MÓVIL"
features/arcade/model/arcade-game.ts           # prop opcional padPresses en el contrato del canvas
features/player/components/Hud.tsx             # botones opcionales COLORES y REGRESAR AL ARCADE VAULT
features/player/components/Gamepad.tsx         # mando virtual con las clases .gp del prototipo (solo UI)
shared/lib/immersive-paths.ts (+ test)         # rutas sin barra de navegación (hoy solo /juegos/neon-ascent/jugar)
shared/components/Nav.tsx                      # no se renderiza en IMMERSIVE_PATHS
app/juegos/neon-ascent/jugar/page.tsx          # <NeonAscentPlayer game={getGameById("neon-ascent")} />
features/arcade/neon-ascent/
  engine/constants.ts
  engine/generator.ts (+ generator.test.ts)    # tramos, repisas, drones, orbes, reglas de alcanzabilidad
  engine/state.ts (+ state.test.ts)            # física, toques, marea, cámara, puntuación, fases
  engine/skins.ts (+ skins.test.ts)            # classic / neon / retro como datos
  engine/render.ts                             # pozo, paredes, repisas, orbes, drones, figura, marea, HUD, carteles
  components/NeonAscentCanvas.tsx              # bucle, pointerdown, teclado, WebAudio, onStats/onGameOver
  components/NeonAscentPlayer.tsx              # ArcadePlayer arena 420×640 + NeonAscentCanvas
supabase/migrations/<ts>_add_platform_category_and_neon_ascent_game.sql
docs/evidence/spec-10/                         # capturas revisadas + README
```

- `features/arcade/neon-ascent/` no importa nada de otro juego. No necesita archivos en `public/games/neon-ascent/`.

---

## Plan de implementación

1. **Categoría, catálogo y ruta (test primero).** Añadir `PLATFORM` a `GameCategory` y `CATS`, la entrada `neon-ascent` y `.cover-ascent`; actualizar `visible-categories.test.ts` (chips `TODOS, ARCADE, PUZZLE, SHOOTER, PLATFORM`) y `filter-games.test.ts` (filtrar `PLATFORM` → `["neon-ascent"]`). Añadir el id a `PLAYABLE_GAME_IDS` y crear la ruta con un canvas vacío. Prueba manual: el build lista `/juegos/neon-ascent/jugar` y la Biblioteca muestra 5 juegos y el chip PLATFORM.
2. **Motor con test primero (`rng` con semilla, `dt` de 1/60).**
   - **Arco:** agarrada a la izquierda en `y = 0`, un toque; a los 0,6 s ± 1/60 está agarrada a la derecha (`x = RIGHT_X − 16`) con `y` entre 124 y 128, y hay eventos `"jump"` y `"grab"`.
   - **Deslizamiento:** 1 s agarrada a `normal` baja 60 px; a `slick`, 300 px; sobre una repisa, 0 px.
   - **Sin rebote:** un toque en cualquier momento del vuelo no cambia `vx` ni `vy`; solo llena el búfer, y si la figura se agarra antes de 0,12 s salta en ese mismo paso. Pasados 0,12 s sin agarre, el toque se pierde.
   - **Búfer:** un toque guardado 0,1 s antes de agarrarse salta en el mismo paso del agarre; uno guardado 0,2 s antes se pierde.
   - **Hueco:** al tocar un `void` con `vx = 540`, queda `vx = −270` y sigue en el aire.
   - **Electricidad:** con `isShockOn` falso se agarra; con `isShockOn` verdadero muere con `cause = "shock"`; agarrada a un tramo que se enciende, muere en ese paso. El ciclo: encendido en `[1,2, 1,8)`.
   - **Repisa:** cayendo sobre ella se queda de pie; subiendo la atraviesa.
   - **Cadena:** tres saltos a los 0,1 s de agarrarse dan `chain = 3` y `chainBonus = 2 + 4 + 6 = 12`; un salto a los 0,5 s pone `chain = 0` sin sumar; la cadena no pasa de 10.
   - **Orbe:** suma 50 una sola vez y emite `"orb"`.
   - **Puntuación:** subir a `y = 1234` y deslizarse a `y = 1000` deja `score = 123 + bonus`; `ascentStats` devuelve `{ score, lives: null, level }`.
   - **Nivel:** `levelFor(999) = 1`, `levelFor(1000) = 2`; al cruzar emite `"level"` y `levelBanner = 1`.
   - **Marea:** `tideSpeedFor(1) = 40`, `tideSpeedFor(2) = 47`, `tideSpeedFor(15) = 138`, `tideSpeedFor(16) = 140`, `tideSpeedFor(50) = 140`; no se mueve durante la intro ni el primer segundo de juego; nunca queda más de 80 px bajo `cameraY`.
   - **Cámara:** solo sube; con la figura en `y = 1000`, `cameraY ≥ 740`.
   - **Muertes:** marea (`"tide"`), dron (`"drone"`), caída bajo la pantalla (`"fall"`); `dying` dura 1 s y pasa a `gameover`; después el estado no cambia salvo `clock`.
   - **Subpasos:** con `dt = 0,05` la figura nunca atraviesa una pared ni un dron (test con un dron en la trayectoria).
   - **Intro:** dura 1,5 s y los toques durante ella se ignoran.
   - **Determinismo:** misma semilla y mismos toques → mismo estado tras 600 pasos.
   - **Generador** (50 semillas × 3 000 tramos, con el nivel que corresponde a cada altura):
     - los tramos 0–2 son normales y sin drones
     - nunca dos tramos no agarrables seguidos en el mismo lado ni los dos lados no agarrables en el mismo tramo
     - ningún tipo aparece antes de su nivel (`slick` < 2, `void` < 3, `shock` < 4, drones < 5)
     - repisas: nunca más de 4 tramos seguidos sin repisa, y cada `shock` tiene una repisa en el tramo k − 1 o k − 2 del lado contrario
     - drones separados al menos 4 tramos y con velocidad ≤ 150; orbes dentro de la franja central y nunca en un tramo con dron
     - repisas solo en lados `normal` y nunca encima de un `void` del mismo lado
     - **alcanzabilidad:** un BFS sobre nodos `(lado, tramo)` agarrables (sin contar `shock`), con aristas `(s, k) → (otro, k + 1)` y `(s, k) → (otro, k + 2)`, llega desde `(left, 0)` hasta el tramo 3 000
     - **bot de humo:** un piloto que salta en cuanto se agarra si el tramo de llegada previsto es agarrable (y si no, espera deslizándose o de pie en una repisa) llega a 300 m con las semillas 1 a 10 sin morir por la marea.
   - **Skins:** las tres definen todas las claves de color con valores CSS válidos; `classic` sale de `DEFAULT_ARCADE_PALETTE`; `retro` tiene `pixel > 0` y `glow = 0`; `retro` usa como mucho 4 colores opacos; el color de la figura no coincide con el de ningún peligro en `classic` ni en `neon`.
3. **Render y componentes.**
   - Crear `render.ts` (recibe estado, skin y paleta), `NeonAscentCanvas.tsx` y `NeonAscentPlayer.tsx` (`arena` 420×640).
   - El canvas acumula toques (`pointerdown` y teclado) hasta el siguiente fotograma, reproduce `events` con WebAudio y notifica `onStats` solo cuando cambian puntuación o nivel, y `onGameOver` una vez.
   - Prueba manual: se juega tocando en un móvil real (o emulación táctil) y con Espacio/↑/W; los dos HUD coinciden; con `?skin=neon` y `?skin=retro`, las tres skins se ven bien. Desde un móvil real en la misma Wi-Fi: `npm run dev -- -H 0.0.0.0` y abrir `http://<IP del PC>:3000/juegos/neon-ascent/jugar`, con esa IP en `DEV_ALLOWED_ORIGINS` de `.env.local` (ver `.env.example`).
3b. **Pantalla de juego: barra de navegación, HUD y mando (test primero donde hay lógica).**
   - `immersive-paths.ts` con su test (`isImmersivePath("/juegos/neon-ascent/jugar") === true`; `"/"`, `"/biblioteca"` y las rutas de los otros juegos, `false`) y `Nav` que devuelve `null` en esas rutas.
   - `Hud` con los botones opcionales COLORES y REGRESAR AL ARCADE VAULT (con flecha SVG) y la prop opcional `hideLives`; `ArcadePlayer` con las props opcionales `compact`, `pad`, `skin` y `home`, y `padPresses` en el contrato del canvas. Los tests existentes de `play-state` y de los otros juegos siguen pasando sin cambios.
   - `Gamepad.tsx` con las clases `.gp` ya portadas, 16 px bajo el CRT, tema según la skin y diseño compacto en ≤ 620 px.
   - En `NeonAscentCanvas`, la regla de ←/→ hacia la pared contraria, probada en el motor como función pura (`padToTaps(button, player)`).
   - Prueba manual: en PC con ratón y teclado; en un móvil real por la Wi-Fi (`DEV_ALLOWED_ORIGINS`) que el mando no hace zoom ni desplaza y que HUD, pantalla y mando caben a la vez.
4. **Leaderboard.** Comprobar el nombre de la restricción, crear la migración `add_platform_category_and_neon_ascent_game` con los textos copiados de `catalog.ts`, aplicarla con `npx supabase db push --linked --yes`, ejecutar `npm run db:types` y revisar los asesores.
5. **Verificación con Playwright** a 1440×900, 1280×720 y 390×844 (con `hasTouch`), del juego y del leaderboard, con cada captura revisada y versionada en `docs/evidence/spec-10/` (incluidas las tres skins). Borrar las filas de prueba de `scores` al terminar.
6. **Documentación.** Actualizar `CLAUDE.md` (Project state, rutas, tabla **Implemented games** con `neon-ascent`, PLATFORM, 1000000, 420×640) y `references/implemented-games/Implement Games.md`; marcar NEON ASCENT en `references/to-do/TODO.md`.

---

## Criterios de aceptación

**Juego:**

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores, y el build lista `/juegos/neon-ascent/jugar`.
- [ ] `features/arcade/neon-ascent/` no importa nada de otro juego.
- [ ] La Biblioteca muestra 5 juegos y el chip PLATFORM, que filtra solo NEON ASCENT; la tarjeta usa la portada `cover-ascent`.
- [ ] Al entrar se ve "¡SUBE!" y "TOCA O ESPACIO PARA SALTAR" durante 1,5 s con la figura agarrada a la izquierda; después la marea empieza a subir.
- [ ] Un toque en cualquier parte del canvas (y Espacio, ↑ o W) lanza la figura a la pared contraria; un toque en el aire no cambia el vuelo (si llega justo antes del agarre, salta al agarrarse). Tocar no hace zoom, no desplaza ni selecciona texto a 390 px.
- [ ] Agarrada se desliza despacio en la pared normal y rápido en la helada; sobre una repisa no se mueve; en un hueco rebota.
- [ ] `/juegos/neon-ascent/jugar` se ve con `classic`; con `?skin=neon` y `?skin=retro` se ve con esas skins, y con `?skin=otra` vuelve a `classic`. Cambiar de skin no cambia la física ni la puntuación.
- [ ] Un tramo electrificado avisa (zigzag discontinuo, sin parpadeo) antes de encenderse y mata solo encendido.
- [ ] Coger un orbe suma 50; saltar rápido muestra "×N" y suma la cadena; la altura en metros y la puntuación suben y nunca bajan al deslizarse. El HUD del canvas coincide con el del Reproductor (puntuación y nivel; sin vidas).
- [ ] A los 100 m aparece "NIVEL 2" y las paredes heladas; a los 400 m ya hay drones; la marea sube más rápido con cada nivel.
- [ ] Tocar la marea, un dron o un tramo encendido, o caer por debajo de la pantalla, muestra la figura deshaciéndose, "GAME OVER" con la causa y, 1,5 s después, el modal. FIN lo abre al instante.
- [ ] PAUSA, P y Escape congelan el juego, la marea, los ciclos eléctricos y el sonido; los toques en pausa no hacen nada; al reanudar nada salta.
- [ ] JUGAR DE NUEVO empieza en la base con puntuación 0 y nivel 1.
- [ ] Las skins `classic`, `neon` y `retro` se dibujan sin errores y con las mismas hitboxes (capturas de las tres).
- [ ] Hay un solo bucle de animación, también al salir y volver; el canvas cabe a 1440×900 y 1280×720 y se ve entero y legible a 390×844 en vertical.
- [ ] En `/juegos/neon-ascent/jugar` no hay barra de navegación (ni en escritorio ni en móvil, y sin hueco donde estaba); en el resto de páginas sigue igual.
- [ ] El HUD muestra PAUSA, COLORES, REGRESAR AL ARCADE VAULT (con flecha), FIN y SALIR. COLORES cambia la skin al momento sin pausar ni reiniciar y la deja en `?skin=`; REGRESAR AL ARCADE VAULT lleva a la Home y, al volver al juego, empieza una partida nueva.
- [ ] Debajo del CRT, separado 16 px, está el mando: ↑, A y B saltan; ← y → saltan solo hacia la pared contraria; ↓ está atenuado; START pausa y SELECT cambia los colores. Funciona con el ratón en PC y con el dedo en móvil (sin zoom ni desplazamiento al pulsar), y su color sigue a la skin.
- [ ] A 390×844 en vertical, con el modo compacto, HUD, pantalla (al menos 310 px de ancho) y mando se ven a la vez sin desplazar la página; los otros 4 juegos se ven igual que antes. Con el móvil en horizontal aparece "GIRA EL MÓVIL" y el juego queda en pausa; una tablet en horizontal juega sin aviso.
- [ ] La consola no muestra errores y ningún recurso, nombre ni texto viene de un juego o marca existente.

**Leaderboard:**

- [ ] `games` acepta la categoría `PLATFORM` y tiene la fila `neon-ascent` con los textos de `catalog.ts`, `max_score` 1000000 y `sort_order` 5.
- [ ] GUARDAR crea en `scores` una fila con `game_id` `neon-ascent`, el nombre y la puntuación exactos y `user_id` `null`. `submit_score` rechaza 1000001 y un segundo envío antes de 10 s.
- [ ] El Salón muestra las pestañas METEOR STORM, FALLING BLOCKS, BRICK BREAKER, NEON SNAKE y NEON ASCENT, en ese orden, con su top 12. El Detalle muestra el top 10 y MEJOR GLOBAL igual al #01, y la tarjeta de la Biblioteca muestra el mismo valor.
- [ ] Sin puntuaciones, el Salón y el Detalle muestran "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA"; sin Supabase, filas simuladas y guardado solo local.
- [ ] Los asesores de Supabase no muestran avisos nuevos, aparte del de `submit_score`, que es intencionado.

---

## Decisiones

- **Sí:** id `neon-ascent` y título "NEON ASCENT", los del TODO; son originales y sin marcas.
- **Sí:** categoría nueva `PLATFORM`, en `CATS` entre SHOOTER y VERSUS. Abre una categoría (prioridad 1 de la plataforma) y la migración amplía el `check` en vez de quitarlo, para seguir validando los valores.
- **Sí:** categoría y fila del juego en **una sola migración**: la categoría solo existe para este juego y así se aplica o falla junta.
- **Sí:** una sola acción pura (tocar = saltar a la otra pared), **sin rebote en el aire** (decidido el 2026-12-21); a cambio hay más repisas (30 % de los tramos normales, nunca más de 4 tramos sin una y una garantizada frente a cada tramo eléctrico). Es la variante C: se entiende en 10 s, se juega con un pulgar en vertical y no hay botones encima del juego. La profundidad viene del **momento** del salto (deslizarse para elegir dónde aterrizar, esperar en una repisa a que se apague la electricidad, encadenar saltos rápidos).
- **No:** salto corto/largo por duración del toque ni gestos de deslizar. Añaden ambigüedad en táctil (un toque largo se confunde con uno lento) y solapan con la variante B (salto cargado).
- **No:** control horizontal ni arrastre del pulgar. Es la variante A. Las flechas ← y → del mando y del teclado no mueven en horizontal: solo son otra forma de pedir el mismo salto.
- **Sí:** mando virtual debajo de la pantalla y no encima (decidido el 2026-12-21): no tapa el juego, reutiliza el bloque GAMEPAD que ya está portado y da el mismo control en PC y en móvil. Tocar el canvas sigue funcionando, así que el mando es una ayuda, no una obligación.
- **Sí:** pantalla de juego sin barra de navegación y con botón REGRESAR AL ARCADE VAULT (a la Home) en el HUD (decidido el 2026-12-21), solo en este juego por ahora.
- **Sí:** una vida y `lives: null` en `GameStats` (el HUD del Reproductor no muestra vidas: `ArcadePlayer` recibe `hideLives`, que oculta el dato "Vidas"; Falling Blocks, que también pasa `lives: null`, sigue mostrando "—"), como pide el TODO.
- **Sí:** puntuación = metros de altura máxima + orbes + cadena. La cadena premia la habilidad (saltar rápido sube más deprisa que la marea) sin dominar sobre la altura.
- **Sí:** `max_score` 1000000: techo generoso (≈ 3 h de juego perfecto) que rechaza valores absurdos, como en METEOR STORM y NEON SNAKE.
- **Sí:** generador con reglas que no dependen del tiempo (la electricidad no cuenta como agarre) y un BFS en los tests: es el riesgo clave del TODO.
- **Sí:** la marea arrastrada por la cámara (`TIDE_LAG`). Evita partidas en las que la marea queda tan lejos que deja de presionar.
- **Sí:** subpasos de 1/120 s en el motor para que `dt = 0,05` no atraviese paredes ni drones.
- **Sí:** tres skins como datos del juego y `classic` por defecto, elegibles con `?skin=classic|neon|retro` en la ruta del juego y con el botón COLORES del HUD o SELECT del mando (decidido el 2026-12-21); sin preferencia guardada hasta que exista el sistema de skins de la plataforma.
- **Sí:** color `magenta` y valores de relleno del catálogo (`best` 3600, `plays` "1.2K") como los demás juegos (decidido el 2026-12-21).
- **Sí:** portada nueva `.cover-ascent` en `globals.css`, añadido documentado al CSS portado (ninguna portada existente representa un pozo).
- **Sí:** sonidos con WebAudio y `events` del motor, como NEON SNAKE.
- **Sí:** juego, categoría y leaderboard en un solo spec, como exige la skill `arcade-game-spec`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El generador deja un tramo sin agarre alcanzable y la partida se vuelve imposible. | Reglas 2 y 3 del generador (nunca dos no agarrables seguidos en un lado ni en los dos lados a la vez), la electricidad no cuenta como agarre, y tests con BFS sobre 50 semillas × 3 000 tramos más un bot de humo. |
| Con la curva suave (tope de 140 px/s) la marea deja de presionar a los buenos jugadores. | Margen físico conocido (210 px/s saltando al instante); la presión al final viene de la densidad de peligros y de los drones, no solo de la marea; `TIDE_BASE`, `TIDE_PER_LEVEL` y `TIDE_MAX` son constantes y se ajustan en la verificación con el bot y partidas manuales. |
| El dedo tapa la figura en móvil. | Tocar vale en cualquier parte, así que el pulgar puede ir abajo; la cámara deja la figura al menos 260 px sobre el borde inferior y la marea se ve abajo. |
| Sin rebote, un tramo peligroso en la pared contraria no deja otra salida que esperar. | Más repisas y dos reglas del generador (5b y 5c) que garantizan dónde esperar, comprobadas en los tests del generador y con el bot. |
| Zoom por doble toque, desplazamiento o selección en iOS/Android. | `touch-action: none`, `user-select: none` y `preventDefault` en `pointerdown`; criterio de aceptación a 390×844 con `hasTouch`. |
| El canvas queda pequeño en móvil con el ajuste de escritorio (unos 320×490 a 390×844). | Modo compacto solo para este juego (marco de 6 px, HUD sin datos y presupuesto de unos 354 px reservados) y aviso "GIRA EL MÓVIL" en horizontal; los demás juegos no cambian hasta el spec de móvil. |
| El canvas vertical 420×640 queda pequeño en escritorio. | `arena-fit` lo ajusta por alto (cabe entero a 1280×720 y 1440×900); se acepta que se vea estrecho, como un mueble arcade vertical. |
| `dt` grande hace atravesar paredes, repisas o drones. | `dt` limitado a 0,05 y subpasos de 1/120 s, con test. |
| El nombre de la restricción `check` no es `games_category_check`. | Consultarlo en `pg_constraint` antes de escribir la migración. |
| `max_score` arbitrario deja pasar puntuaciones infladas por debajo del techo. | Es la misma defensa que en los otros juegos; el antitrampas fuerte queda fuera de alcance. |
| Cambios en piezas compartidas (`ArcadePlayer`, `Hud`, `Nav`, contrato del canvas) rompen los otros 4 juegos. | Todas las props nuevas son opcionales y los demás juegos no las pasan; los tests existentes siguen pasando y la verificación compara los otros juegos antes y después. |
| Con el mando, la pantalla del juego queda pequeña en móviles bajos (unos 210×324 con la barra de Safari). | Mando compacto sin tiras ni START/SELECT, sin barra de navegación, y tocar el canvas sigue funcionando; el mando se mantiene siempre visible (pregunta 7). |
| El dedo pulsa el mando y la página hace zoom o se desplaza. | `pointerdown` con `preventDefault` y `touch-action: none` en el mando; criterio a 390×844 con `hasTouch`. |

---

## Lo que **no** entra en este spec

- Sistema de skins de la plataforma (selector, preferencia, skins de los demás juegos).
- Salto corto/largo, gestos, power-ups, figuras desbloqueables.
- El zoom de iOS al enfocar el campo de nombre del modal de GAME OVER (letra de 14 px, < 16 px) y su fila estrecha a 390 px: afecta a todos los juegos y va en un fix aparte (decidido el 2026-12-21).
- Manifest y PWA (cuando exista, `orientation: "any"`, porque los otros juegos son apaisados) y `viewportFit: "cover"` con `safe-area-inset`.
- Silencio, volumen y vibración.
- Retos diarios, semillas compartidas, fantasmas.
- Antitrampas fuerte.

Cada uno de estos puntos, si llega, irá en su propio spec.

---

## Preguntas abiertas

1. ~~**Variante:**~~ **Decidido (2026-12-21):** se elige la variante C (salto de pared) sin mezclar con A ni B. Las variantes descartadas quedan como referencia en `specs/game-jam/`.
2. ~~**Skins sin selector:**~~ **Decidido (2026-12-21):** las tres skins (`classic`, `neon`, `retro`) se eligen con `?skin=` en la ruta del juego, leído en un efecto de `NeonAscentPlayer` y validado con `isAscentSkinId`, y se cambian con el botón COLORES del HUD o SELECT del mando; la preferencia guardada llega con el spec del sistema de skins.
3. ~~**Color y portada:**~~ **Decidido (2026-12-21):** `magenta` y la portada nueva `.cover-ascent`.
4. ~~**Valores simulados del catálogo:**~~ **Decidido (2026-12-21):** se mantienen `best` 3600 y `plays` "1.2K", de relleno como en los demás juegos, hasta que el catálogo se cargue solo desde Supabase.
5. ~~**Dificultad:**~~ **Decidido (2026-12-21):** curva suave, con la marea a `min(40 + 7 × (L − 1), 140)` px/s, menos densidad de peligros y drones más lentos, para partidas de 3 a 5 minutos de un jugador medio.
6. ~~**Rebote en el aire:**~~ **Decidido (2026-12-21):** sin rebote; una sola acción, compensada con más repisas (reglas 5b y 5c del generador).
7. ~~**Ocultar el mando:**~~ **Decidido (2026-12-21):** el mando está siempre visible en esta versión, sin botón para ocultarlo.
8. ~~**Salir a mitad de partida:**~~ **Decidido (2026-12-21):** REGRESAR AL ARCADE VAULT y SALIR salen sin pedir confirmación (la partida en curso se pierde, como hoy con SALIR), y se mantiene SALIR.

No quedan preguntas abiertas: el spec está listo para aprobación.
