# NEON ASCENT: skins `classic`, `neon` y `retro`

Diseño visual de las tres skins de `neon-ascent` (SPEC 10, `specs/10-neon-ascent-game.md`, en Borrador). Afina la tabla de la sección **Skins (`engine/skins.ts`)** del spec: mantiene su forma (datos puros, `glow`, `trail`, `pixel`) y corrige los puntos donde dos elementos compartían color o donde un peligro solo se distinguía por el tono.

- `preview.html` dibuja la misma escena congelada (479 m, nivel 5) con las tres skins, en tres canvas de 420×640. Ábrelo con doble clic; no necesita servidor. Tiene controles para ver el cartel de nivel y el GAME OVER, simular protanopía, deuteranopía, tritanopía o escala de grises, encender el marco CRT del portal, verlo al tamaño de un móvil (330 px) y animar el ciclo eléctrico. El estado también se puede fijar en la URL, por ejemplo `preview.html#state=over&vision=v-deutan&mobile=1`.
- Todo es original: un pozo, una chispa en rombo, rayos en zigzag y una marea. No usa arte ni nombres de otros juegos.

Las skins son solo visuales: no tocan hitboxes, velocidades, reglas, puntuación ni el leaderboard. El sprite retro de la chispa mide 16×24 en pantalla, pero la hitbox sigue siendo 16×22.

---

## 1. Idea común: cada cosa se reconoce por su forma

En las tres skins, cada elemento tiene una **forma o trama propia**. El color solo la refuerza, así que el juego se puede jugar en escala de grises (compruébalo en la vista previa).

| Elemento | Forma que no cambia entre skins | Qué indica |
|---|---|---|
| Pared `normal` | superficie llena y cara interior continua | aquí te puedes agarrar |
| Pared `slick` (helada) | el tramo más claro de la pared, con rayas diagonales a 45° | resbala: te deslizas rápido |
| Pared `void` (hueco) | tramo vacío, solo un contorno discontinuo o de puntos | no hay pared: rebotas |
| Pared `shock` | rayo en zigzag dentro de la pared. Apagada: fino. Aviso: discontinuo. Encendida: grueso, con chispas hacia el pozo | electricidad: espera o rebota |
| Repisa | barra horizontal de 36×8 con escuadra debajo | puedes parar sin deslizarte |
| Chispa (jugador) | rombo con núcleo y contorno oscuro de 2 px | eres tú |
| Dron | círculo con aspas en X que giran (retro: aro de bloques con cuatro puntas) | mata al tocarlo |
| Orbe | círculo pequeño con brillo (retro: cruz de 3×3 bloques) | +50 puntos |
| Marea | banda con borde ondulado (retro: trama de tablero con cresta escalonada) | mata al tocarla |

**Lenguaje de color en `classic` y `neon`:** cian = se agarra (paredes y repisas); magenta = te mata (marea, drones y la cara de un tramo eléctrico encendido); amarillo = electricidad y puntos (con formas distintas: zigzag y círculo); verde = solo la chispa. Por eso, respecto al borrador del spec, las **repisas pasan de verde a cian** y la **estela de `neon` pasa de magenta a verde**: el verde queda para la figura y el magenta, para el peligro.

**Elemento clave:** la chispa y el tipo del siguiente tramo de la pared contraria. La chispa es el objeto más luminoso de su zona en las tres skins y siempre lleva contorno oscuro, para que no se pierda contra la pared helada (que es casi igual de clara) ni contra la marea.

---

## 2. Paletas

### `classic` (por defecto): tokens del portal

Sale de `ArcadePalette` (`features/arcade/lib/palette.ts`, que lee `:root` tras montar). La única excepción es `--bg-3`, que `ArcadePalette` no incluye: se usa su valor literal `#15151f` (ver la nota de datos en la sección 5).

| Rol | Valor | Token |
|---|---|---|
| Fondo del pozo | `#0a0a0f` | `--bg` |
| Relleno de pared | `#15151f` | `--bg-3` |
| Cara agarrable, repisas, NV | `#00f5ff` | `--cyan` |
| Peligro (marea, dron, eléctrico encendido) | `#ff006e` | `--magenta` |
| Rayo, orbes, metros, cadena | `#f5ff00` | `--yellow` |
| Chispa | `#00ff88` | `--green` |
| Pared helada, núcleo de la chispa, valores del HUD | `#e6e9ff` | `--ink` |
| Hueco, rayo apagado, etiquetas del HUD | `#8a8fb5` | `--ink-dim` |
| Líneas de altura | `rgba(0,245,255,0.18)` | `--line` |
| Relleno de pared eléctrica encendida | `#2a0016` | (magenta muy oscuro, derivado) |

