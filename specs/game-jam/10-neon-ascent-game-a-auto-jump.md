# SPEC 10 — NEON ASCENT (variante A: salto automático)

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-21
> **Objetivo:** Crear desde cero `neon-ascent` ("NEON ASCENT"), un juego de plataformas de subida sin fin con salto automático, aislado en `features/arcade/neon-ascent/`, con su ruta `/juegos/neon-ascent/jugar`, su canvas vertical de 420×640, su HUD, sus controles de teclado y táctiles y sus tres skins, que abre la categoría nueva `PLATFORM` y queda registrado en el leaderboard de Supabase (Salón, Detalle y MEJOR GLOBAL).

> Variante A de la game jam del 2026-12-21 (tema NEON ASCENT). Las variantes B (salto cargado) y C (pozo con salto de pared y peligro que sube) son alternativas con el mismo `id` y la misma categoría; solo se implementa una.

---

## Por qué existe este spec

NEON ASCENT es el candidato "Principal" de `references/to-do/TODO.md` (94/100 en la propuesta de `game-planner`). Se diseña **desde cero**: no queda ningún prototipo en `references/started-games/`, así que todas las mecánicas, constantes, controles y textos se definen aquí, para poder escribir el juego sin otra fuente.

Cubre tres huecos de la plataforma a la vez:

- **Categoría nueva:** hoy hay ARCADE ×2, PUZZLE ×1 y SHOOTER ×1. `PLATFORM` no existe ni en el tipo `GameCategory`, ni en `CATS`, ni en el `check` de `games.category`; este spec la añade en los tres sitios.
- **Móvil primero:** es el primer juego pensado en vertical y para un pulgar. El salto es automático, así que el único control es la dirección horizontal, y en táctil basta arrastrar por cualquier parte del canvas, sin botones virtuales.
- **Leaderboard:** hoy no tiene fila en `games`; la migración de este spec la crea con `sort_order` 5.

La figura, el arte, los nombres y los tipos de plataforma son originales y se dibujan con primitivas de canvas; ningún texto visible nombra juegos ni marcas existentes del género.

---

## Alcance

**Entra:**

- **Juego:**
  - **Mecánica:**
    - el mundo es una columna vertical infinita de 420 px de ancho; la altura se mide en px hacia arriba desde el suelo de salida (altura 0) y se muestra en metros (10 px = 1 m)
    - la figura (la "chispa", un cuerpo de neón de 24×28 px con visor) **rebota sola**: cada vez que cae sobre una plataforma sale despedida hacia arriba con `JUMP_VY` 900 px/s (unos 225 px de altura de salto); el jugador nunca pulsa "saltar", solo la dirige en horizontal
    - los **bordes laterales están conectados**: salir por la izquierda la hace aparecer por la derecha y al revés; las plataformas móviles y los drones también lo respetan
    - solo se aterriza **cayendo**: al subir, la figura atraviesa las plataformas desde abajo
    - la **cámara solo sube**: sigue a la figura cuando esta pasa del 45 % superior de la vista y nunca baja; si la figura cae por debajo del borde inferior, la partida termina
    - **una sola vida**: caer por abajo o chocar con un dron (de lado o desde abajo) acaba la partida
    - **tipos de plataforma** (se distinguen por forma, no solo por color, en las tres skins):
      - `solid` — normal, rebota siempre
      - `drift` — se desliza en horizontal de lado a lado de su tramo y rebota siempre (desde el nivel 2)
      - `crumble` — agrietada: rebota **una vez** y se deshace (desde el nivel 3)
      - `ghost` — de contorno discontinuo: **no rebota**, se rompe al pisarla y la figura sigue cayendo; es un señuelo (desde el nivel 3)
      - **muelle** — un resorte encima de una plataforma `solid` que lanza a `SPRING_VY` 1500 px/s (unos 625 px) (desde el nivel 2)
    - **orbes:** esferas de luz flotando encima de algunas plataformas, a veces desplazadas del camino; cada una vale 20 × combo; el combo sube 1 (hasta ×5) si se coge otra orbe en menos de 3 s, y vuelve a ×1 si pasan 3 s sin orbes
    - **drones** desde el nivel 5: patrullan en horizontal en los huecos entre plataformas; tocarlos de lado o desde abajo mata; caer sobre ellos (pisotón) los destruye, rebota como una plataforma y suma 50 puntos
    - **niveles por altura:** cada 300 m (3000 px) de altura máxima sube un nivel, se muestra el cartel "NIVEL N" 1,2 s sin parar el juego y las plataformas se vuelven más estrechas, más separadas y más variadas (tabla en Modelo de datos); a partir del nivel 10 la dificultad ya no cambia
    - **puntuación:** `score = floor(maxY / 10) + orbPoints + dronePoints`, es decir, 1 punto por metro de altura máxima más los bonus; la altura que se pierde al caer no resta
    - **generador alcanzable:** el motor garantiza una **cadena** de plataformas que rebotan (`solid`, `drift`, `crumble`) en la que la siguiente siempre está a como mucho 180 px por encima de la anterior (160 px si es `drift`), alcanzable desde cualquier `x` gracias a los bordes conectados; los señuelos y los drones se añaden aparte y nunca forman parte de la cadena
  - **Controles:**
    - **Teclado:** ← / → o A / D aceleran a izquierda y derecha mientras se mantienen; al soltar, la figura frena. P y Escape pausan (son del contenedor); las flechas y Espacio no desplazan la página.
    - **Táctil (y ratón):** arrastrar en horizontal por **cualquier parte** del canvas mueve la figura con **posición relativa**: el desplazamiento del dedo desde el último fotograma, pasado a coordenadas lógicas, se multiplica por `TOUCH_GAIN` 1,2 y se aplica a la figura (con un tope de velocidad; lo que sobra se aplica en los fotogramas siguientes). El punto donde se apoya el dedo no importa y el dedo no tiene que estar sobre la figura. El movimiento vertical del dedo se ignora. El canvas usa `touch-action: none` y captura el puntero, así que arrastrar no desplaza la página ni hace zoom. No hay botones virtuales.
    - El salto es automático en los dos esquemas: no hay tecla ni gesto de salto.
  - **Canvas:** 420×640 lógicos, en vertical. Capas: fondo (con el decorado de la skin), marca "TU RÉCORD", plataformas y muelles, orbes, drones, partículas (trozos de `crumble`/`ghost`, chispas de orbe), figura, HUD interno de 40 px arriba, cartel de nivel y pantalla "GAME OVER". La pausa la muestra la CRT del contenedor; el canvas solo oscurece el mundo.
  - **Skins:** `classic` (por defecto), `neon` y `retro`, definidas como datos puros; el render las recibe como parámetro.
  - **Sonido:** pitidos sintetizados con WebAudio (rebote, muelle, `crumble`, `ghost`, orbe con tono según el combo, pisotón, nivel y caída). Sin archivos de audio.
  - **Integración:**
    - ruta propia `/juegos/neon-ascent/jugar` y `neon-ascent` en `PLAYABLE_GAME_IDS`
    - `ArcadePlayer` con `arena` de 420×640
    - entrada nueva en `catalog.ts` con la categoría `PLATFORM` y una portada nueva `cover-ascent`
  - **Categoría nueva `PLATFORM`:** en `GameCategory`, en `CATS` (entre SHOOTER y VERSUS) y en el `check` de `games.category`; el chip "PLATFORM" aparece solo en la Biblioteca porque `visibleCategories` muestra las categorías con juegos.
  - **Tests del motor**, incluido el test de alcanzabilidad del generador.
