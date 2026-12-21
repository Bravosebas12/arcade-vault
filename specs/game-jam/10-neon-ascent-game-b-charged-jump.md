# SPEC 10 — NEON ASCENT (variante B: salto cargado)

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06 (y, para elegir skin desde la UI, el futuro spec del sistema de skins)
> **Fecha:** 2026-12-21
> **Objetivo:** Crear desde cero el juego `neon-ascent` ("NEON ASCENT"), un juego de plataformas de subida sin fin con salto cargado de precisión, aislado en `features/arcade/neon-ascent/` y servido por su ruta `/juegos/neon-ascent/jugar`, con su canvas vertical de 420×640, su HUD, sus 3 skins (`classic`, `neon` y `retro`) y controles táctiles y de teclado, abriendo la categoría nueva `PLATFORM` y registrándolo en el leaderboard de Supabase (Salón, Detalle y MEJOR GLOBAL).

---

## Por qué existe este spec

NEON ASCENT es el candidato "Principal" de `references/to-do/TODO.md` (94/100 en la planificación de `game-planner`): un juego de plataformas en el que se sube sin fin. Este documento es la **variante B** de la game jam: en lugar del salto automático y el arrastre lateral, el verbo es **cargar y soltar**. Cada salto es un tiro de precisión: el jugador mantiene pulsado, apunta con el arrastre del pulgar mientras ve la trayectoria y suelta. Las plataformas son de aterrizaje (hay que caer encima), el centro de la plataforma da un bonus de "aterrizaje perfecto" y los saltos rápidos encadenados forman combos. La pantalla empieza a subir sola con la altura, así que no se puede acampar.

**Origen:** desde cero. No hay carpeta en `references/started-games/` (ya no quedan prototipos), así que todas las mecánicas, constantes, controles y textos se definen aquí. No toma personajes, arte, niveles ni nombres de ningún juego existente.

**Catálogo y leaderboard:** hoy el catálogo tiene 4 juegos reales (ARCADE ×2, PUZZLE ×1 y SHOOTER ×1) y ninguno de plataformas. Este spec añade la categoría `PLATFORM`, que no existe en el código ni en la base de datos: el `check` de `games.category` solo acepta `ARCADE`, `PUZZLE`, `SHOOTER` y `VERSUS`, el tipo `GameCategory` tampoco la tiene y `CATS` no la lista. Por eso el spec incluye una migración que amplía ese `check`, además de la migración con la fila de `games`.

**Prioridades de la plataforma (2026-12-21):** abre una categoría nueva, es de un jugador y se juega entero con táctil en vertical con una mano, sin botones virtuales sobre el juego.

---

## Alcance

**Entra:**