### `neon`: tubos de luz

| Rol | Valor |
|---|---|
| Fondo (degradado vertical) | `#14052c` arriba → `#07020f` abajo |
| Rejilla en túnel | `rgba(0,245,255,0.10)` |
| Relleno de pared | `#0b0418` |
| Tubo agarrable | `#00f5ff` (`--cyan`) + tubo interior `rgba(0,245,255,0.45)` |
| Helada | `#d8fbff`, destellos `#ffffff` |
| Peligro | `#ff006e` (`--magenta`) |
| Rayo apagado | `#9d6bff` (violeta) |
| Rayo encendido, orbes | `#f5ff00` (`--yellow`), núcleo `#ffffff` |
| Chispa | `#ffffff` con brillo y estela `#00ff88` (`--green`) |
| Etiquetas del HUD | `#b9a8ff` |

### `retro`: paleta «Fósforo de pozo» (4 tonos, sin brillo)

| Tono | Valor | Uso |
|---|---|---|
| F0 | `#031a09` | fondo, llagas de ladrillo, contorno de la chispa, hueco, relleno eléctrico |
| F1 | `#0b4a1d` | ladrillo, rayas de la helada, marcas de altura, sombra dura de los carteles |
| F2 | `#2fa84f` | cara de pared, rayo apagado, borde del hueco, repisa, trama de la marea, etiquetas del HUD |
| F3 | `#b6f5a0` | chispa, helada, rayo en aviso o encendido, orbe, dron, cresta de la marea, valores del HUD, carteles |

Se dibuja con `imageSmoothingEnabled = false` y rejilla de 4 px (`pixel: 4`). Las posiciones de dibujo y el desplazamiento de la cámara se redondean a múltiplos de 4, pero el motor no se redondea. No hay `shadowBlur`, degradados ni transparencias, salvo las scanlines y el velo del GAME OVER.

### Contraste medido (WCAG, sobre el fondo de cada skin)

| Pareja | classic | neon | retro |
|---|---|---|---|
| Chispa / fondo | 14.7 | 20.5 | 14.3 |
| Cara agarrable / fondo | 14.6 (cian) | 14.6 (cian) | 5.9 (F2) |
| Peligro (marea, dron) / fondo | 5.2 (magenta) | 5.4 (magenta) | 14.3 (F3) |
| Rayo apagado / fondo | 6.3 | 5.7 | 5.9 |
| Hueco (contorno) / fondo | 6.3 | 5.4 | 5.9 |
| HUD: etiquetas | 6.3 | 9.9 | 5.9 |
| HUD: valores | 16.4 | 20.5 | 14.3 |

Todo supera 3:1 para elementos y 4.5:1 para el texto del HUD. Hay tres parejas con poco contraste entre sí y se resuelven con forma o contorno, no con color:

- chispa contra pared helada (1.1 en `classic` y `neon`, mismo F3 en `retro`): la chispa lleva contorno de fondo de 2 px (un bloque F0 en retro) y la helada lleva rayas;
- chispa contra marea (2.9 en `classic`): mismo contorno oscuro;
- F1 contra F0 (1.7): F1 solo se usa como textura, nunca como borde de un elemento.

---

## 3. Elemento × skin