- **Leaderboard:**
  - Migración `add_platform_category_and_neon_ascent_game`: amplía el `check` de `games.category` con `PLATFORM` e inserta la fila de `games` con los mismos textos que el catálogo, `max_score` 1000000 y `sort_order` 5.
  - GUARDAR envía la puntuación y el nombre exactos por `submit_score`, y escribe `av_scores` y `av_player_name`.
  - Pestaña propia en el Salón de la Fama (top 12, la quinta, después de NEON SNAKE), top 10 en el Detalle y MEJOR GLOBAL real.
  - La tarjeta de la Biblioteca y ACTIVIDAD EN VIVO de la Home lo incluyen automáticamente.
  - Vacío: "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA". Sin Supabase: filas simuladas y guardado solo local.

**Fuera de alcance (para specs futuros):**

- El **sistema de skins** (selector en la UI, preferencia guardada, skins para los otros juegos): lo define el spec de `skin-designer`. Aquí solo se definen las tres paletas y el parámetro `skin` del canvas.
- Control por inclinación del móvil (acelerómetro).
- Power-ups (escudo, imán de orbes, jetpack), enemigos distintos del dron, disparos.
- Silencio y volumen.
- Modo con semilla diaria o reto compartido.
- Antitrampas fuerte, aparte del `max_score`.

---

## Modelo de datos

### Juego

Constantes en `features/arcade/neon-ascent/engine/constants.ts`. El mundo usa **y hacia arriba** (altura en px); solo `render.ts` lo pasa a coordenadas de pantalla.

```ts
export const W = 420, H = 640, HUD_H = 40;
export const VIEW_H = H - HUD_H;                     // 600: alto del mundo visible
export const PX_PER_METER = 10;                       // 1 punto por metro
export const PLAYER_W = 24, PLAYER_H = 28;
export const GRAVITY = 1800;                          // px/s²
export const JUMP_VY = 900;                           // px/s → 225 px de salto
export const SPRING_VY = 1500;                        // px/s → 625 px
export const MAX_FALL_VY = 1400;                      // px/s
export const MOVE_ACCEL = 2400, MOVE_FRICTION = 3000; // px/s², teclado
export const MAX_VX = 360;                            // px/s, teclado
export const TOUCH_GAIN = 1.2;                        // px lógicos de figura por px lógico de dedo
export const MAX_DRAG_SPEED = 900;                    // px/s; el resto queda en dragDebt
export const PLATFORM_H = 12;
export const CAMERA_LINE = 0.55 * VIEW_H;             // 330: la figura no sube más arriba en pantalla
export const MAX_GAP = 180, MAX_GAP_DRIFT = 160;      // px entre eslabones de la cadena
export const GEN_MARGIN = 240;                        // px generados por encima de la vista
export const CULL_MARGIN = 120;                       // px por debajo de la vista antes de borrar
export const LEVEL_HEIGHT = 3000, MAX_LEVEL_RAMP = 10;
export const ORB_POINTS = 20, ORB_COMBO_WINDOW = 3, ORB_COMBO_MAX = 5, ORB_R = 7;
export const ORB_CHANCE = 0.12;
export const DRONE_POINTS = 50, DRONE_W = 30, DRONE_H = 14;
export const INTRO_TIME = 1.0, LEVEL_BANNER = 1.2, FALL_TIME = 1.0; // s
export type PlatformKind = "solid" | "drift" | "crumble" | "ghost";
```

**Rampa de dificultad** (`engine/difficulty.ts`, función pura `tuningFor(level)`; el nivel 10 y los siguientes usan la última fila):