- **Juego:**
  - **Mecánica:**
    - Un personaje de luz (un "salto-bot" rectangular de 22×26 px con visor) empieza de pie sobre la plataforma base (ancha, 160 px, altitud 0) en la fase `ready`. Nada se mueve hasta el primer salto; el canvas muestra "MANTÉN · APUNTA · SUELTA".
    - **Salto cargado:** mientras el jugador mantiene pulsado, la carga `charge` sube de 0 a 1 en 0,8 s y se queda en 1. Al soltar, el personaje salta con velocidad vertical `V_MIN + charge × (V_MAX − V_MIN)` (de 520 a 1100 px/s, es decir, de unos 75 a 336 px de altura) y velocidad horizontal `aim × 260` px/s. Una carga menor que 0,08 cuenta como 0,08 (un saltito).
    - **Puntería:** `aim` va de −1 (izquierda) a 1 (derecha). Con el dedo sale del arrastre horizontal desde el punto donde se apoyó (90 px lógicos = puntería completa, con 8 px de zona muerta); con el teclado, ←/→ (o A/D) la mueven a 2 unidades por segundo mientras se mantienen. Cada carga nueva empieza con `aim = 0`.
    - **Trayectoria-guía:** mientras carga, se dibuja con puntos la parábola que seguiría el salto si se soltara ya (la calcula el motor con `predictArc`, la misma física). La guía muestra 18 puntos (0,9 s de vuelo) al principio y se acorta con la altura hasta un mínimo del 35 %.
    - **Carga anticipada:** si el jugador pulsa en el aire, la carga empieza a contar al aterrizar. Así se pueden encadenar saltos rápidos sin esperar.
    - **Sin control en el aire:** la parábola no se corrige en vuelo. En el suelo el personaje no camina; solo carga y salta.
    - **Gravedad y caída:** gravedad de 1800 px/s², velocidad de caída máxima de 1300 px/s.
    - **Bordes laterales conectados:** salir por un lado hace entrar por el otro (también la guía se dibuja dando la vuelta).
    - **Aterrizaje:** las plataformas solo frenan desde arriba (se atraviesan subiendo). El personaje aterriza si, bajando, sus pies cruzan la superficie de la plataforma en ese paso y su centro está a no más de `w/2 + 6` px del centro de la plataforma (distancia circular por los bordes conectados).
    - **Aterrizaje perfecto:** si el centro del personaje cae a 6 px o menos del centro de la plataforma, el aterrizaje es "PERFECTO".
    - **Combo:** un aterrizaje en una plataforma distinta y más alta que la anterior suma 1 al combo si el despegue anterior fue "rápido" (el personaje estuvo 0,7 s o menos en el suelo antes de soltar); si no fue rápido, el combo vuelve a 1. Aterrizar en la misma plataforma o en una más baja pone el combo a 0. El multiplicador es `m = clamp(combo, 1, 10)`.
    - **Puntuación:** `score = floor(maxAlt / 10) + bonus`. `maxAlt` es la mayor altitud de los pies alcanzada (1 punto cada 10 px; el HUD la muestra como metros, "ALTURA n m"). El bonus suma en cada aterrizaje: `25 × m` si es perfecto y `5 × (m − 1)` de combo (desde combo 2).
    - **Nivel:** `level = 1 + floor(maxAlt / 1000)`. Solo sirve para el HUD y para el `GameStats`; la dificultad depende de la altitud directamente.
    - **Pantalla que sube sola:** después del primer salto, la cámara sube por sí sola a `min(14 + base × 0,008, 80)` px/s (14 px/s al principio, unos 54 px/s a 5000 px, 80 px/s desde 8250 px). Además sigue al personaje: la base de la vista nunca queda más de 260 px por debajo de él. La cámara nunca baja.
    - **Zona de peligro:** los 60 px inferiores de la vista parpadean en magenta cuando el personaje está dentro.
    - **Una vida:** si el personaje queda por completo por debajo del borde inferior de la vista (por caer o porque la pantalla lo alcanza de pie), la partida termina: "GAME OVER".
    - **Tipos de plataforma** (se distinguen por forma, no solo por color, para la skin `retro`):

      | `kind` | Desde altitud | Comportamiento | Forma |
      | --- | --- | --- | --- |
      | `solid` | 0 | Fija. Ancho `max(56, 110 − alt / 100)` px. | Barra lisa |
      | `narrow` | 1000 | Fija, de 36 a 44 px. | Barra corta con remaches |
      | `boost` | 1000 | Fija; el siguiente salto desde ella tiene ×1,3 de velocidad vertical. | Barra con chevrones ▲ |
      | `moving` | 2500 | Oscila en horizontal (amplitud 40–90 px, 0,6–1,2 rad/s) y arrastra al personaje. | Barra con topes ◂ ▸ |
      | `crumble` | 4000 | Se rompe 0,6 s después de aterrizar en ella; el personaje cae. | Barra con grietas que se abren |
      | `ghost` | 6000 | Ciclo de 2 s: sólida 1,2 s y desaparece 0,8 s (con aviso de parpadeo en los últimos 0,3 s). | Contorno discontinuo |

    - **Generador de plataformas:** genera una "cadena principal" garantizada (cada plataforma alcanzable desde la anterior con un salto) y plataformas extra opcionales a su lado. Ver Modelo de datos.
    - **Minuto 1 contra minuto 4:** al principio, plataformas anchas y fijas, huecos de 60–130 px, guía completa y la pantalla casi quieta. Hacia el minuto 4 (unos 6000–8000 px), plataformas estrechas, móviles, que se rompen o que parpadean, huecos de hasta 240 px (el 71 % del salto máximo), guía al 40 % y la pantalla a 60–80 px/s.
  - **Controles:**
    - **Táctil (y ratón):** apoyar el dedo en cualquier parte del canvas empieza a cargar; arrastrar en horizontal apunta; levantar el dedo salta. Se juega en vertical con un pulgar. No hay botones virtuales sobre el canvas.
    - **Teclado:** mantener Espacio, ↑ o W carga; ←/→ o A/D apuntan mientras se carga; soltar la tecla de carga salta.
    - P y Escape pausan (son del contenedor). Las flechas y Espacio no desplazan la página; el canvas lleva `touch-action: none` para que el arrastre no desplace ni haga zoom.
    - Pausar cancela la carga en curso sin saltar.
  - **Canvas:** 420×640 lógicos, en vertical: HUD interno de 40 px arriba y vista de juego de 420×600. Capas (de atrás adelante): fondo con rejilla que se desplaza con parallax (0,5×), marcas de altura cada 100 m en el borde, plataformas, guía de trayectoria, personaje (con el anillo de carga alrededor), textos flotantes ("PERFECTO +75", "COMBO ×3"), banda de peligro inferior y HUD. Pantallas: `ready` ("MANTÉN · APUNTA · SUELTA" con una flecha que dibuja la parábola de ejemplo) y "GAME OVER" con "ALTURA n m". No hay pantalla de título ni de pausa propias: las pone `ArcadePlayer`.
  - **HUD interno:** "PUNTOS 000000" a la izquierda, "ALTURA n m" en el centro y "COMBO ×m" a la derecha (solo con combo ≥ 2), escalados con `hud-scale`. Muestra la misma puntuación y nivel que el `GameStats` notificado.
  - **Skins:** `classic` (por defecto), `neon` y `retro`, definidas como datos en `engine/skins.ts` (ver Modelo de datos). El render recibe la skin; `NeonAscentPlayer` usa `classic` mientras no exista el sistema de skins.
  - **Sonido:** pitidos sintetizados con WebAudio a partir de los `events` del motor: tono de carga que sube con `charge`, salto, aterrizaje, aterrizaje perfecto (dos notas), combo (nota más aguda cuanto mayor es el combo), plataforma que se rompe y caída final. Sin archivos de audio.
  - **Integración:**
    - ruta propia `/juegos/neon-ascent/jugar` y `neon-ascent` en `PLAYABLE_GAME_IDS`
    - `ArcadePlayer` con `arena` de 420×640
    - entrada nueva en `catalog.ts` con la categoría `PLATFORM` y una portada nueva `cover-ascent`
    - la categoría `PLATFORM` en `GameCategory` y en `CATS` (antes de `VERSUS`); el chip aparece solo porque ya hay un juego (`visibleCategories`).
  - **Tests del motor**, incluido el test de alcanzabilidad del generador.
- **Leaderboard:**
  - Migración `add_platform_category` que amplía el `check` de `games.category` con `PLATFORM`.
  - Migración `add_neon_ascent_game` con la fila de `games`: los mismos textos que el catálogo, `max_score` 1000000 y `sort_order` 5.
  - GUARDAR envía la puntuación y el nombre exactos por `submit_score`, y escribe `av_scores` y `av_player_name`.
  - Pestaña propia en el Salón de la Fama (top 12, la quinta, después de NEON SNAKE), top 10 en el Detalle y MEJOR GLOBAL real.
  - La tarjeta de la Biblioteca y ACTIVIDAD EN VIVO de la Home lo incluyen automáticamente.
  - Sin puntuaciones: "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA". Sin Supabase: filas simuladas y guardado solo local.

**Fuera de alcance (para specs futuros):**

- El sistema de skins y su selector en la UI (este spec solo define las 3 skins del juego como datos y usa `classic`).
- Enemigos, drones, orbes, power-ups o monedas (la variante B no los usa: el bonus sale solo de la precisión y los combos).
- Control en el aire, caminar sobre la plataforma, cancelar una carga sin saltar.
- Modos (reto diario, semilla compartida), logros y fantasmas de la mejor partida.
- Botón de silencio o volumen, vibración háptica.
- Antitrampas fuerte, aparte del `max_score`.