| Elemento | `classic` | `neon` | `retro` |
|---|---|---|---|
| **Fondo / pozo** | `--bg` liso; línea `--line` de 1 px cada 10 m y etiqueta «450 m» (`--ink-dim`, 8 px) cada 50 m | degradado `#14052c`→`#07020f`; rejilla en túnel: verticales que convergen en un punto de fuga sobre la pantalla y horizontales cada 40 px a media velocidad de cámara (parallax 0.5) | F0 liso; marca de 8×4 F1 en las dos caras cada 10 m |
| **Pared `normal`** | relleno `--bg-3`; cara de 3 px `--cyan`; costura `rgba(0,245,255,.10)` entre tramos | relleno `#0b0418`; tubo exterior de 2 px cian con `glow` 14 y tubo interior de 1 px a 9 px de la cara | ladrillos de 20×16 en F1 con llagas de F0; columna de 4 px en F2 en la cara |
| **Pared `slick`** | relleno `--ink`; rayas diagonales de 3 px en `--bg-3` cada 12 px; cara `--ink` | relleno oscuro; rayas `rgba(216,251,255,.35)`; tubo `#d8fbff` con glow; 3 destellos blancos que **bajan** por la cara (resbala) | relleno F3 con escalera diagonal de bloques F1 (1 de cada 4) |
| **Pared `void`** | relleno `#000`; contorno discontinuo `--ink-dim` (6/6) y sin cara cian | sin tubo; contorno discontinuo magenta que pulsa entre 65 % y 100 % de opacidad | F0 con un contorno de puntos F2 de 4×4 cada 12 px |
| **`shock` apagada** | relleno `--bg-3`; zigzag fino de 2 px en `--ink-dim`; cara `--ink-dim` (no cian) | zigzag violeta `#9d6bff` de 2 px, sin glow; cara violeta | F0 liso (sin ladrillos); zigzag en escalera de 4 px en F2; cara F2 |
| **`shock` aviso** (0,4 s) | zigzag `--yellow` **discontinuo** (5/4) y cara amarilla discontinua (4/4) | igual, con `glow` 6 | zigzag F3 de 4 px; cara de puntos F3 |
| **`shock` encendida** (0,6 s) | relleno `#2a0016`; zigzag de 4 px en `--yellow`; cara de 3 px en `--magenta`; 3 chispas quebradas de 9 a 14 px hacia el pozo | igual, con núcleo blanco de 1,5 px, `glow` 20 en el rayo y 16 en la cara | zigzag de 8 px en F3; cara F3; 3 barras de chispa de 4 a 8 px hacia el pozo |
| **Repisa** | barra de 36×8 en `--cyan` y escuadra `--bg-3` con borde cian | barra de contorno cian (2 px) con `glow` 10 | barra F2 con mitad superior F3; escuadra de 2 bloques F2 |
| **Chispa** | rombo 16×22 `--green`, núcleo `--ink` de 6×9 y contorno `--bg` de 2 px | rombo blanco, núcleo verde, `glow` 16 verde y estela de 8 rombos verdes que se encogen (`trail`) | sprite de 4×6 bloques F3 con núcleo 2×2 F2 y contorno de un bloque F0 |
| **Cadena «×N»** | `--yellow`, 10 px, junto a la chispa | amarillo con `glow` 8 | F3 con sombra dura F1 de 2 px |
| **Marea láser** | `rgba(255,0,110,.55)` con franjas oscuras cada 6 px; borde ondulado de 3 px `--magenta` y cresta de 1 px `--ink` | degradado `rgba(255,0,110,.85)`→`rgba(60,0,30,.95)`; borde con `glow` 24 y cresta `#ffd1e4` | tablero de 4 px F2/F0 (50 %) en los primeros 16 px y 75 % debajo; cresta escalonada F3 |
| **Dron** | círculo r 9 `--magenta`, aspas en X de 2 px en `--ink` que giran y buje `--bg` | igual, con `glow` 12 y 3 fantasmas detrás según `vx` | aro de 5×5 bloques F3 con buje F0 y cuatro puntas en diagonal |
| **Orbe** | círculo r 7 `--yellow` con brillo `--ink` arriba a la izquierda | amarillo, núcleo blanco, `glow` 12 y halo que late (r 11–17) | cruz de 3×3 bloques que alterna F3/F2 a 2 Hz |
| **HUD (36 px)** | banda `rgba(10,10,15,.92)`, filete `--line`; «PUNTOS» `--ink-dim`, valor `--ink`, metros `--yellow`, «NV» `--cyan`; `--pixel` 10 px | banda `rgba(7,2,15,.9)`, filete cian; etiqueta `#b9a8ff`, valor blanco; `glow` 8 en los textos (se cachea) | banda F0, filete de 4 px F2; etiqueta F2, valores F3; sin sombra |
| **Carteles** («¡SUBE!», «NIVEL N») | `--cyan` 20 px, subtítulo `--ink` 8 px | cian con `glow` 16 | F3 con sombra dura F1 de 4 px |
| **GAME OVER** | velo `rgba(10,10,15,.72)`; «GAME OVER» `--magenta` 26 px; causa `--ink` 9 px | velo violeta; magenta con `glow` 20; causa cian | velo `rgba(3,26,9,.82)`; F3 con sombra F1; causa F2 |
| **Scanlines** | no (las pone el `.crt-screen::after` del portal) | no | sí: línea de 1 px `rgba(0,0,0,.28)` cada 4 px, alineada con la rejilla, sobre la del CRT |