| Nivel | Altura (m) | Ancho | Hueco de la cadena (px) | `drift` | `crumble` | Señuelo `ghost` | Muelle | Vel. `drift` | Drones (separación mínima) |
| ----- | ---------- | ----- | ----------------------- | ------- | --------- | --------------- | ------ | ------------ | -------------------------- |
| 1     | 0–299      | 84    | 50–110                  | 0 %     | 0 %       | 0 %             | 0 %    | —            | —                          |
| 2     | 300–599    | 80    | 58–118                  | 15 %    | 0 %       | 0 %             | 6 %    | 40           | —                          |
| 3     | 600–899    | 76    | 66–126                  | 20 %    | 15 %      | 10 %            | 6 %    | 50           | —                          |
| 4     | 900–1199   | 72    | 74–134                  | 25 %    | 20 %      | 20 %            | 7 %    | 60           | —                          |
| 5     | 1200–1499  | 68    | 82–142                  | 30 %    | 20 %      | 25 %            | 7 %    | 70           | 900 px, a 60 px/s          |
| 6     | 1500–1799  | 64    | 90–150                  | 35 %    | 25 %      | 30 %            | 8 %    | 80           | 750 px, a 70 px/s          |
| 7     | 1800–2099  | 60    | 98–158                  | 40 %    | 25 %      | 35 %            | 8 %    | 90           | 600 px, a 80 px/s          |
| 8     | 2100–2399  | 56    | 106–166                 | 40 %    | 30 %      | 40 %            | 8 %    | 100          | 500 px, a 90 px/s          |
| 9     | 2400–2699  | 52    | 114–172                 | 45 %    | 30 %      | 40 %            | 8 %    | 110          | 450 px, a 100 px/s         |
| 10+   | 2700+      | 48    | 120–180                 | 45 %    | 30 %      | 45 %            | 8 %    | 120          | 400 px, a 110 px/s         |

`drift` y `crumble` son el tipo del eslabón de la cadena (el resto es `solid`); el muelle solo va sobre un eslabón `solid`; el señuelo es una plataforma extra en la misma franja. Cerca del suelo (nivel 1) se añade además, con un 35 %, una segunda plataforma `solid` extra por franja para que el primer minuto sea amable.

**Por qué la cadena siempre es alcanzable.** Con `JUMP_VY` 900 y `GRAVITY` 1800, la figura pasa por una altura `g` al caer cuando `t = (900 + √(900² − 2·1800·g)) / 1800`. Para `g` = 180 px, `t` ≈ 0,72 s; con aceleración de teclado (0,15 s hasta 360 px/s) recorre unos 230 px en horizontal, más que los 210 px de la máxima distancia circular en un mundo de 420 px con bordes conectados. Por tanto, cualquier `x` de la siguiente plataforma de la cadena se alcanza desde cualquier `x` de la anterior. Para `drift` el hueco baja a 160 px (`t` ≈ 0,77 s), que deja margen a que la plataforma se mueva durante el vuelo. Una `crumble` rebota una vez antes de romperse, así que sigue siendo un eslabón válido. Un test lo comprueba con una simulación (ver Plan).

Estado y funciones en `engine/state.ts`:

```ts
export type NeonAscentPhase = "intro" | "playing" | "falling" | "gameover";
export type NeonAscentInput = {
  left: boolean;
  right: boolean;
  dragDx: number;                    // px lógicos arrastrados desde el paso anterior (+ derecha)
};
export type Platform = {
  id: number;
  x: number; y: number; w: number;   // x = borde izquierdo, y = cara superior (altura)
  kind: PlatformKind;
  chain: boolean;                    // eslabón de la cadena garantizada
  spring: boolean;
  vx: number; minX: number; maxX: number;   // solo drift
  broken: number | null;             // s desde que se rompió (animación) o null
};
export type Orb = { id: number; x: number; y: number };
export type Drone = { id: number; x: number; y: number; vx: number; dead: number | null };
export type NeonAscentEvent =
  | "bounce" | "spring" | "crumble" | "shatter" | "orb" | "stomp" | "level" | "fall";

export type NeonAscentState = {
  phase: NeonAscentPhase;
  timer: number;                     // s restantes de intro / falling
  clock: number;                     // s acumulados, para parpadeos y animaciones
  player: { x: number; y: number; vx: number; vy: number; facing: -1 | 1; squash: number };
  dragDebt: number;                  // px de arrastre pendientes de aplicar
  cameraY: number;                   // altura del borde inferior de la vista; nunca baja
  maxY: number;                      // altura máxima de los pies
  level: number;
  orbPoints: number; dronePoints: number;
  combo: number; comboTimer: number;
  score: number;
  platforms: Platform[]; orbs: Orb[]; drones: Drone[];
  genY: number;                      // altura del último eslabón de la cadena
  lastDroneY: number;
  nextId: number;
  banner: { text: string; t: number } | null;
  events: NeonAscentEvent[];         // sonidos de este paso
};

export function createNeonAscentState(rng: () => number): NeonAscentState;  // fase "intro"
export function stepNeonAscent(state: NeonAscentState, input: NeonAscentInput, dt: number, rng: () => number): NeonAscentState;
export function neonAscentStats(state: NeonAscentState): GameStats;          // { score, lives: null, level }
```

Funciones auxiliares exportadas para los tests: `wrapX(x)`, `circularDx(a, b)`, `tuningFor(level)`, `levelFor(maxY)`, `generateUpTo(state, topY, rng)` y `canReach(from, to)` (comprobación analítica de la sección anterior).

**Reglas:**