---

## Modelo de datos

### Juego

Constantes en `features/arcade/neon-ascent/engine/constants.ts`:

```ts
export const W = 420, H = 640, HUD_H = 40;
export const VIEW_H = H - HUD_H;                       // 600
export const PLAYER_W = 22, PLAYER_H = 26;
export const PLATFORM_H = 8;
export const GRAVITY = 1800;                           // px/s²
export const MAX_FALL = 1300;                          // px/s
export const V_MIN = 520, V_MAX = 1100;                // px/s, salto con carga 0 y 1
export const MIN_CHARGE = 0.08;
export const CHARGE_TIME = 0.8;                        // s de 0 a 1
export const VX_MAX = 260;                             // px/s con aim = ±1
export const AIM_DRAG = 90, AIM_DEADZONE = 8;          // px lógicos (táctil)
export const AIM_RATE = 2;                             // unidades/s (teclado)
export const BOOST_FACTOR = 1.3;
export const LAND_GRACE = 6;                           // px más allá del borde de la plataforma
export const PERFECT_R = 6;                            // px desde el centro
export const QUICK_TIME = 0.7;                         // s en el suelo para que el despegue sea "rápido"
export const MAX_MULT = 10;
export const PERFECT_POINTS = 25, COMBO_POINTS = 5;    // × m y × (m − 1)
export const PX_PER_POINT = 10, ALT_PER_LEVEL = 1000;
export const SCROLL_BASE = 14, SCROLL_PER_PX = 0.008, SCROLL_MAX = 80;   // px/s
export const CAM_FOLLOW = 260;                         // px entre la base de la vista y el personaje
export const DANGER_H = 60;
export const CRUMBLE_TIME = 0.6;                       // s
export const GHOST_CYCLE = 2, GHOST_ON = 1.2, GHOST_WARN = 0.3;          // s
export const GUIDE_DOTS = 18, GUIDE_STEP = 0.05, GUIDE_MIN = 0.35, GUIDE_FADE_ALT = 12000;
export const GAP_MIN = 60, GAP_MAX_START = 130, GAP_MAX_END = 240, GAP_GROWTH = 0.02; // px, px/px
export const REACH_SAFETY = 0.75;
export const BASE_PLATFORM_W = 160;
export const GEN_AHEAD = 200;                          // px por encima de la vista ya generados
export type PlatformKind = "solid" | "narrow" | "boost" | "moving" | "crumble" | "ghost";
```

Coordenadas: `x` horizontal de 0 a 420 (con vuelta por los bordes) y `alt` vertical hacia arriba, en px de mundo, con 0 en la superficie de la plataforma base. El render convierte `alt` a `y` de pantalla con la base de la cámara.

Estado y funciones en `engine/state.ts`:

```ts
export type AscentPhase = "ready" | "playing" | "gameover";

export type AscentInput = {
  hold: boolean;               // dedo apoyado o Espacio/↑/W mantenido
  aimTarget: number | null;    // −1..1 desde el arrastre del dedo; null si no hay dedo
  aimAxis: -1 | 0 | 1;         // ←/→ o A/D mantenidas
};

export type Platform = {
  id: number;
  kind: PlatformKind;
  x: number;                   // centro actual
  alt: number;                 // altitud de la superficie
  w: number;
  main: boolean;               // pertenece a la cadena principal garantizada
  baseX: number; amp: number; speed: number; phase: number;   // moving (amp 0 en el resto)
  crumbleT: number | null;     // s hasta romperse (crumble pisada)
  broken: boolean;
  ghostOffset: number;         // desfase del ciclo (ghost)
};

export type Player = {
  x: number; alt: number;      // centro horizontal y pies
  vx: number; vy: number;      // vy > 0 sube
  groundId: number | null;     // plataforma bajo los pies
  groundTime: number;          // s en el suelo desde el último aterrizaje
  charging: boolean; charge: number; aim: number;
  boosted: boolean;            // el próximo salto lleva BOOST_FACTOR
};

export type AscentEvent = "charge" | "jump" | "land" | "perfect" | "combo" | "crumble" | "fall";

export type AscentState = {
  phase: AscentPhase;
  clock: number;               // s acumulados (parpadeos y ghost)
  player: Player;
  platforms: Platform[];       // solo las que están en la vista o por encima
  nextId: number;
  camBase: number;             // altitud del borde inferior de la vista
  maxAlt: number; bonus: number; score: number; level: number;
  combo: number; bestCombo: number;
  lastLand: { id: number; alt: number } | null;
  lastTakeoffQuick: boolean;
  gen: { alt: number; x: number; lastKind: PlatformKind };     // última plataforma principal
  popups: { text: string; x: number; alt: number; t: number }[];
  events: AscentEvent[];       // sonidos de este paso
};

export function createAscentState(rng: () => number): AscentState;  // fase "ready", plataforma base y cadena generada
export function stepAscent(state: AscentState, input: AscentInput, dt: number, rng: () => number): AscentState;
export function ascentStats(state: AscentState): GameStats;          // { score, lives: 1 (0 en gameover), level }
export function jumpVelocity(charge: number, boosted: boolean): { vy: number };
export function predictArc(state: AscentState): { x: number; alt: number }[];   // puntos de la guía (vacío si no carga)
export function scrollSpeed(camBase: number): number;
export function guideFraction(maxAlt: number): number;
```

Funciones del generador en `engine/generator.ts`:

```ts
export function gapMax(alt: number): number;                 // min(GAP_MAX_START + alt × GAP_GROWTH, GAP_MAX_END)
export function reachX(gap: number): number;                 // alcance horizontal con carga 1 para subir `gap`
export function kindWeights(alt: number): Record<PlatformKind, number>;
export function platformWidth(kind: PlatformKind, alt: number, rng: () => number): number;
export function nextMainPlatform(prev: { alt: number; x: number; lastKind: PlatformKind }, id: number, rng: () => number): Platform;
export function extraPlatform(main: Platform, id: number, rng: () => number): Platform | null;
export function canReach(from: Platform, to: Platform): boolean;   // búsqueda exhaustiva con la física real (tests)
export function circularDx(a: number, b: number): number;          // diferencia en x con vuelta por los bordes, en [−210, 210]
```