La fuente de todo el texto del canvas es `--pixel` (Press Start 2P), escalada con `hud-scale` como en los demás juegos.

---

## 4. Efectos, rendimiento y móvil

**Presupuesto del glow en `neon`** (objetivo: 60 fps en un móvil de gama media):

- Las paredes se pintan **una vez** al montar en sprites auxiliares de 40×80 (más un margen de 24 px para el glow): `normal`, `slick` (sin destellos), `void`, `shock` apagada, aviso y encendida, por cada lado. Son 12 `canvas` y luego cada tramo es un `drawImage`. Los destellos de la helada y el pulso del hueco se pintan encima sin `shadowBlur`.
- La rejilla del túnel se pinta una vez en un canvas de 420×680 y se desplaza.
- `shadowBlur` en vivo solo en la chispa, los orbes visibles (como mucho unos 3), los drones (como mucho 2) y la cresta de la marea. Los textos del HUD se cachean en un canvas y solo se redibujan cuando cambia `GameStats`.
- En móvil (`matchMedia("(pointer: coarse)")`) el glow se multiplica por 0,5 (`glowMobile`).
- La estela es estado **solo del render**: un búfer circular de 8 posiciones en un `ref` del canvas, que se vacía con `runId`. No entra en `AscentState`, así que los tests del motor no cambian.

**`retro`:** la trama de la marea, los ladrillos y las scanlines son `createPattern` de una tesela creada al montar (8×8, 40×32 y 1×4). Se alinean con la altitud mediante `setTransform` con el desplazamiento de cámara redondeado a 4 px.

**Parpadeo y seguridad:** el borrador decía que el aviso eléctrico «parpadea», pero en 0,4 s eso supera los 3 destellos por segundo. Se sustituye por el zigzag **discontinuo**, que es estático, más el cambio de grosor al encenderse. El ciclo completo (1,8 s) y el orbe retro (2 Hz) quedan por debajo de 3 Hz. Con `prefers-reduced-motion` no hay destellos en la helada, el hueco no pulsa, el halo de los orbes no late, las aspas no giran y la estela es de 3 rombos.

**Móvil (390 px):** el canvas se ve a unos 330–350 px de ancho, un 80 % de su tamaño. Por eso los trazos de información miden al menos 2 px lógicos, las tramas tienen un periodo de al menos 8 px y la amplitud del zigzag es de 8 a 10 px, para que sobrevivan a la reducción (compruébalo con «Tamaño móvil» en la vista previa). El HUD crece con `hud-scale`.

**Portada y Biblioteca:** las skins no cambian `.cover-ascent` ni la miniatura, que siguen la identidad del portal (cercana a `classic`). Si el sistema global de skins quiere mostrar la skin activa en el Detalle, será con una etiqueta y no con otra portada.

---

## 5. Forma de datos (`engine/skins.ts`)

Datos puros, sin DOM. Solo importa el **tipo** `ArcadePalette` del helper compartido, nunca otro juego. Usa los nombres del spec (`AscentSkinId`, `ASCENT_SKINS`). Como `classic` y `neon` siguen los tokens leídos tras montar, se exporta además `resolveAscentSkin(id, palette)`. `ASCENT_SKINS` contiene las tres skins resueltas con `DEFAULT_ARCADE_PALETTE`, para los tests y el primer frame.