- **Inicio:** `createNeonAscentState` coloca un suelo `solid` de 420 px de ancho a altura 0 (con `chain: true`), la figura sobre él en el centro y genera la cadena hasta `VIEW_H + GEN_MARGIN`. La fase `intro` dura `INTRO_TIME` con el cartel "¡SUBE!"; al terminar, la figura rebota por primera vez (`vy = JUMP_VY`) y la fase pasa a `playing`.
- **Movimiento horizontal (teclado):** con `left` o `right`, `vx` acelera `MOVE_ACCEL` hacia ese lado hasta `MAX_VX`; sin ninguno (o con los dos), frena con `MOVE_FRICTION` hasta 0.
- **Movimiento horizontal (táctil):** `dragDebt += input.dragDx × TOUCH_GAIN`. Si `dragDebt ≠ 0`, `vx = 0` y la figura se desplaza `sign(dragDebt) × min(|dragDebt|, MAX_DRAG_SPEED × dt)`, que se resta de `dragDebt`. Una tecla pulsada borra `dragDebt`.
- **Bordes conectados:** tras mover, `x = wrapX(x)` (módulo `W` sobre el centro de la figura). Las colisiones usan `circularDx`, así que una plataforma pegada a un borde también se pisa desde el otro lado.
- **Vertical:** `vy −= GRAVITY × dt`, limitado a `−MAX_FALL_VY`; `y += vy × dt`.
- **Aterrizaje:** solo si `vy < 0`, los pies cruzan la cara superior en este paso (`prevY ≥ p.y` y `y ≤ p.y`) y `|circularDx(centro figura, centro plataforma)| ≤ (p.w + PLAYER_W × 0.6) / 2`. Si varias cumplen, gana la más alta. Al aterrizar, `y = p.y` y:
  - `solid` / `drift` → `vy = JUMP_VY`, evento `"bounce"`
  - con muelle → `vy = SPRING_VY`, evento `"spring"`
  - `crumble` → `vy = JUMP_VY`, `broken = 0`, evento `"crumble"`; una plataforma rota ya no se pisa
  - `ghost` → no hay rebote: `broken = 0`, evento `"shatter"` y la figura sigue cayendo
- **Plataformas `drift`:** `x += vx × dt`; al llegar a `minX` o `maxX` invierten `vx`. Su tramo es todo el ancho menos su propio ancho.
- **Orbes:** se cogen si la distancia (circular en x) entre su centro y el centro de la figura es ≤ `ORB_R + 12`. Si `comboTimer > 0`, `combo = min(combo + 1, ORB_COMBO_MAX)`; si no, `combo = 1`. Suma `ORB_POINTS × combo` a `orbPoints`, `comboTimer = ORB_COMBO_WINDOW`, evento `"orb"`. `comboTimer` baja con `dt`; a 0, `combo = 1`.
- **Drones:** se mueven `x += vx × dt` con bordes conectados. Si la caja de la figura toca la del dron: si `vy < 0` y los pies estaban por encima de la mitad del dron en el paso anterior, es pisotón (`vy = JUMP_VY`, `dead = 0`, `dronePoints += DRONE_POINTS`, evento `"stomp"`); si no, la figura muere: fase `falling`.
- **Cámara:** `cameraY = max(cameraY, player.y − CAMERA_LINE)`.
- **Altura y nivel:** `maxY = max(maxY, player.y)`; `level = levelFor(maxY) = 1 + floor(maxY / LEVEL_HEIGHT)`. Si sube, `banner = { text: "NIVEL N", t: LEVEL_BANNER }` y evento `"level"`.
- **Puntuación:** `score = floor(maxY / PX_PER_METER) + orbPoints + dronePoints`, recalculada en cada paso.
- **Generación:** mientras `genY < cameraY + VIEW_H + GEN_MARGIN`, se añade un eslabón con `tuningFor(levelFor(genY))`: hueco al azar en su rango (como mucho `MAX_GAP`, o `MAX_GAP_DRIFT` si sale `drift`), `x` al azar en `[0, W − w]`, tipo y muelle según las probabilidades de la tabla; después, en la misma franja, un señuelo `ghost` con su probabilidad (a ≥ 24 px en horizontal del eslabón y a ≥ 20 px en vertical de cualquier otra plataforma), una orbe con `ORB_CHANCE` (40–70 px por encima de una plataforma de la franja, a veces desplazada hasta 60 px) y, desde el nivel 5, un dron si `genY − lastDroneY` supera la separación del nivel, a media altura del hueco y nunca a menos de 40 px en vertical de un eslabón.
- **Limpieza:** se borran las plataformas, orbes y drones por debajo de `cameraY − CULL_MARGIN` y las rotas cuya animación pasó de 0,4 s.
- **Caída:** si `player.y + PLAYER_H < cameraY`, evento `"fall"`, fase `falling` con `timer = FALL_TIME`. En `falling` la figura sigue cayendo (sin colisiones, girando si murió por un dron) y la cámara no se mueve; al terminar, fase `gameover`.
- **Después de `gameover`,** el estado no cambia salvo `clock`.
- **Aleatoriedad:** todo usa el `rng` inyectado (`features/arcade/lib/rng.ts` en el canvas, uno con semilla en los tests).

### Skins

`engine/skins.ts` (datos puros, sin DOM):

```ts
export type SkinId = "classic" | "neon" | "retro";
export type Skin = {
  id: SkinId;
  bg: string; bgDeco: "none" | "grid" | "scanlines";
  platform: Record<PlatformKind, string>; spring: string;
  player: string; visor: string; orb: string; drone: string; text: string; accent: string;
  glow: number;            // shadowBlur; 0 sin brillo
  trail: number;           // estelas de la figura; 0 sin estela
  pixelScale: 1 | 2;       // 2 = se dibuja a 210×320 y se escala sin suavizado
};
export const SKINS: Record<SkinId, Skin>;
export const DEFAULT_SKIN: SkinId = "classic";
```