Reglas:

- **Inicio:** `createAscentState` crea la plataforma base (`solid`, `x` 210, `alt` 0, ancho 160), el personaje de pie sobre ella con `aim` 0, `camBase` = −40 (la base se ve 40 px por encima del borde inferior), y genera la cadena hasta `camBase + VIEW_H + GEN_AHEAD`. Fase `ready`: la cámara no sube sola. El primer despegue pasa a `playing`.
- **Carga:** si `hold` y el personaje está en el suelo, `charging = true` y `charge = min(1, charge + dt / CHARGE_TIME)`; emite `"charge"` cada vez que `charge` cruza un múltiplo de 0,25 (el canvas sube el tono). Si `hold` en el aire, `charging = true` con `charge = 0` y no avanza hasta aterrizar (carga anticipada). La puntería: si `aimTarget !== null`, `aim = aimTarget`; si no, `aim = clamp(aim + aimAxis × AIM_RATE × dt, −1, 1)`. Al empezar una carga nueva, `aim = 0`.
- **Despegue:** cuando `hold` pasa a falso con `charging` y el personaje en el suelo: `vy = (V_MIN + max(charge, MIN_CHARGE) × (V_MAX − V_MIN)) × (boosted ? BOOST_FACTOR : 1)`, `vx = aim × VX_MAX`, `groundId = null`, `boosted = false`, `lastTakeoffQuick = groundTime ≤ QUICK_TIME`, `charging = false`, `charge = 0`; emite `"jump"`. Soltar en el aire sin haber aterrizado cancela la carga anticipada.
- **Vuelo:** `vy = max(vy − GRAVITY × dt, −MAX_FALL)`; `alt += vy × dt`; `x = (x + vx × dt) mod W`. Sin control en el aire.
- **Aterrizaje (barrido):** con `vy ≤ 0`, para cada plataforma sólida (no rota, y `ghost` solo en su fase activa), si `altAnterior ≥ p.alt ≥ altNueva` y `|circularDx(x, p.x)| ≤ p.w / 2 + LAND_GRACE`, el personaje aterriza en la más alta de las que cumplen: `alt = p.alt`, `vy = vx = 0`, `groundId = p.id`, `groundTime = 0`; emite `"land"`. El barrido evita atravesar plataformas con `dt` grande (hasta 65 px por paso a 1300 px/s).
- **Bonus del aterrizaje:**
  - si la plataforma es distinta de `lastLand` y más alta: `combo = lastTakeoffQuick ? combo + 1 : 1`; si no, `combo = 0`
  - `m = clamp(combo, 1, MAX_MULT)`
  - si `|circularDx(x, p.x)| ≤ PERFECT_R`: `bonus += PERFECT_POINTS × m`, popup "PERFECTO +n" y evento `"perfect"`
  - si `combo ≥ 2`: `bonus += COMBO_POINTS × (m − 1)`, popup "COMBO ×m" y evento `"combo"`
  - si `p.kind === "boost"`, `boosted = true`; si es `crumble` y `crumbleT === null`, `crumbleT = CRUMBLE_TIME`
  - `bestCombo = max(bestCombo, combo)` y `lastLand = { id, alt }`.
- **En el suelo:** `groundTime += dt`. Una `moving` actualiza su `x = baseX + amp × sin(speed × clock + phase)` (con vuelta) y el personaje se desplaza con ella la misma diferencia. Una `crumble` pisada resta `dt` a `crumbleT`; a 0 se rompe (`broken = true`, evento `"crumble"`) y el personaje pasa a caer con `vy = 0`. Una `ghost` que entra en su fase inactiva también deja caer al personaje.
- **Ghost:** activa si `(clock + ghostOffset) mod GHOST_CYCLE < GHOST_ON`; parpadea en el render los últimos `GHOST_WARN` s de la fase activa.
- **Altura y puntuación:** `maxAlt = max(maxAlt, player.alt)` (solo sube), `score = floor(maxAlt / PX_PER_POINT) + bonus`, `level = 1 + floor(maxAlt / ALT_PER_LEVEL)`.
- **Cámara:** en `playing`, `camBase = max(camBase + scrollSpeed(camBase) × dt, player.alt − CAM_FOLLOW)`, con `scrollSpeed(b) = min(SCROLL_BASE + max(b, 0) × SCROLL_PER_PX, SCROLL_MAX)`. Nunca baja.
- **Fin:** si `player.alt + PLAYER_H < camBase`, la fase pasa a `gameover` y se emite `"fall"`. Después de `gameover` el estado no cambia salvo `clock` y los popups.
- **Limpieza y generación:** se borran las plataformas con `alt < camBase − 40` y las rotas tras 0,4 s de animación; mientras `gen.alt < camBase + VIEW_H + GEN_AHEAD` se genera la siguiente plataforma principal (y, con probabilidad, una extra).
- **Guía:** `predictArc` simula la física del despegue con la carga y la puntería actuales (sin plataformas) y devuelve `round(GUIDE_DOTS × guideFraction(maxAlt))` puntos separados `GUIDE_STEP` s, con la `x` ya dada la vuelta; `guideFraction(a) = max(GUIDE_MIN, 1 − a / GUIDE_FADE_ALT)`.
- **Popups:** viven 0,8 s y suben 30 px.
- **Aleatoriedad:** solo el `rng` inyectado (`features/arcade/lib/rng.ts` en el canvas, con semilla en los tests).

### Generador (alcanzabilidad garantizada)

Riesgo clave del TODO: la siguiente plataforma tiene que ser siempre alcanzable. La cadena principal se construye así:

1. **Hueco vertical:** `gap = GAP_MIN + rng() × (gapMax(prev.alt) − GAP_MIN)`; `gapMax` va de 130 px a 240 px (desde 5500 px de altitud). El salto máximo sube `V_MAX² / (2 × GRAVITY)` ≈ 336 px, así que el hueco nunca pasa del 71 % del salto.
2. **Alcance horizontal:** con carga 1, el tiempo hasta volver a bajar a `gap` es `t = (V_MAX + √(V_MAX² − 2 × GRAVITY × gap)) / GRAVITY` y `reachX(gap) = VX_MAX × t` (por ejemplo, `reachX(240)` ≈ 239 px y `reachX(130)` ≈ 278 px). La plataforma nueva se coloca con `|circularDx| ≤ REACH_SAFETY × reachX(gap)`.
3. **Tipo:** por pesos según la altitud (suman 100):

   | Altitud | solid | narrow | boost | moving | crumble | ghost |
   | --- | --- | --- | --- | --- | --- | --- |
   | < 1000 | 100 | 0 | 0 | 0 | 0 | 0 |
   | 1000–2500 | 70 | 20 | 10 | 0 | 0 | 0 |
   | 2500–4000 | 45 | 20 | 10 | 25 | 0 | 0 |
   | 4000–6000 | 30 | 20 | 5 | 25 | 20 | 0 |
   | ≥ 6000 | 20 | 20 | 5 | 20 | 20 | 15 |

4. **Restricciones:**
   - una `moving` se coloca de modo que **los dos extremos** de su recorrido cumplan la regla 2 respecto a la anterior, y la siguiente se calcula desde el extremo más desfavorable
   - nunca dos `ghost` seguidas y una `ghost` nunca con `gap > 0,6 × 336`
   - una `crumble` nunca va seguida de otra `crumble` con `gap > 200` (hay 0,6 s para cargar y saltar: con carga anticipada basta)
   - nunca dos `boost` seguidas.
5. **Extras:** con probabilidad `0,35 − min(alt / 20000, 0,25)` se añade una plataforma extra (no principal) en la misma franja de altura, separada al menos 40 px en horizontal de la principal y de cualquier tipo permitido a esa altura. Las extras ofrecen rutas alternativas o trampas; no se garantiza que sean alcanzables.

`canReach(from, to)` (solo para los tests) prueba todas las combinaciones de `charge` de 0 a 1 en pasos de 0,02 y `aim` de −1 a 1 en pasos de 0,05 simulando `stepAscent` con `dt` 1/60, y devuelve `true` si alguna aterriza en `to`. Es independiente de la fórmula de `reachX`, así que comprueba la fórmula en lugar de repetirla.

### Skins

`engine/skins.ts` define las 3 skins como datos puros (sin DOM):

```ts
export type SkinId = "classic" | "neon" | "retro";
export type AscentSkin = {
  id: SkinId;
  bg: string; grid: string; gridAlpha: number;
  player: { body: string; visor: string; charge: string };
  platforms: Record<PlatformKind, { fill: string; edge: string }>;
  guide: { dot: string; shape: "circle" | "square"; size: number };
  danger: string; hudText: string; hudAccent: string; popup: string;
  glow: number;            // shadowBlur (0 = sin brillo)
  pixelSnap: number;       // 0 = sin ajuste; 2 = coordenadas redondeadas a 2 px
  scanlines: boolean;
  trail: boolean;          // estela del personaje en vuelo
};
export const SKINS: Record<SkinId, AscentSkin>;
export const DEFAULT_SKIN: SkinId = "classic";
```

| Skin | Aspecto |
| --- | --- |
| `classic` (por defecto) | Los tokens de `palette.ts` (fondo `--bg`, rejilla cian tenue). Plataformas planas por tipo: `solid` cian, `narrow` amarillo, `boost` blanco con chevrones, `moving` verde, `crumble` magenta con grietas, `ghost` contorno cian discontinuo. Personaje blanco con visor cian; guía de círculos blancos de 3 px. Sin brillo. |
| `neon` | Las mismas tonalidades con `shadowBlur` 14, degradados en las plataformas, estela magenta del personaje en vuelo, guía de círculos que brillan y laten con la carga, banda de peligro con degradado magenta. |
| `retro` | Monocromo de fósforo verde de 4 tonos (`#0f1f0f`, `#2f5f2f`, `#6fbf3f`, `#cfff8f`), sin brillo ni degradados, coordenadas ajustadas a 2 px, guía de cuadrados de 2×2, tramas de puntos para `crumble` y `ghost`, y líneas de barrido. Los tipos se reconocen por la forma (tabla de Mecánica). |

### Leaderboard

Migración 1, `supabase/migrations/<timestamp>_add_platform_category.sql` (el nombre del `check` es el que Postgres asignó en `create_games_and_scores`; se confirma con `\d public.games` antes de escribirla):

```sql
-- SPEC 10: new PLATFORM category for neon-ascent.
alter table public.games drop constraint games_category_check;
alter table public.games add constraint games_category_check
  check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS', 'PLATFORM'));
```

Migración 2, `supabase/migrations/<timestamp>_add_neon_ascent_game.sql`:

```sql
insert into public.games (id, title, short_description, long_description, category, cover, color, max_score, sort_order)
values (
  'neon-ascent',
  'NEON ASCENT',
  'Carga, apunta y salta hacia el cielo.',
  'Mantén pulsado para cargar el salto, apunta con el dedo y suelta. Cada plataforma es un aterrizaje de precisión: cae en el centro para encadenar combos, porque la pantalla sube sola y no espera a nadie.',
  'PLATFORM', 'cover-ascent', 'cyan', 1000000, 5
);
```

**`max_score` 1000000:** el juego no tiene final, así que no hay un techo exacto; se elige uno generoso, como en METEOR STORM y NEON SNAKE. Cálculo del ritmo máximo: la altura da como mucho unos 20 puntos/s (un buen jugador sube unos 200 px/s; la cadena tiene huecos de hasta 240 px) y cada aterrizaje da como mucho `25 × 10 + 5 × 9` = 295 puntos de bonus, a menos de un aterrizaje por segundo (carga + vuelo ≥ 0,6 s). El techo teórico ronda los 450 puntos/s: llegar a 1 000 000 exigiría más de 37 minutos seguidos de aterrizajes perfectos con combo 10 y sin fallar, mientras la pantalla sube a 80 px/s, frente a partidas reales de 2–6 minutos (entre 3 000 y 40 000 puntos). Cualquier valor mayor es trampa y `submit_score` lo rechaza.

**Lo que cambia en el código por la categoría nueva:**