```ts
import type { ArcadePalette } from "@/features/arcade/lib/palette";
import { DEFAULT_ARCADE_PALETTE } from "@/features/arcade/lib/palette";

export type AscentSkinId = "classic" | "neon" | "retro";
export const ASCENT_SKIN_IDS: readonly AscentSkinId[] = ["classic", "neon", "retro"];
export const isAscentSkinId = (v: unknown): v is AscentSkinId =>
  typeof v === "string" && (ASCENT_SKIN_IDS as readonly string[]).includes(v);

export type AscentSkin = {
  id: AscentSkinId;
  // opciones de dibujo (las tres del spec + las que necesita el render)
  glow: number;             // shadowBlur base; 0 = sin brillo
  glowMobile: number;       // factor en pointer: coarse (0.5 en neon)
  trail: boolean;           // estela de la chispa y fantasmas del dron
  pixel: number;            // rejilla de dibujo; 0 = sin ajuste
  scanlines: boolean;       // scanlines propias en el canvas (además del CRT)
  backdrop: "altitude" | "tunnel" | "ticks";
  shaft:  { bg: string; bgTop?: string; line: string; label: string };
  wall:   { fill: string; edge: string; inner?: string; mortar?: string };
  slick:  { fill: string; stripe: string; edge: string; glint?: string };
  void:   { fill: string; edge: string; edgeStyle: "dashed" | "dotted" };
  shock:  { offFill: string; offBolt: string; offEdge: string; warnBolt: string;
            onFill: string; onBolt: string; onEdge: string; spark: string };
  ledge:  { fill: string; edge?: string; top?: string; bracket?: string };
  player: { body: string; core: string; outline: string; trail?: string; glow?: string };
  chain: string;
  tide:   { fill: string; fillBottom?: string; edge: string; crest: string; dither?: string };
  orb:    { fill: string; core: string; halo?: string; blink?: string };
  drone:  { fill: string; blade: string; hub: string };
  hud:    { bg: string; rule: string; label: string; value: string; meters: string; level: string };
  banner: { title: string; text: string; overlay: string; over: string; cause: string; shadow?: string };
};

const BG3 = "#15151f"; // --bg-3: ArcadePalette no lo incluye todavía

function classicSkin(p: ArcadePalette): AscentSkin {
  return {
    id: "classic", glow: 0, glowMobile: 1, trail: false, pixel: 0, scanlines: false, backdrop: "altitude",
    shaft:  { bg: p.bg, line: p.line, label: p.inkDim },
    wall:   { fill: BG3, edge: p.cyan },
    slick:  { fill: p.ink, stripe: BG3, edge: p.ink },
    void:   { fill: "#000000", edge: p.inkDim, edgeStyle: "dashed" },
    shock:  { offFill: BG3, offBolt: p.inkDim, offEdge: p.inkDim, warnBolt: p.yellow,
              onFill: "#2a0016", onBolt: p.yellow, onEdge: p.magenta, spark: p.yellow },
    ledge:  { fill: p.cyan, bracket: BG3 },
    player: { body: p.green, core: p.ink, outline: p.bg },
    chain: p.yellow,
    tide:   { fill: "rgba(255,0,110,0.55)", edge: p.magenta, crest: p.ink },
    orb:    { fill: p.yellow, core: p.ink },
    drone:  { fill: p.magenta, blade: p.ink, hub: p.bg },
    hud:    { bg: "rgba(10,10,15,0.92)", rule: p.line, label: p.inkDim, value: p.ink, meters: p.yellow, level: p.cyan },
    banner: { title: p.cyan, text: p.ink, overlay: "rgba(10,10,15,0.72)", over: p.magenta, cause: p.ink },
  };
}

function neonSkin(p: ArcadePalette): AscentSkin {
  return {
    id: "neon", glow: 14, glowMobile: 0.5, trail: true, pixel: 0, scanlines: false, backdrop: "tunnel",
    shaft:  { bg: "#07020f", bgTop: "#14052c", line: "rgba(0,245,255,0.10)", label: "rgba(0,245,255,0.35)" },
    wall:   { fill: "#0b0418", edge: p.cyan, inner: "rgba(0,245,255,0.45)" },
    slick:  { fill: "#0b0418", stripe: "rgba(216,251,255,0.35)", edge: "#d8fbff", glint: "#ffffff" },
    void:   { fill: "#07020f", edge: p.magenta, edgeStyle: "dashed" },
    shock:  { offFill: "#0b0418", offBolt: "#9d6bff", offEdge: "#9d6bff", warnBolt: p.yellow,
              onFill: "#1a0420", onBolt: p.yellow, onEdge: p.magenta, spark: "#ffffff" },
    ledge:  { fill: "#0b0418", edge: p.cyan },
    player: { body: "#ffffff", core: p.green, outline: "#07020f", trail: p.green, glow: p.green },
    chain: p.yellow,
    tide:   { fill: "rgba(255,0,110,0.85)", fillBottom: "rgba(60,0,30,0.95)", edge: p.magenta, crest: "#ffd1e4" },
    orb:    { fill: p.yellow, core: "#ffffff", halo: "rgba(245,255,0,0.25)" },
    drone:  { fill: p.magenta, blade: "#ffd1e4", hub: "#07020f" },
    hud:    { bg: "rgba(7,2,15,0.9)", rule: p.cyan, label: "#b9a8ff", value: "#ffffff", meters: p.yellow, level: p.cyan },
    banner: { title: p.cyan, text: "#ffffff", overlay: "rgba(7,2,15,0.72)", over: p.magenta, cause: p.cyan },
  };
}

/** Paleta «Fósforo de pozo»: 4 tonos fijos, independiente de los tokens. */
const F0 = "#031a09", F1 = "#0b4a1d", F2 = "#2fa84f", F3 = "#b6f5a0";
const RETRO: AscentSkin = {
  id: "retro", glow: 0, glowMobile: 1, trail: false, pixel: 4, scanlines: true, backdrop: "ticks",
  shaft:  { bg: F0, line: F1, label: F1 },
  wall:   { fill: F1, edge: F2, mortar: F0 },
  slick:  { fill: F3, stripe: F1, edge: F3 },
  void:   { fill: F0, edge: F2, edgeStyle: "dotted" },
  shock:  { offFill: F0, offBolt: F2, offEdge: F2, warnBolt: F3, onFill: F0, onBolt: F3, onEdge: F3, spark: F3 },
  ledge:  { fill: F2, top: F3 },
  player: { body: F3, core: F2, outline: F0 },
  chain: F3,
  tide:   { fill: F0, dither: F2, edge: F3, crest: F3 },
  orb:    { fill: F3, core: F3, blink: F2 },
  drone:  { fill: F3, blade: F3, hub: F0 },
  hud:    { bg: F0, rule: F2, label: F2, value: F3, meters: F3, level: F3 },
  banner: { title: F3, text: F3, overlay: "rgba(3,26,9,0.82)", over: F3, cause: F2, shadow: F1 },
};

export function resolveAscentSkin(id: AscentSkinId, palette: ArcadePalette): AscentSkin {
  return id === "classic" ? classicSkin(palette) : id === "neon" ? neonSkin(palette) : RETRO;
}

export const ASCENT_SKINS: Record<AscentSkinId, AscentSkin> = {
  classic: classicSkin(DEFAULT_ARCADE_PALETTE),
  neon: neonSkin(DEFAULT_ARCADE_PALETTE),
  retro: RETRO,
};
```