| Elemento | `classic` (por defecto) | `neon` | `retro` |
| --- | --- | --- | --- |
| Fondo | `--bg` liso con estrellas tenues fijas | `--bg` con rejilla cian en perspectiva que se desplaza a 0,3× la cámara | verde fósforo oscuro `#0f380f` con líneas de barrido |
| Paleta | tokens de `palette.ts` (cian, magenta, amarillo, verde) | los mismos tokens, saturados | 4 tonos: `#0f380f`, `#306230`, `#8bac0f`, `#9bbc0f` |
| `solid` | barra cian llena | barra cian con brillo (`glow` 12) | barra llena clara |
| `drift` | barra magenta con flechas ◂ ▸ en los extremos | igual, con brillo y estela | barra con flechas, rayada |
| `crumble` | barra amarilla con 3 grietas | igual, las grietas parpadean | barra a cuadros |
| `ghost` | contorno discontinuo gris (`--ink-dim`) | contorno discontinuo con parpadeo lento | contorno de puntos |
| Muelle | resorte verde en zigzag | resorte verde con brillo | resorte de 3 píxeles |
| Figura | cuerpo blanco con visor cian | cuerpo blanco con visor cian, brillo y 6 estelas | cuerpo claro de 12×14 píxeles |
| Orbe | círculo amarillo | círculo amarillo con halo pulsante | rombo de 4 píxeles |
| Dron | cápsula magenta con hélices | cápsula magenta con luz roja que barre | cápsula oscura con ojo claro |
| Textos | Press Start 2P (`--pixel`) en cian, amarillo y blanco | igual, con brillo | igual, en el tono más claro |

En todas las skins los tipos de plataforma se distinguen por su forma (llena, flechas, grietas o cuadros, discontinua), así que también funcionan con daltonismo. Mientras no exista el sistema de skins, `NeonAscentCanvas` recibe una prop opcional `skin` (por defecto `classic`) y no hay selector en la UI.

### Leaderboard

Migración `supabase/migrations/<timestamp>_add_platform_category_and_neon_ascent_game.sql`:

```sql
-- SPEC 10: new PLATFORM category and NEON ASCENT (neon-ascent) in the leaderboard.
-- The category check was created inline in 20261121023827_create_games_and_scores.sql, so Postgres
-- named it games_category_check (check the name with pg_constraint before pushing).
alter table public.games drop constraint games_category_check;
alter table public.games add constraint games_category_check
  check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'PLATFORM', 'VERSUS'));

-- Texts copied verbatim from the `neon-ascent` entry of features/games/data/catalog.ts.
-- max_score 1000000: the climb never ends (see SPEC 10, "max_score").
insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'neon-ascent',
  'NEON ASCENT',
  'Rebota hacia arriba y no mires abajo.',
  'Una chispa de neón rebota sola de plataforma en plataforma. Tú solo la guías a izquierda y derecha: cruza un borde y aparece por el otro. Cuanto más alto, más estrechas, móviles y traicioneras se vuelven, y en el cielo patrullan los drones. Una caída y se acabó.',
  'PLATFORM',
  'cover-ascent',
  'magenta',
  1000000,
  5
);
```

**`max_score`:** el ascenso no tiene final, así que no hay un techo exacto. A partir del nivel 10 cada rebote sube de media unos 150 px y dura unos 0,8 s, es decir, unos 19 m/s; una hora perfecta sin caer son unos 54 000 m. Los bonus están acotados por la generación: con un 12 % de orbes por franja y el combo máximo (×5, 100 puntos por orbe) suman como mucho unos 56 000 puntos por hora, y los drones (uno cada 400 px como mínimo, 50 puntos) unos 68 000. Una hora perfecta queda por debajo de 180 000 puntos, así que 1 000 000 equivale a más de 5 horas de juego sin un fallo: un techo generoso que rechaza valores absurdos, como en METEOR STORM y NEON SNAKE. Además, la mayor parte de la puntuación sale de la altura, que es lo que premia la habilidad.

Las tablas, los permisos y `submit_score` ya existen (SPEC 06) y no se tocan.

### Catálogo y categoría

- `features/games/model/game.ts`: `export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "PLATFORM" | "VERSUS";`
- `features/games/data/catalog.ts`: `CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "PLATFORM", "VERSUS"]` y la entrada:

```ts
{
  // SPEC 10: first PLATFORM game, designed from scratch (game jam 2026-12-21, variant A).
  id: "neon-ascent",
  title: "NEON ASCENT",
  short: "Rebota hacia arriba y no mires abajo.",
  long: "Una chispa de neón rebota sola de plataforma en plataforma. Tú solo la guías a izquierda y derecha: cruza un borde y aparece por el otro. Cuanto más alto, más estrechas, móviles y traicioneras se vuelven, y en el cielo patrullan los drones. Una caída y se acabó.",
  cat: "PLATFORM",
  cover: "cover-ascent",
  color: "magenta",
  best: 0,
  plays: "0",
}
```

- `app/globals.css`: clase nueva `.cover-ascent` (y su `::after`) dentro de `@layer components`, junto a las demás portadas y con un comentario de que no viene del prototipo: degradado vertical `#2a004a → #0a0a18`, tres barras cian escalonadas en diagonal y una chispa blanca con visor sobre la más alta, con `drop-shadow` magenta. Es la única desviación del CSS portado.

### Convenciones

- `dt` en segundos, limitado a 0,05 por `use-game-loop`; con `MAX_FALL_VY` 1400 la figura baja como mucho 70 px por paso, y el aterrizaje compara la posición anterior con la nueva, así que no atraviesa plataformas de 12 px.
- Sin DOM, reloj ni `Math.random` en `engine/`; `skins.ts` y `difficulty.ts` solo tienen datos y funciones puras.
- **Teclado:** `useKeys` (`isDown`) para ←/→ y A/D. P y Escape son del contenedor.
- **Puntero:** `pointerdown` captura el puntero (`setPointerCapture`) y guarda la `x`; cada `pointermove` suma a `dragDxRef` la diferencia pasada a coordenadas lógicas (`dx × W / rect.width`); `pointerup` y `pointercancel` sueltan. El canvas lee y pone a 0 `dragDxRef` en cada fotograma. En pausa se ignoran los punteros y se descarta lo acumulado. El canvas lleva `touch-action: none`.
- **Sonido:** el `AudioContext` se crea con la primera tecla o el primer toque, se cierra al desmontar y no suena nada en pausa.
- **"TU RÉCORD":** al montar, el canvas lee `localStorage["av_neon_ascent_best_m"]` con `safe-storage` (después del montaje, nunca en el render) y dibuja una línea discontinua con el texto "TU RÉCORD" a esa altura; al terminar la partida guarda el máximo. Es solo visual y no toca `av_scores`.
- **Textos del canvas:** "PUNTOS 000000", "ALT 0000 m", "NIVEL 01", el combo "×N" junto a los puntos cuando es mayor que 1, "¡SUBE!", "NIVEL N", "TU RÉCORD" y "GAME OVER" (con "ALTURA N m" debajo), escalados con `hud-scale`. No hay pantalla de título ni "pulsa para reintentar".