- `features/games/model/game.ts`: `GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "PLATFORM" | "VERSUS"`.
- `features/games/data/catalog.ts`: `CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "PLATFORM", "VERSUS"]`.
- `shared/lib/supabase/database.types.ts` se regenera con `npm run db:types` (la columna es `text`, así que el tipo no cambia, pero se regenera igualmente tras las migraciones).

Las tablas `scores`, los permisos y `submit_score` ya existen (SPEC 06) y no se tocan.

### Convenciones

- `dt` en segundos, limitado a 0,05 por `use-game-loop`; el primer fotograma tras reanudar es `dt = 0`.
- Sin DOM, reloj ni `Math.random` en `engine/`; `skins.ts` solo tiene datos.
- **Teclado:** `useKeys` (`isDown`) para Espacio/↑/W (carga), ←/→ y A/D (puntería). P y Escape son del contenedor.
- **Táctil y ratón:** Pointer Events en el `<canvas>` (`pointerdown` con `setPointerCapture`, `pointermove`, `pointerup`, `pointercancel` = soltar sin saltar). Las coordenadas se convierten a lógicas con `getBoundingClientRect()`. Solo cuenta el primer puntero activo. El canvas lleva `touch-action: none` y `user-select: none`. En pausa se ignoran los punteros y se cancela la carga.
- **Sonido:** el `AudioContext` se crea con la primera pulsación (tecla o puntero), se cierra al desmontar y no suena nada en pausa.
- **Textos del canvas:** "PUNTOS", "ALTURA n m", "COMBO ×m", "MANTÉN · APUNTA · SUELTA", "PERFECTO +n", "GAME OVER", escalados con `hud-scale`.
- **Portada:** clase nueva `.cover-ascent` en `app/globals.css` (fondo degradado azul noche con plataformas escalonadas cian y una parábola de puntos), añadida junto a las demás `cover-*` con un comentario que explica que no viene del prototipo.

---

## Estructura de archivos

```
features/games/model/game.ts                   # + "PLATFORM" en GameCategory
features/games/data/catalog.ts                 # + neon-ascent ("NEON ASCENT", PLATFORM, cover-ascent, cyan); CATS con PLATFORM
features/games/lib/*.test.ts                   # catálogo con 5 juegos; chips TODOS, ARCADE, PUZZLE, SHOOTER, PLATFORM
features/arcade/playable.ts                    # + "neon-ascent"
app/globals.css                                # + .cover-ascent
app/juegos/neon-ascent/jugar/page.tsx          # <NeonAscentPlayer game={getGameById("neon-ascent")} />
features/arcade/neon-ascent/
  engine/constants.ts
  engine/generator.ts (+ generator.test.ts)    # cadena principal, extras, canReach
  engine/state.ts (+ state.test.ts)            # carga, salto, aterrizaje, combos, cámara, fin
  engine/skins.ts (+ skins.test.ts)            # classic, neon, retro
  engine/render.ts                             # fondo, plataformas, guía, personaje, popups, peligro, HUD, carteles
  components/NeonAscentCanvas.tsx              # bucle, teclado, punteros, WebAudio, onStats/onGameOver
  components/NeonAscentPlayer.tsx              # ArcadePlayer arena 420×640 + NeonAscentCanvas (skin classic)
supabase/migrations/<ts>_add_platform_category.sql
supabase/migrations/<ts>_add_neon_ascent_game.sql
docs/evidence/spec-10/                         # capturas revisadas + README
```

- `features/arcade/neon-ascent/` no importa nada de otro juego.
- No hacen falta archivos en `public/games/neon-ascent/`: todo se dibuja con primitivas del canvas.

---

## Plan de implementación

1. **Categoría, catálogo y ruta.** Test primero: `visibleCategories` devuelve TODOS, ARCADE, PUZZLE, SHOOTER y PLATFORM con los 5 juegos (VERSUS sigue oculta). Añadir `PLATFORM` a `GameCategory` y `CATS`, la entrada `neon-ascent` del catálogo, `.cover-ascent`, el id en `PLAYABLE_GAME_IDS` y la ruta con un canvas vacío. Prueba manual: el build lista `/juegos/neon-ascent/jugar` y la Biblioteca muestra el chip PLATFORM.
2. **Motor con test primero (`rng` con semilla).**
   - **Salto:** `jumpVelocity(0)` = 566,4 px/s (la carga 0 cuenta como 0,08), `jumpVelocity(0,5)` = 810, `jumpVelocity(1)` = 1100; con carga 1 y `aim` 0 desde la base, el ápice queda a 336 ± 2 px y el personaje vuelve a aterrizar en la base; con `boost`, 1430 px/s.
   - **Carga:** tras 0,4 s pulsado, `charge` = 0,5; tras 1 s, 1. Pulsar en el aire no carga hasta aterrizar; soltar en el aire cancela.
   - **Puntería:** con `aimTarget` 0,5, `vx` del salto = 130; con `aimAxis` 1 durante 0,25 s, `aim` = 0,5; cada carga nueva empieza en 0.
   - **Bordes:** `x` = −5 pasa a 415; `circularDx(5, 415)` = 10.
   - **Aterrizaje:** subiendo se atraviesa una plataforma; bajando se aterriza si el centro está a ≤ `w/2 + 6`; a `w/2 + 7` se cae de largo. Con `dt` 0,05 y caída a 1300 px/s no se atraviesa ninguna plataforma.
   - **Perfecto y combo:** aterrizar a 6 px del centro suma 25 (combo 1); tres saltos ascendentes con 0,5 s en el suelo y aterrizajes perfectos suman 25, 50 + 5 y 75 + 10 (total 165); esperar 0,8 s antes del tercero lo deja en combo 1 (+25); volver a la misma plataforma pone el combo a 0.
   - **Plataformas:** una `moving` arrastra al personaje la misma `dx`; una `crumble` se rompe 0,6 s después de aterrizar y el personaje cae; una `ghost` es sólida 1,2 s de cada 2 s; un salto desde `boost` sube con ×1,3.
   - **Cámara:** en `ready` no sube; tras el primer salto sube 14 px en 1 s desde la base 0; a `camBase` 5000 va a 54 px/s y a 10000, a 80; nunca baja.
   - **Puntuación:** `maxAlt` 1234 con bonus 0 da 123 puntos y nivel 2; caer no baja `maxAlt`.
   - **Fin:** el personaje por debajo de `camBase` pasa a `gameover` con evento `"fall"`; un personaje de pie en una plataforma que la cámara deja atrás también; después el estado no cambia salvo `clock`.
   - **Guía:** con `maxAlt` 0, `predictArc` devuelve 18 puntos; con 12000, 6; sin cargar, ninguno; los puntos dan la vuelta por los bordes.
   - **Generador:** para 200 semillas, generar la cadena hasta 20000 px de altitud y comprobar con `canReach` que cada plataforma principal es alcanzable desde la anterior (las `moving`, desde y hasta los dos extremos de su recorrido); los huecos están entre 60 y `gapMax`; no hay dos `ghost` ni dos `boost` seguidas; los pesos de cada franja suman 100 y no aparecen tipos antes de su altitud.
   - **Estadísticas:** `ascentStats` devuelve `{ score, lives: 1, level }` y `lives: 0` en `gameover`.
   - **Skins:** las 3 skins tienen colores para los 6 tipos de plataforma y `classic` es la por defecto.