**Contrato con `render.ts`:** `renderAscent(ctx, state, skin: AscentSkin, fx: { hudScale: number; glowScale: number; reducedMotion: boolean; trail: readonly {x:number;y:number}[] })`. Hay **una sola función de render** que se ramifica por `skin.pixel`, `skin.glow`, `skin.trail` y `skin.backdrop`, sin un `render.ts` por skin. El canvas resuelve la skin en el mismo efecto que lee la paleta (`resolveAscentSkin(id, readArcadePalette())`) y la guarda en un `ref`.

**Tests sugeridos (`skins.test.ts`):** las tres skins definen todas las claves con colores CSS válidos; `classic` usa `DEFAULT_ARCADE_PALETTE` (cian, magenta, verde y amarillo); `retro` tiene `pixel > 0`, `glow === 0` y como mucho 4 colores opacos distintos (sin contar los velos `rgba`); `isAscentSkinId` rechaza valores desconocidos; en `classic` y `neon` el color de la chispa no coincide con el de ningún peligro.

**Nota de datos:** si el sistema global de skins añade `bg2`/`bg3` a `ArcadePalette`, `BG3` pasa a leerse de ahí. Hasta entonces se mantiene el literal con su comentario.

---

## 6. Cómo se elige la skin mientras no exista el sistema global

El spec deja abierta esta decisión (pregunta 2). Hay tres opciones:

| Opción | Qué ve el jugador | Coste | Riesgo |
|---|---|---|---|
| A. Solo `classic`; `neon` y `retro` se fuerzan en local cambiando el código | nada nuevo | ninguno | las skins no se pueden probar en producción ni capturar sin tocar código |
| **B. Parámetro `?skin=neon` / `?skin=retro` en `/juegos/neon-ascent/jugar` (recomendada)** | nada, salvo quien use el enlace | ~10 líneas en `NeonAscentPlayer` | ninguno: no compromete ni la interfaz ni la clave de almacenamiento del sistema global |
| C. Selector de 3 botones bajo el CRT, guardado en `localStorage` | selector solo en este juego | componente, clave nueva y tests | adelanta la interfaz y la clave que debe decidir el sistema global, y deja este juego distinto de los otros 4 |

**Recomendación: B.**
- `NeonAscentPlayer` lee `new URLSearchParams(window.location.search).get("skin")` **en un efecto tras montar**, lo valida con `isAscentSkinId` y lo pasa como `skin` al canvas. El primer render siempre es `classic`, así que no hay desajuste de hidratación.
- No usa `useSearchParams`, para no añadir un límite de `Suspense` a una página prerenderizada con Cache Components.
- No guarda nada. Los valores desconocidos caen a `classic`.
- Sirve para las capturas de `docs/evidence/spec-10/` (las tres skins con la misma URL más `?skin=`) y para que el usuario las pruebe en el móvil.
- Cuando llegue el sistema global (selector en `ArcadePlayer` y preferencia por juego vía `shared/lib/safe-storage.ts`), el parámetro puede quedarse como forma de forzar la skin o desaparecer.

---

## 7. Evaluación con la rúbrica

**Eliminatorios:** las tres skins los pasan por diseño:
- solo visuales;
- contraste ≥ 3:1 en los elementos y ≥ 4.5:1 en el HUD (tabla de la sección 2);
- los peligros se distinguen por forma (vista previa en escala de grises y con daltonismo simulado);
- el presupuesto de glow está acotado (sección 4).

Los 60 fps en un móvil de gama media quedan **por medir** cuando el juego exista.

| Skin | Legibilidad (30) | Fidelidad (20) | Diferenciación (20) | Coherencia portal (15) | Coste (15) | Total |
|---|---|---|---|---|---|---|
| `classic` | 5 → 30 | 4 → 16 | 4 → 16 | 5 → 15 | 5 → 15 | **92** |
| `neon` | 4 → 24 | 5 → 20 | 5 → 20 | 5 → 15 | 4 → 12 | **91** |
| `retro` | 4 → 24 | 5 → 20 | 5 → 20 | 3 → 9 | 4 → 12 | **85** |

- `neon` pierde un punto de legibilidad porque el glow ensucia los bordes a 330 px, y otro de coste por los sprites auxiliares.
- `retro` pierde legibilidad porque con 4 tonos todo depende de la forma, y pierde coherencia porque el verde fósforo no sale de los tokens, aunque encaja con el CRT del portal.
- La medida real se hará con las capturas de `docs/evidence/spec-10/`.

---

## 8. Cambios respecto a la tabla del borrador del spec

- Repisas: verde → **cian** en `classic` y `neon` (el verde queda solo para la chispa).
- `neon`: estela de la chispa magenta → **verde**, y núcleo verde (el magenta queda para el peligro).
- `shock` encendida en `classic`: además del amarillo, **cara magenta y relleno `#2a0016`** (lenguaje de peligro) y chispas hacia el pozo.
- `shock` en aviso: «parpadeo» → **zigzag discontinuo estático**, por seguridad ante destellos (> 3 Hz en 0,4 s).
- `retro`: la pared eléctrica **no lleva ladrillos** (fondo F0 con zigzag); orbe = **cruz**, dron = **aro de bloques con puntas** (antes cuadrado y rombo, que se confundían); la marea lleva cresta escalonada F3; la chispa lleva un bloque de contorno F0; la paleta se llama «Fósforo de pozo».
- `slick` en `classic`: «blanco azulado con brillos diagonales» → `--ink` con rayas `--bg-3`, sin un color nuevo.
- Datos: se añaden `resolveAscentSkin`, `isAscentSkinId`, `glowMobile`, `scanlines` y `backdrop` a la forma del spec.