---

## Estructura de archivos

```
features/games/model/game.ts                   # GameCategory + "PLATFORM"
features/games/data/catalog.ts                 # CATS + "PLATFORM"; + neon-ascent
features/games/lib/*.test.ts                   # catálogo con 5 juegos; chip PLATFORM visible
features/arcade/playable.ts                    # + "neon-ascent"
app/globals.css                                # + .cover-ascent (documentada)
app/juegos/neon-ascent/jugar/page.tsx          # <NeonAscentPlayer game={getGameById("neon-ascent")} />
features/arcade/neon-ascent/
  engine/constants.ts
  engine/difficulty.ts (+ difficulty.test.ts)  # tuningFor, levelFor
  engine/geometry.ts (+ geometry.test.ts)      # wrapX, circularDx, canReach
  engine/generator.ts (+ generator.test.ts)    # generateUpTo, cadena alcanzable
  engine/state.ts (+ state.test.ts)
  engine/skins.ts (+ skins.test.ts)
  engine/render.ts                             # fondo, récord, plataformas, orbes, drones, figura, HUD, carteles
  components/NeonAscentCanvas.tsx              # bucle, teclado, puntero, WebAudio, récord, onStats/onGameOver
  components/NeonAscentPlayer.tsx              # ArcadePlayer arena 420×640 + NeonAscentCanvas
supabase/migrations/<ts>_add_platform_category_and_neon_ascent_game.sql
docs/evidence/spec-10/                         # capturas revisadas + README
```

- `features/arcade/neon-ascent/` no importa nada de otro juego.
- No hace falta nada en `public/games/neon-ascent/`: todo se dibuja con primitivas.

---

## Plan de implementación

1. **Categoría, catálogo y ruta.** Test primero: `visibleCategories` con un juego `PLATFORM` devuelve el chip entre SHOOTER y VERSUS; el catálogo tiene 5 juegos. Añadir `PLATFORM` a `GameCategory` y `CATS`, la entrada `neon-ascent`, `.cover-ascent`, el id en `PLAYABLE_GAME_IDS` y la ruta con un canvas vacío. Prueba manual: el build lista `/juegos/neon-ascent/jugar` y la Biblioteca muestra 5 juegos y el chip PLATFORM.
2. **Motor con test primero (`rng` con semilla).**
   - **Geometría:** `wrapX(-5) = 415`, `wrapX(425) = 5`; `circularDx(10, 410) = 20` (por el borde).
   - **Física:** desde el suelo, con pasos de 1/60 s, la altura máxima del salto está entre 220 y 226 px y vuelve a aterrizar en ~1,0 s; un muelle llega a entre 615 y 630 px.
   - **Aterrizaje:** subiendo se atraviesa una plataforma; cayendo se aterriza y `vy = 900`; una plataforma a 2 px de un borde se pisa desde el otro lado.
   - **Tipos:** `crumble` rebota una vez, pasa a `broken` y emite `"crumble"`, y al volver a caer sobre ella no hay rebote; `ghost` no rebota, emite `"shatter"` y la figura sigue cayendo; un muelle da `vy = 1500` y `"spring"`; `drift` invierte su velocidad en `minX` y `maxX`.
   - **Controles:** con `right` durante 0,15 s `vx` llega a 360 y no pasa de ahí; al soltar frena a 0 en 0,12 s; `dragDx = 30` a 1/60 s mueve la figura 15 px y deja 21 en `dragDebt`; una tecla borra `dragDebt`.
   - **Orbes:** la primera suma 20; otra a los 2 s suma 40 (×2); tras 3 s sin orbes el combo vuelve a ×1; el combo no pasa de ×5 (100).
   - **Drones:** de lado matan (fase `falling`); cayendo desde arriba, pisotón: `vy = 900`, +50 y `"stomp"`.
   - **Cámara y fin:** la cámara nunca baja; con los pies por debajo de `cameraY − PLAYER_H` pasa a `falling` con `"fall"` y 1 s después a `gameover`; después el estado no cambia salvo `clock`.
   - **Puntuación y nivel:** `maxY = 2995` da 299 puntos y nivel 1; `maxY = 3000` da nivel 2, el cartel "NIVEL 2" y `"level"`; bajar no resta puntos; `neonAscentStats` devuelve `{ score, lives: null, level }`.
   - **Generador (el riesgo clave):** para 200 semillas, generando hasta 60 000 px (nivel 21):
     - entre dos eslabones de la cadena el hueco está en el rango de su nivel y nunca pasa de 180 px (160 si el de arriba es `drift`)
     - `canReach(anterior, siguiente)` es cierto para todos los pares, y una simulación con un piloto automático (que dirige la figura hacia el siguiente eslabón por el camino circular más corto, solo con `left`/`right`) sube 20 000 px sin caer con al menos 190 de las 200 semillas (y las que fallen deben ser por drones, no por huecos)
     - ningún `ghost` es eslabón; ninguna plataforma se solapa con otra (≥ 20 px en vertical si se solapan en horizontal); ningún dron está a menos de 40 px en vertical de un eslabón
     - la tabla de dificultad se cumple: sin `drift` en el nivel 1, sin drones antes del nivel 5, ancho 48 a partir del nivel 10
   - **Inicio:** `intro` dura 1 s con la figura quieta sobre el suelo y después rebota sola.
   - **Skins:** las tres existen, tienen todos los campos y `classic` es la de por defecto.