3. **Render y componentes.**
   - Crear `render.ts`, `NeonAscentCanvas.tsx` y `NeonAscentPlayer.tsx`.
   - El canvas traduce punteros y teclas a `AscentInput`, reproduce `events` con WebAudio, notifica `onStats` solo cuando cambian score, lives o level y `onGameOver` una vez.
   - Prueba manual en móvil real (o emulación táctil a 390 px): se juega entero con un pulgar, el arrastre no desplaza la página y los dos HUD coinciden.
4. **Leaderboard.** Migraciones `add_platform_category` y `add_neon_ascent_game` (textos copiados de `catalog.ts`). Aplicarlas con `npx supabase db push --linked --yes`, ejecutar `npm run db:types` y revisar los asesores.
5. **Verificación con Playwright** del juego (teclado y táctil emulado con `hasTouch`) y del leaderboard, con capturas de las 3 skins revisadas y versionadas en `docs/evidence/spec-10/`. Borrar las filas de prueba de `scores` al terminar.
6. **Documentación.** Actualizar `CLAUDE.md` (Project state, Implemented games, rutas y categorías), `references/implemented-games/Implement Games.md` y marcar NEON ASCENT en `references/to-do/TODO.md`.

---

## Criterios de aceptación

**Juego:**

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores, y el build lista `/juegos/neon-ascent/jugar`.
- [ ] `features/arcade/neon-ascent/` no importa nada de otro juego.
- [ ] Al entrar se ve el personaje en la plataforma base y "MANTÉN · APUNTA · SUELTA"; nada se mueve hasta el primer salto.
- [ ] Mantener pulsado (dedo, ratón, Espacio, ↑ o W) carga con el anillo y el tono; arrastrar o ←/→ apuntan y la guía se actualiza en el momento; soltar salta siguiendo la guía.
- [ ] Se juega entero con un pulgar en vertical a 390 px, sin botones encima del canvas; el arrastre no desplaza ni hace zoom; las flechas y Espacio no desplazan la página.
- [ ] Las plataformas se atraviesan subiendo y frenan bajando; los bordes laterales conectan.
- [ ] Un aterrizaje en el centro muestra "PERFECTO +n" y suena; los saltos rápidos ascendentes muestran "COMBO ×m"; el HUD del canvas coincide con el del Reproductor (puntuación y nivel).
- [ ] Los 6 tipos de plataforma aparecen a su altitud y se comportan como en la tabla; ninguna partida de prueba encuentra una plataforma principal inalcanzable.
- [ ] Tras el primer salto la pantalla sube sola y acelera con la altura; la banda inferior parpadea cuando el personaje está en ella.
- [ ] Caer por debajo de la vista muestra "GAME OVER" con la altura y, 1,5 s después, el modal. FIN lo abre al instante.
- [ ] PAUSA, P y Escape congelan el juego y el sonido y cancelan la carga; al reanudar no hay saltos de posición.
- [ ] JUGAR DE NUEVO empieza en la base con 0 puntos, nivel 01 y fase `ready`.
- [ ] Las 3 skins (`classic`, `neon`, `retro`) se dibujan bien (comprobado cambiando `DEFAULT_SKIN` en local) y en `retro` los tipos de plataforma se distinguen por la forma.
- [ ] Hay un solo bucle de animación, también al salir y volver; el canvas cabe a 1440×900 y 1280×720 y se lee a 390 px; sin errores de consola ni marcas registradas.

**Leaderboard:**

- [ ] El `check` de `games.category` acepta `PLATFORM`, y `games` tiene la fila `neon-ascent` con los textos de `catalog.ts`, `max_score` 1000000 y `sort_order` 5.
- [ ] GUARDAR crea en `scores` una fila con `game_id` `neon-ascent`, el nombre y la puntuación exactos y `user_id` `null`. `submit_score` rechaza 1000001 y un segundo envío antes de 10 s.
- [ ] El Salón muestra las pestañas de los 5 juegos, con NEON ASCENT la última; el Detalle muestra el top 10 y MEJOR GLOBAL igual al #01, y la tarjeta de la Biblioteca el mismo valor.
- [ ] La Biblioteca muestra el chip PLATFORM y filtrar por él muestra solo NEON ASCENT.
- [ ] Sin puntuaciones aparece "SÉ EL PRIMERO EN ENTRAR EN LA SALA DE LA FAMA"; sin Supabase, filas simuladas y guardado local.
- [ ] Los asesores de Supabase no muestran avisos nuevos, aparte del de `submit_score`, que es intencionado.

---

## Decisiones