3. **Render y componentes.**
   - `render.ts` dibuja las capas con la skin recibida (en `retro`, en un canvas fuera de pantalla de 210×320 escalado ×2 sin suavizado).
   - `NeonAscentCanvas.tsx` lee teclado y puntero, reproduce `events` con WebAudio, notifica `onStats` solo cuando cambian `score` o `level` y `onGameOver` una vez, y guarda "TU RÉCORD".
   - Prueba manual: se juega con flechas, con A/D y arrastrando con el ratón; en un móvil real (o con la emulación táctil de Playwright a 390 px) se juega entero con un pulgar; los dos HUD coinciden.
4. **Leaderboard.** Comprobar el nombre del `check` (`select conname from pg_constraint where conrelid = 'public.games'::regclass and contype = 'c'`), crear la migración con `npx supabase migration new add_platform_category_and_neon_ascent_game` y los textos copiados de `catalog.ts`, aplicarla con `npx supabase db push --linked --yes`, ejecutar `npm run db:types` y revisar los asesores.
5. **Verificación con Playwright** del juego (escritorio 1440×900 y 1280×720, móvil 390 con eventos táctiles) y del leaderboard, con cada captura revisada y versionada en `docs/evidence/spec-10/`, incluidas las tres skins (cambiando la prop por defecto en una build local). Borrar las filas de prueba de `scores` al terminar.
6. **Documentación.** Actualizar `CLAUDE.md` (Project state, Implemented games, rutas), `references/implemented-games/Implement Games.md`, el `README` y marcar en `references/to-do/TODO.md` el candidato principal y la categoría PLATFORM.

---

## Criterios de aceptación

**Juego:**

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores, y el build lista `/juegos/neon-ascent/jugar`.
- [ ] `features/arcade/neon-ascent/` no importa nada de otro juego.
- [ ] La Biblioteca muestra 5 juegos y el chip PLATFORM (entre SHOOTER y VERSUS), que filtra solo NEON ASCENT; la tarjeta usa `cover-ascent`.
- [ ] Al entrar se ve "¡SUBE!" con la figura sobre el suelo y, 1 s después, rebota sola y sigue rebotando sin pulsar nada.
- [ ] ←/→ y A/D la mueven y frenan al soltar; la página no se desplaza.
- [ ] Arrastrar en horizontal por cualquier parte del canvas (también lejos de la figura) la mueve en relación con el dedo; el arrastre vertical no hace nada; la página no se desplaza ni hace zoom; no hay botones dibujados sobre el juego.
- [ ] Salir por un borde la hace aparecer por el contrario, y se puede aterrizar en una plataforma partida por el borde.
- [ ] Subiendo se atraviesan las plataformas; solo se aterriza al caer. La cámara solo sube.
- [ ] `crumble` rebota una vez y se deshace; `ghost` se rompe sin rebotar; el muelle lanza mucho más alto; `drift` se desliza. Se distinguen por su forma en las tres skins.
- [ ] Las orbes suman 20 × combo, el combo "×N" se ve en el HUD y vuelve a ×1 tras 3 s.
- [ ] Desde el nivel 5 aparecen drones: tocarlos de lado mata; pisarlos rebota y suma 50.
- [ ] Cada 300 m aparece "NIVEL N" sin parar el juego, y el HUD del canvas coincide con el del Reproductor (puntos y nivel; vidas "—").
- [ ] Caer por abajo o chocar con un dron muestra "GAME OVER" con la altura y, 1,5 s después, el modal. FIN lo abre al instante.
- [ ] PAUSA, P y Escape congelan el juego, el sonido y el arrastre; al reanudar la figura no salta.
- [ ] JUGAR DE NUEVO empieza desde el suelo con puntuación 0 y nivel 1; la línea "TU RÉCORD" marca la altura máxima anterior.
- [ ] Hay un solo bucle de animación, también al salir y volver; el canvas cabe a 1440×900 y 1280×720 y, a 390 px en vertical, ocupa casi todo el ancho y se lee.
- [ ] Las skins `classic`, `neon` y `retro` se dibujan según su tabla (capturas de las tres).
- [ ] La consola no muestra errores y ningún recurso ni texto viene de otro juego ni marca.

**Leaderboard:**

- [ ] El `check` de `games.category` acepta `PLATFORM` y sigue rechazando una categoría desconocida.
- [ ] `games` tiene la fila `neon-ascent` con los textos de `catalog.ts`, categoría `PLATFORM`, `max_score` 1000000 y `sort_order` 5.
- [ ] GUARDAR crea en `scores` una fila con `game_id` `neon-ascent`, el nombre y la puntuación exactos y `user_id` `null`. `submit_score` rechaza 1000001 y un segundo envío antes de 10 s.
- [ ] El Salón muestra las pestañas en el orden de `sort_order`, con NEON ASCENT la quinta. El Detalle muestra el top 10 y MEJOR GLOBAL igual al #01, y la tarjeta de la Biblioteca el mismo valor.
- [ ] Sin puntuaciones, el Salón y el Detalle muestran "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA".
- [ ] Los asesores de Supabase no muestran avisos nuevos, aparte del de `submit_score`, que es intencionado.

---

## Decisiones

- **Sí:** id `neon-ascent` y título "NEON ASCENT", como en el TODO; es original y en inglés, como el resto de títulos.
- **Sí:** categoría nueva `PLATFORM` (prioridad 1 de la plataforma), con la migración del `check`, el tipo y `CATS` en este mismo spec, porque el juego no se puede registrar sin ella.
- **Sí:** salto automático. El único verbo del jugador es "dirigir la subida": el tema (ascender) es la mecánica, y un solo eje de control encaja con un pulgar en vertical.
- **Sí:** arrastre **relativo** en cualquier parte del canvas, no tocar a izquierda/derecha ni seguir la posición absoluta del dedo: el pulgar no tapa la figura, no hay zonas ni botones, y la ganancia 1,2 permite cruzar media pantalla con un gesto corto.
- **Sí:** bordes conectados. Hacen que cualquier plataforma sea alcanzable (base de la garantía del generador) y dan un recurso de habilidad (cruzar por el borde es más corto).
- **Sí:** cadena garantizada + señuelos aparte. Separar lo que asegura la alcanzabilidad de lo que pone a prueba al jugador permite testear la garantía sin limitar la variedad.
- **Sí:** una sola vida y `lives: null` en `GameStats` (el HUD del Reproductor muestra "—"), como pide el TODO: las partidas son cortas y "una más" es inmediata.
- **Sí:** puntos por altura máxima (1 por metro) más orbes con combo y pisotones; la altura domina y los bonus premian arriesgar.
- **Sí:** dificultad por altura en 10 niveles que se estabiliza en el 10, para que el generador no llegue a huecos imposibles.
- **No:** subida automática de la cámara o un peligro que sube desde abajo: es el ángulo de la variante C. Aquí la presión viene de las plataformas y los drones.
- **No:** saltos manuales o cargados: es el ángulo de la variante B.
- **Sí:** tres skins como datos puros y prop opcional del canvas, sin selector, a la espera del spec del sistema de skins.
- **Sí:** "TU RÉCORD" en `localStorage` aparte de `av_scores`, porque guarda metros y no puntos; es el gancho de "una partida más".
- **Sí:** `max_score` 1000000, un techo generoso justificado por la tasa máxima de puntos por hora (ver Modelo de datos).
- **Sí:** portada nueva `cover-ascent` en `globals.css`, documentada como única desviación del CSS del prototipo.
- **Sí:** juego, categoría y leaderboard en un solo spec, como exige la skill `arcade-game-spec`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El generador deja un hueco imposible y la partida termina sin culpa del jugador. | Cadena con hueco ≤ 180 px (160 con `drift`) demostrada analíticamente; tests con 200 semillas hasta 60 000 px, `canReach` y un piloto automático que sube 20 000 px. |
| Una plataforma `drift` se aleja durante el vuelo y deja de ser alcanzable. | Hueco máximo menor (160 px), velocidad ≤ 120 px/s y ancho ≥ 48 px; el piloto automático del test lo cubre. |
| Un dron bloquea el único camino. | Separación mínima entre drones por nivel, nunca a menos de 40 px de un eslabón y se pueden pisar; los bordes conectados dan siempre un segundo camino. |
| Con `dt` grande la figura atraviesa una plataforma. | `dt` ≤ 0,05 y `MAX_FALL_VY` 1400 (70 px por paso), con aterrizaje por cruce entre la posición anterior y la nueva. |
| El arrastre táctil desplaza la página, hace zoom o se pierde al salir el dedo del canvas. | `touch-action: none`, captura del puntero y `pointercancel`; prueba en móvil a 390 px. |
| El arrastre relativo se siente lento o demasiado sensible. | `TOUCH_GAIN` y `MAX_DRAG_SPEED` son constantes; se ajustan en la verificación en un móvil real (pregunta abierta). |
| La migración falla si el `check` no se llama `games_category_check`. | Comprobar el nombre en `pg_constraint` antes del `db push` (paso 4). |
| `ghost` y `crumble` se confunden (las dos "se rompen"). | Formas muy distintas (barra agrietada llena frente a contorno discontinuo) y sonidos distintos; se revisa en las capturas de las tres skins. |
| `max_score` arbitrario deja pasar puntuaciones infladas por debajo del techo. | Misma defensa que en los otros juegos; el antitrampas fuerte queda fuera de alcance. |
| Partidas muy largas acumulan entidades. | Limpieza por debajo de `cameraY − 120`; un test comprueba que tras 60 000 px hay menos de 60 plataformas vivas. |

---

## Lo que **no** entra en este spec

- El sistema de skins (selector, preferencia guardada, skins de los otros juegos).
- Control por inclinación, power-ups, enemigos distintos del dron y disparos.
- Silencio y volumen.
- Semilla diaria o retos compartidos.
- Antitrampas fuerte.

Cada uno de estos puntos, si llega, irá en su propio spec.

---

## Preguntas abiertas

1. **¿Una vida o tres?** El TODO dice una (recomendado: partidas cortas y "una más"). Con tres, `lives` dejaría de ser `null` y habría que definir dónde reaparece la figura.
2. **¿Pisotón a drones o drones intocables?** Recomendado pisotón (+50, más profundidad); sin él los drones son solo obstáculos y el juego es más simple de leer.
3. **Sensibilidad táctil:** `TOUCH_GAIN` 1,2 y `MAX_DRAG_SPEED` 900 px/s son una primera estimación; ¿se ajustan tras probar en un móvil real o se añade un ajuste de sensibilidad (fuera de alcance hoy)?
4. **Color y portada:** ¿`magenta` con la portada nueva `cover-ascent` (recomendado), o reutilizar una portada sin uso del prototipo (`cover-glot`, `cover-rana`…)?
5. **"TU RÉCORD" en `localStorage`:** ¿se mantiene la clave `av_neon_ascent_best_m` o se calcula a partir de `av_scores` (que guarda puntos, no metros)?
6. **Skins antes del sistema de skins:** ¿se implementan ya las tres paletas con la prop `skin` (recomendado, el render queda listo) o solo `classic` hasta que exista el spec de skins?
7. **Elección entre variantes:** este spec es la variante A; si se elige B o C, este archivo se descarta y el número 10 pasa a la variante elegida en `specs/10-neon-ascent-game.md`.