- **Sí:** id `neon-ascent` y título "NEON ASCENT", el del TODO. Es un nombre original, sin marcas.
- **Sí:** categoría nueva `PLATFORM`, con su propia migración (`add_platform_category`) separada de la fila del juego, para que la ampliación del `check` quede clara en el historial.
- **Sí:** salto cargado sin salto automático (ángulo B). Cada salto es una decisión de fuerza y dirección; la habilidad está en la precisión, no en los reflejos de esquivar.
- **Sí:** trayectoria-guía calculada por el motor con la misma física. Hace el juego comprensible en 10 s; la dificultad la acorta con la altura en lugar de quitarla de golpe.
- **Sí:** plataformas de aterrizaje de un solo sentido (se atraviesan subiendo). Sin esto, los techos bloquearían los saltos verticales y el generador sería mucho más complejo.
- **Sí:** bordes laterales conectados, como en el TODO; la guía da la vuelta y permite tiros "por el otro lado". Sin paredes, para no solaparse con la variante C (pozo con salto de pared).
- **No:** control en el aire ni caminar en el suelo. Romperían la precisión del tiro y el sentido de la guía.
- **Sí:** carga anticipada en el aire. Hace posibles los combos rápidos sin depender de pulsar en el fotograma exacto del aterrizaje.
- **Sí:** pantalla que sube sola con la altura (límite de tiempo suave) en vez de un cronómetro. No se puede acampar y la presión crece de forma continua.
- **Sí:** una vida, como en el TODO. `GameStats.lives` es 1 mientras se juega y 0 en `gameover` (en lugar de `null`) para que el HUD del Reproductor muestre que hay una sola vida.
- **No:** orbes, drones ni enemigos. La variante B mide la precisión: el bonus solo sale de aterrizajes perfectos y combos. Así no se solapa con la variante A.
- **Sí:** generador con cadena principal garantizada (`REACH_SAFETY` 0,75 y huecos ≤ 71 % del salto máximo) y tests que lo comprueban con una búsqueda exhaustiva sobre la física real, no con la misma fórmula.
- **Sí:** `max_score` 1000000, un techo generoso (más de 37 minutos de juego perfecto) que rechaza valores absurdos.
- **Sí:** `sort_order` 5, después de NEON SNAKE.
- **Sí:** las 3 skins como datos en el propio juego, con `classic` por defecto. El selector espera al spec del sistema de skins; así este juego ya cumple el mínimo de 3 skins que revisa `skin-designer`.
- **Sí:** portada nueva `.cover-ascent`. Ninguna `cover-*` del prototipo representa un juego de plataformas; se añade con un comentario porque el resto de `globals.css` es una copia literal del prototipo.
- **Sí:** color `cyan` (el del tipo de plataforma base y la guía).
- **Sí:** sonidos con WebAudio a partir de `events`, sin archivos; el motor sigue siendo puro.
- **Sí:** juego y leaderboard en un solo spec, como exige la skill `arcade-game-spec`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El generador deja una plataforma principal inalcanzable (sobre todo `moving`, `ghost` o `crumble`). | Huecos ≤ 240 px (71 % del salto), `REACH_SAFETY` 0,75, las `moving` comprobadas en sus dos extremos, reglas para `ghost`/`crumble`, y test de 200 semillas hasta 20000 px con `canReach` sobre la física real. |
| Con `dt` grande el personaje atraviesa una plataforma. | Aterrizaje por barrido (cruce de la superficie entre la altitud anterior y la nueva), no por solapamiento; test con `dt` 0,05 y caída máxima. |
| El dedo tapa al personaje o la guía en móvil. | Se puede apoyar el dedo en cualquier parte del canvas (por ejemplo, abajo) y la puntería sale del arrastre relativo, no de la posición; la guía se dibuja encima del personaje. |
| El arrastre desplaza la página, hace zoom o dispara gestos del navegador. | `touch-action: none` y `user-select: none` en el canvas, `setPointerCapture` y `pointercancel` tratado como soltar sin saltar. |
| La pausa llega a mitad de una carga y al reanudar salta solo. | Pausar cancela la carga; al reanudar hay que volver a pulsar. |
| La pantalla que sube resulta demasiado dura o demasiado blanda. | Constantes (`SCROLL_*`, `CAM_FOLLOW`) centralizadas en `constants.ts`; se afinan jugando, sin tocar la lógica. |
| Los combos y perfectos inflan la puntuación respecto a la altura. | Multiplicador limitado a 10 y como mucho 295 puntos por aterrizaje; la altura sigue siendo la base del score. |
| `max_score` arbitrario deja pasar puntuaciones infladas por debajo del techo. | La misma defensa que en los otros juegos; el antitrampas fuerte queda fuera de alcance. |
| El nombre del `check` de `games.category` no es `games_category_check`. | Comprobarlo con `\d public.games` antes de escribir la migración. |
| El navegador bloquea WebAudio antes de la primera interacción. | El `AudioContext` se crea en la primera pulsación, que es también la primera carga. |

---

## Lo que **no** entra en este spec

- El sistema de skins y su selector en la UI.
- Enemigos, drones, orbes, power-ups y monedas.
- Control en el aire, caminar y cancelar una carga.
- Modos, reto diario, logros y fantasmas.
- Silencio, volumen y vibración.
- Antitrampas fuerte.

Cada uno de estos puntos, si llega, irá en su propio spec.

---

## Preguntas abiertas

1. **Variante:** ¿se elige esta variante B (salto cargado) frente a A (salto automático) y C (pozo con paredes)? Si se elige, el archivo pasa a `specs/10-neon-ascent-game.md`.
2. **Vidas en el HUD:** ¿`lives` 1 → 0 (propuesto) o `null` (sin indicador de vidas en el Reproductor)?
3. **Cancelar la carga:** ¿añadir un gesto para cancelar (deslizar hacia abajo más de 100 px) o mantener que soltar siempre salta?
4. **Skins antes del sistema:** ¿basta con `classic` por defecto y las otras dos solo como datos, o se quiere un selector provisional (por ejemplo, `?skin=neon`) hasta el spec del sistema de skins?
5. **Dificultad:** ¿está bien que la guía se acorte con la altura (hasta el 35 %) o se prefiere guía completa siempre y meter la dificultad solo en plataformas y velocidad de la pantalla?
6. **Color y portada:** ¿`cyan` y una `.cover-ascent` nueva, o reutilizar otro color para distinguirlo de BRICK BREAKER?
7. **Orden de los chips:** ¿PLATFORM antes de VERSUS (propuesto) o al final?
