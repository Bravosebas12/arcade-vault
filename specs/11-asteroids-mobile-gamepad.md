# SPEC 11 — METEOR STORM jugable en móvil con el mando virtual

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 10
> **Fecha:** 2026-12-21
> **Nota de implementación:** se implementó sobre SPEC 16, así que los botones mantenidos no llegan al canvas como una prop `padHeld` (la que describe este spec), sino por el mismo `PadBus` que las pulsaciones: `padBus.held()` (y `hold` / `releaseAll` en `ArcadePlayer`). El comportamiento es el descrito. Ver `docs/evidence/spec-11/README.md` (Integración con SPEC 16).
> **Objetivo:** Que METEOR STORM (`asteroids`) se juegue entero en móvil y en PC con el mando virtual de SPEC 10, en una pantalla de juego inmersiva y sin cambiar el teclado.

---

## Por qué existe este spec

La plataforma exige que todos los juegos se puedan jugar en móvil (decisión del usuario, 2026-12-21). Hoy METEOR STORM no se puede jugar en táctil: SPEC 05 dejó fuera el mando ("En móvil el canvas se ve, pero no se puede controlar"). Capturas del estado actual (build de producción, `playwright-core`, 2026-12-21), en `.playwright-screenshots/player/mobile-gamepad/<viewport>/asteroids-before*.png`:

| Viewport | Medido | Problema |
| --- | --- | --- |
| `mobile-390` (390×844, táctil) | barra de navegación de 81 px; HUD de 197 px (datos en dos filas + PAUSA/FIN/SALIR); canvas de **310×232,5**; `scrollWidth` **396** | No hay ningún control táctil: tocar el canvas 4 veces no hace nada. La barra de navegación desborda 6 px |
| `mobile-360` (360×640) | canvas de 280×210; `scrollWidth` 396 | Igual, y el canvas es aún más pequeño |
| `mobile-844` (844×390, táctil) | barra de navegación de 90 px; canvas de 320×240 que empieza en y = 237; `scrollWidth` **919** | El canvas no cabe y hay desplazamiento horizontal |
| `desktop-1440` | canvas 800×600, sin mando | Correcto con teclado; no hay mando |

SPEC 10 ya construyó todas las piezas para NEON ASCENT (`Gamepad`, `padPresses`, modo compacto, `IMMERSIVE_PATHS`, aviso "GIRA EL MÓVIL", REGRESAR AL ARCADE VAULT). Falta una cosa: NEON ASCENT solo necesita **toques sueltos**, y METEOR STORM necesita **botones mantenidos**: girar y acelerar duran mientras el dedo sigue en el botón. El mando ya sabe qué botones están pulsados (la clase `.on`), pero no se lo dice a nadie. Este spec añade esa información al contrato de forma opcional, la usa en METEOR STORM y mete el juego en la pantalla inmersiva.

---

## Alcance

**Entra:**

- **Botones mantenidos en el contrato:** prop opcional `padHeld` en `ArcadeCanvasProps`, callback opcional `onRelease` en `Gamepad`, y el estado de botones mantenidos en `ArcadePlayer`. Los demás juegos siguen igual (NEON ASCENT recibe `padHeld` y lo ignora).
- **Asignación del mando en METEOR STORM:** ←/→ giran (mantenido), ↑ y B aceleran (mantenido), A dispara (un disparo por pulsación), ↓ sin función, START pausa y SELECT desactivado.
- **Función pura `asteroidsInput`** (`engine/input.ts`, con tests) que junta teclado y mando en el `AsteroidsInput` que ya existe. `stepAsteroids` y sus reglas **no cambian**.
- **Pantalla inmersiva:** `/juegos/asteroids/jugar` entra en `IMMERSIVE_PATHS` (sin `Nav`), con `compact`, `home` (REGRESAR AL ARCADE VAULT) y `pad`. Sin COLORES.
- **HUD compacto con 4 botones:** una regla CSS para que PAUSA, ARCADE VAULT, FIN y SALIR queden en 2×2 en la rejilla de 6 columnas de SPEC 10.
- **Canvas sin gestos de la página:** `touch-action: none` y `user-select: none` en el `<canvas>` de METEOR STORM.
- **Orientación:** en teléfonos se juega en vertical; en horizontal sale "GIRA EL MÓVIL" y el juego se pausa (el comportamiento de `compact`, sin código nuevo).
- Tests puros, evidencia con Playwright en `docs/evidence/spec-11/` y prueba en un móvil real.

**No entra (para specs futuros):**

- Skins de METEOR STORM (`classic` / `neon` / `retro`) y el botón COLORES: irán en un spec aparte (sistema de skins, `skin-designer`). Hasta entonces SELECT queda atenuado.
- Diseño horizontal con el mando a los lados del CRT (teléfonos en horizontal y tablets): ver Pregunta abierta 1.
- Disparo automático al mantener A (o Espacio), hiperespacio en ↓, apuntar tocando el canvas.
- Deslizar el dedo de una flecha a otra de la cruceta sin levantarlo (cambio de `Gamepad` para todos los juegos).
- Cambios en el leaderboard: **no hay migración**, ni cambia la fila `games` de `asteroids` (`max_score` 1000000, `sort_order` 1), ni la pestaña del Salón, ni el top 10 del detalle. La puntuación y las reglas son las mismas con mando que con teclado.
- Los otros juegos (FALLING BLOCKS, BRICK BREAKER, NEON SNAKE): tienen sus propios specs móviles.
- Manifest/PWA y el desbordamiento de `.av-nav` en las demás pantallas (hallazgo H-D de la auditoría de SPEC 10).

---

## Modelo de datos

### Contrato (`features/arcade/model/arcade-game.ts`)

```ts
/**
 * Gamepad buttons held right now (SPEC 11): true from pointerdown until pointerup, pointercancel
 * or lostpointercapture. Only the game buttons (d-pad, A, B); START and SELECT are always false.
 * For games with held actions (rotate, thrust); games that only need taps keep using padPresses.
 */
export type PadHeld = Readonly<Record<PadButton, boolean>>;

export type ArcadeCanvasProps = {
  // ... sin cambios ...
  padPresses?: PadPresses;
  /** Optional (SPEC 11): buttons held now, only passed together with padPresses. */
  padHeld?: PadHeld;
};
```

### Utilidades (`features/arcade/lib/pad-presses.ts`)

```ts
/** No button held. */
export const EMPTY_PAD_HELD: PadHeld; // todo false, congelado

/** Returns `held` itself when nothing changes (so React skips the render), a new object otherwise. */
export function setPadHeld(held: PadHeld, button: PadButton, down: boolean): PadHeld;
```

### Mando (`features/player/components/Gamepad.tsx`)

```ts
export type GamepadProps = {
  // ... sin cambios ...
  /**
   * Optional (SPEC 11): called when a held button is released (pointerup, pointercancel,
   * lostpointercapture). It may be called more than once per press (pointerup is followed by
   * lostpointercapture), so the consumer must be idempotent. Never for disabled buttons, and not
   * for keyboard activation (Enter/Space on a focused button), which is a press without a hold.
   */
  onRelease?: (button: PadButton) => void;
};
```

`onRelease` se llama directamente desde los manejadores (no dentro del actualizador de `setHeld`, que React puede ejecutar dos veces en modo estricto).

### Entrada de METEOR STORM (`features/arcade/asteroids/engine/input.ts`)

`AsteroidsInput` no cambia (`{ left, right, thrust, fire }`, con `fire` = "recién pulsado"). La función nueva solo combina fuentes:

```ts
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";
import type { AsteroidsInput } from "@/features/arcade/asteroids/engine/state";

/**
 * Keyboard + gamepad → the engine input for one frame. A held button acts while it is held; a
 * press that started and ended between two frames still counts for that frame (a quick tap on ←
 * rotates one frame, ≈ 3.3°), so short taps aim finely. ↓, START and SELECT are ignored.
 */
export function asteroidsInput(keyboard: AsteroidsInput, held: PadHeld, pressed: Readonly<Record<PadButton, number>>): AsteroidsInput {
  return {
    left: keyboard.left || held.left || pressed.left > 0,
    right: keyboard.right || held.right || pressed.right > 0,
    thrust: keyboard.thrust || held.up || held.b || pressed.up > 0 || pressed.b > 0,
    fire: keyboard.fire || pressed.a > 0,
  };
}
```

- `pressed` es el resultado de `padPressDelta` de ese fotograma.
- Con teclado solo (`held` = `EMPTY_PAD_HELD`, `pressed` todo 0) devuelve exactamente el objeto de teclado: el juego con teclado no cambia.
- Varias pulsaciones de A en un mismo fotograma son un solo `fire`; el enfriamiento de 0,2 s (`SHIP.cooldown`) ya impedía más de un disparo por fotograma.
- ← y → a la vez se anulan, igual que con el teclado.

No hay más estructuras nuevas. La fila `games` y la tabla `scores` no cambian.

---

## Pantalla de juego

Se aplican las decisiones de SPEC 10 que valen para todos los juegos (2026-12-21): mando siempre visible en PC y en móvil, 16 px entre el CRT y el mando, sin barra de navegación, HUD con PAUSA y REGRESAR AL ARCADE VAULT, se mantienen FIN y SALIR, salir sin confirmación, y el teclado funciona igual que antes.

### Asignación del mando

| Botón | Acción | Tipo | Teclado equivalente (sin cambios) |
| --- | --- | --- | --- |
| ← de la cruceta | girar a la izquierda | mantenido | ← |
| → de la cruceta | girar a la derecha | mantenido | → |
| ↑ de la cruceta | acelerar | mantenido | ↑ |
| B | acelerar | mantenido | ↑ |
| A | disparar (un disparo por pulsación, respetando los 0,2 s de espera) | pulsación | Espacio |
| ↓ de la cruceta | sin función: atenuado y `aria-disabled` | — | — |
| START | pausa / reanuda (como PAUSA, P y Escape) | pulsación | P / Escape |
| SELECT | sin función (no hay skins): atenuado y `aria-disabled` (`ArcadePlayer` ya lo hace cuando no recibe `skin`) | — | — |

- **Por qué B también acelera:** en una cruceta de botones separados el pulgar izquierdo no puede mantener ↑ y ← a la vez, y en Asteroids girar mientras se acelera es la maniobra básica. Con B, el pulgar izquierdo gira y el derecho alterna entre acelerar (B) y disparar (A). ↑ se queda como acelerar para quien use el ratón o prefiera la cruceta.
- **Por qué A no dispara en ráfaga al mantenerlo:** con teclado, mantener Espacio dispara una sola vez (SPEC 05, Riesgos). El mando hace lo mismo para que ningún control dé ventaja en el leaderboard (Pregunta abierta 2).
- **Multitáctil:** el mando ya captura cada dedo en su botón (`setPointerCapture`), así que ← + B + A con tres dedos funcionan a la vez, y cada botón muestra `.on` mientras se pulsa.
- **Accesibilidad:** `aria-label` "Girar a la izquierda", "Girar a la derecha", "Acelerar" (↑ y B), "Disparar" (A), "Pausa" (START); ↓ y SELECT conservan sus nombres por defecto con `aria-disabled`. El mando sigue con `role="group"` y `aria-label="Mando"`.
- **Leyenda (solo en PC):** "← → GIRAR · ↑ ACELERAR · ESPACIO DISPARAR · P PAUSA". En `.gp-brand`: "ARCADE VAULT ◆ METEOR STORM" (el título del juego, valor por defecto de `brand`). Tema `classic` (cian), sin cambios en `globals.css` para el mando.

### Flujo de los botones mantenidos

1. `Gamepad` → `onPress(button)` en `pointerdown` (como hoy) y `onRelease(button)` al soltar.
2. `ArcadePlayer`:
   - En `onPress` de un botón de juego (cruceta, A o B): `setPadHeld(held, button, true)` **siempre**, y `addPadPress` solo si el juego está en marcha (como hoy).
   - En `onRelease`: `setPadHeld(held, button, false)`.
   - Vacía `padHeld` (`EMPTY_PAD_HELD`) en `restart` / `leaveTo`, en `blur` de la ventana y en `visibilitychange` a `hidden`, para que ningún botón se quede "pegado" si el sistema roba el dedo sin `pointercancel` (llamada entrante, cambio de app).
   - Pasa `{ padPresses, padHeld }` al canvas solo cuando hay `pad`.
3. `AsteroidsCanvas` guarda `padHeld` y `padPresses` en refs (como `NeonAscentCanvas`) y en cada fotograma hace `input = asteroidsInput(teclado, padHeldRef.current, padPressDelta(actual, visto))`. Al empezar una partida (`runId`) sincroniza la copia vista sin actuar. En pausa el bucle no corre, así que el mando no mueve nada; si un botón sigue pulsado al reanudar, actúa desde ese momento (igual que una tecla que se mantiene).

### Diseño y orientación

METEOR STORM es apaisado (800×600, 4:3). En un teléfono en vertical el CRT queda limitado por el **ancho** y sobra altura para el mando debajo; en horizontal pasa lo contrario: el alto (390 px) no da para HUD + CRT + mando. Decisión:

- **Teléfono en vertical (≤ 620 px):** modo `compact` de SPEC 10 sin cambios en su fórmula: márgenes de 8 px, HUD solo con botones, marco del CRT de 6 px y sin `.crt-bottom`, mando compacto (cruceta 144 px, A/B 64 px, sin tiras, etiquetas, START/SELECT ni leyenda). El HUD del canvas ya muestra SCORE, NIVEL y las vidas, así que ocultar la fila de datos del HUD no pierde información. El texto del canvas sigue escalado con `hud-scale` (a 362 px, escala 2,2: unos 15 px en pantalla).
- **HUD compacto con 4 botones:** sin COLORES, la rejilla de SPEC 10 dejaría PAUSA y ARCADE VAULT en la primera fila con 2 columnas vacías. Regla nueva dentro de la media query compacta de `globals.css` (bloque SPEC 10/11):

  ```css
  /* 4 buttons (no COLORES): 2×2, 3 columns each. */
  .av-arena-compact .hud-actions .btn:first-child:nth-last-child(4),
  .av-arena-compact .hud-actions .btn:first-child:nth-last-child(4) ~ .btn { grid-column: span 3; }
  ```

  Queda PAUSA | ◀ ARCADE VAULT arriba y FIN | SALIR abajo, cada celda de unos 175 px a 390 px (cabe "ARCADE VAULT" en una línea), con 44 px de alto, 8 px de separación y letra de 10 px. PAUSA ↔ REANUDAR no mueve ningún botón.
- **Teléfono en horizontal:** aviso "GIRA EL MÓVIL" / "METEOR STORM SE JUEGA EN VERTICAL" y pausa, exactamente como NEON ASCENT (`compact` + `pointer: coarse` + `screen.orientation` horizontal + lado corto ≤ 620 px). No sale con el juego parado ni con el modal abierto. Se reutiliza tal cual; el texto es correcto porque es el diseño, no el canvas, lo que se juega en vertical. Un diseño horizontal con el mando a los lados queda para un spec compartido (Pregunta abierta 1).
- **PC y tablet:** diseño de escritorio de siempre sin barra de navegación, con el mando completo debajo (3 columnas en una fila, leyenda). El ajuste del CRT no descuenta el mando: en 1440×900 el CRT entero se ve y el mando empieza dentro de la pantalla, pero su parte baja queda bajo el pliegue (aceptado en SPEC 10: en PC se juega con teclado).

### Presupuesto y objetivos medibles

Previsión con la fórmula compacta (`COMPACT_CHROME_HEIGHT_PX` = 354, marco de 6 px, mando compacto medido en NEON ASCENT: 178 px) y HUD de 2 filas (≈ 112 px):

| Viewport | Canvas previsto | Borde inferior del mando previsto | Objetivo (criterio) |
| --- | --- | --- | --- |
| 390×844 vertical, táctil | **362 × 271,5** (antes 310 × 232,5) | ≈ 606 | canvas ≥ 360 px de ancho; mando ≤ 844; `scrollWidth` ≤ 390 |
| 390×664 (Safari con barra) | 362 × 271,5 | ≈ 606 | mando ≤ 664 |
| 360×640 vertical, táctil | **332 × 249** (antes 280 × 210) | ≈ 583 | canvas ≥ 330 px; mando ≤ 640; `scrollWidth` ≤ 360 |
| 844×390 horizontal, táctil | — (aviso) | — | "GIRA EL MÓVIL" visible, juego en pausa, `scrollWidth` ≤ 844 |
| 1440×900 | 800 × 600 | mando bajo el pliegue (aceptado) | sin `.av-nav`; borde inferior del CRT ≤ 900; borde superior del mando ≤ 900; A/B en la misma fila que la cruceta |

En vertical sobran unos 230 px por debajo del mando a 390×844 (el pie de la página queda a la vista). Se acepta: el mando sigue a 16 px del CRT (decisión de SPEC 10) y en pantallas más bajas ese hueco desaparece (Pregunta abierta 4).

---

## Estructura de archivos

```
features/arcade/model/arcade-game.ts             # + PadHeld y prop opcional padHeld
features/arcade/lib/pad-presses.ts (+ test)      # + EMPTY_PAD_HELD y setPadHeld
features/player/components/Gamepad.tsx           # + prop opcional onRelease
features/arcade/components/ArcadePlayer.tsx      # estado padHeld, onRelease, limpieza en blur/visibilitychange; doc de compact
features/arcade/lib/arena-fit.ts (+ test)        # solo comentarios ("portrait games" → cualquier juego) y casos 800×600 compactos
features/arcade/asteroids/engine/input.ts        # asteroidsInput (nuevo)
features/arcade/asteroids/engine/input.test.ts   # tests de la combinación teclado + mando (nuevo)
features/arcade/asteroids/components/AsteroidsCanvas.tsx   # lee padPresses/padHeld; touch-action y user-select en el canvas
features/arcade/asteroids/components/AsteroidsPlayer.tsx   # compact, home y pad (PAD con labels, disabled ["down"], legend)
shared/lib/immersive-paths.ts (+ test)           # + "/juegos/asteroids/jugar"
app/globals.css                                  # + regla del HUD compacto de 4 botones (bloque SPEC 10/11)
CLAUDE.md                                        # SPEC 11 en "Project state"; IMMERSIVE_PATHS y compact ya no son solo de NEON ASCENT
docs/evidence/spec-11/                           # capturas revisadas + README
```

- `engine/state.ts`, `engine/render.ts`, `engine/constants.ts` y `state.test.ts` de METEOR STORM **no cambian**.
- `features/arcade/asteroids/` sigue sin importar nada de otro juego.
- Sin cambios en `supabase/`, `features/leaderboard/` ni `references/implemented-games/Implement Games.md` (salvo, si se quiere, una nota de "jugable con táctil").

---

## Plan de implementación

1. **Utilidades del mando (test primero).** `pad-presses.test.ts`: `EMPTY_PAD_HELD` todo `false`; `setPadHeld` pone y quita un botón, devuelve **el mismo objeto** si no cambia nada y no muta el original. Añadir `PadHeld` y `padHeld?` al contrato. Prueba: `npx vitest run features/arcade/lib`.
2. **Entrada de METEOR STORM (test primero).** `input.test.ts`:
   - Solo teclado: devuelve el mismo `{ left, right, thrust, fire }` que recibe (4 casos).
   - `held.left` → `left`; `held.right` → `right`; `held.up` → `thrust`; `held.b` → `thrust`; `held.a` solo **no** dispara.
   - `pressed.a = 1` → `fire`; `pressed.a = 3` → `fire` (un solo disparo); `pressed.left = 1` con `held.left = false` → `left` (toque rápido).
   - `held.down`, `pressed.down`, `pressed.start` y `pressed.select` no cambian nada.
   - Integración con el motor: partiendo de `createAsteroidsState(rng)` con semilla y `dt = 1/60`, 30 pasos con `asteroidsInput(sinTeclado, {…left: true}, ceros)` giran la nave `30 × 3,5 / 60 = 1,75` rad (±1e-9); 1 paso con `pressed.a = 1` crea 1 bala, y el paso siguiente con `pressed.a = 1` no crea otra (enfriamiento).
3. **Mando y reproductor.** `Gamepad`: `onRelease` en `pointerup`, `pointercancel` y `lostpointercapture` (no en botones desactivados). `ArcadePlayer`: estado `padHeld`, `onPress`/`onRelease`, limpieza en `restart`, `leaveTo`, `blur` y `visibilitychange`; pasa `padHeld` junto a `padPresses`. Prueba manual: NEON ASCENT se juega igual (mando, toques, COLORES, aviso de girar).
4. **Canvas y jugador de METEOR STORM.** `AsteroidsCanvas` lee los refs y usa `asteroidsInput`; el canvas lleva `touchAction: "none"` y `userSelect: "none"` (y `WebkitUserSelect`) en su estilo. `AsteroidsPlayer` pasa `compact`, `home` y `pad`. Añadir la ruta a `IMMERSIVE_PATHS` y actualizar su test. Prueba manual en el móvil: girar, acelerar con B mientras se gira, disparar, pausa con PAUSA.
5. **HUD compacto de 4 botones.** Regla CSS del 2×2 y comprobación de que NEON ASCENT (5 botones) sigue igual.
6. **Ajuste.** Casos nuevos en `arena-fit.test.ts`: `fitArenaScreen({800,600}, {362, 844}, {compact: true})` = 362 × 271,5; `{332, 640}` = 332 × 249; `{292, 568}` = 285,33 × 214 (limitado por el alto); actualizar los comentarios que dicen que `compact` es para juegos verticales.
7. **Verificación.** `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`; capturas con Playwright (contexto táctil con `isMobile`, `hasTouch`, DPR 3 y toques reales por CDP `Input.dispatchTouchEvent` para los botones mantenidos) en `.playwright-screenshots/player/mobile-gamepad/<viewport>/`, revisadas una a una y copiadas a `docs/evidence/spec-11/player/<viewport>/` con su `README.md` (tabla captura → qué muestra → veredicto, y las medidas en `measurements/*.json`). Las capturas "antes" ya están en `.playwright-screenshots/player/mobile-gamepad/<viewport>/asteroids-before*.png`.
8. **Móvil real.** Una partida completa en un teléfono (Android o iOS) sin teclado: superar el nivel 1, llegar a GAME OVER, guardar el nombre y verlo en el Salón (pestaña METEOR STORM). Capturas del móvil en `docs/evidence/spec-11/real-device/`.
9. **Documentación.** `CLAUDE.md` (SPEC 11, `IMMERSIVE_PATHS` con dos rutas, `compact` y `pad` ya no exclusivos de NEON ASCENT).

---

## Criterios de aceptación

**Tests y build**

- [x] `npm test` pasa con los tests nuevos de `pad-presses`, `asteroids/engine/input`, `arena-fit` e `immersive-paths`; `state.test.ts` de METEOR STORM pasa **sin cambios**.
- [x] `npm run lint`, `npx tsc --noEmit` y `npm run build` sin errores; el build sigue listando `/juegos/asteroids/jugar` como estática.

**Controles (390×844 táctil, toques reales por CDP)**

- [x] Mantener ← unos 0,45 s gira la nave unos 90° a la izquierda (captura antes/después); al soltar deja de girar. Igual con →.
- [x] Mantener B (o ↑) mueve la nave hacia donde apunta y se ve la llama; al soltar, la nave sigue por inercia y frena poco a poco.
- [x] Mantener ← y B a la vez (dos dedos): los dos botones tienen `.on` y la nave gira mientras acelera.
- [x] Tocar A dispara una bala; mantener A 1 s dispara **una sola** bala; tocar A 5 veces en 1 s dispara 5 balas (límite de 0,2 s).
- [x] Destruir un asteroide con el mando sube SCORE en el canvas.
- [x] Deslizar el dedo fuera de ← y levantarlo quita `.on` y la nave deja de girar (captura del puntero).
- [x] Disparar un `blur` de la ventana con ← pulsado deja de girar la nave.
- [x] ↓ y SELECT están atenuados, con `aria-disabled`, y tocarlos no hace nada.
- [x] START pausa y reanuda; en pausa ningún botón de juego mueve la nave.
- [ ] Una partida completa (al menos un nivel superado, GAME OVER, GUARDAR, aparece en el Salón) se juega sin teclado, en un móvil real.

**Pantalla y medidas**

- [x] **390×844:** sin `.av-nav`; HUD con PAUSA | ARCADE VAULT / FIN | SALIR en 2×2, cada botón ≥ 44 px de alto, ≥ 8 px de separación y letra de 10 px; canvas ≥ 360 px de ancho; separación CRT → mando de 16 ± 1 px; borde inferior del mando ≤ 844; `scrollWidth` ≤ 390.
- [x] Al pausar, FIN y SALIR no cambian de posición (misma `x` e `y` con PAUSA y REANUDAR).
- [x] **390×664:** borde inferior del mando ≤ 664. **360×640:** canvas ≥ 330 px de ancho, mando ≤ 640, `scrollWidth` ≤ 360.
- [x] Tras 10 toques en el mando, 4 en el canvas y un doble toque en cada uno: `scrollY` 0, `visualViewport.scale` 1 y selección vacía. El `<canvas>` tiene `touch-action: none`.
- [x] **844×390 táctil:** "GIRA EL MÓVIL" y "METEOR STORM SE JUEGA EN VERTICAL" a la vista y el juego en pausa; al volver a vertical sigue en pausa; con el modal abierto no hay aviso; `scrollWidth` ≤ 844.
- [x] **1440×900:** sin `.av-nav`; HUD con datos y PAUSA, ◀ REGRESAR AL ARCADE VAULT, FIN y SALIR (sin COLORES); canvas 800×600 con el CRT entero dentro de la pantalla; el mando empieza antes de y = 900 con cruceta, START/SELECT y A/B en una fila, "ARCADE VAULT ◆ METEOR STORM" y la leyenda; el ratón mantiene ← y gira la nave.
- [x] REGRESAR AL ARCADE VAULT lleva a `/` y SALIR a `/juegos/asteroids`, sin confirmación; al volver a la ruta empieza una partida nueva.

**Sin regresiones**

- [x] Con teclado todo sigue como en SPEC 05: ←/→ giran, ↑ acelera, Espacio dispara una vez por pulsación, P/Escape pausan, las flechas no desplazan la página y escribir en el modal no mueve la nave.
- [x] NEON ASCENT se juega igual (mando, toques en el canvas, COLORES, "GIRA EL MÓVIL", HUD de 5 botones).
- [x] FALLING BLOCKS, BRICK BREAKER y NEON SNAKE no cambian salvo lo que hagan sus propios specs.
- [x] Ningún archivo nuevo en `supabase/migrations/`; la fila `games` de `asteroids` no cambia.
- [x] `docs/evidence/spec-11/README.md` con las capturas revisadas y las medidas.

---

## Decisiones

- **Botones mantenidos como estado, no como eventos en el motor.** El motor ya recibe `left/right/thrust` como "pulsado en este fotograma", así que basta con decirle al canvas qué botones están pulsados. Se descartó que el canvas reconstruyera el estado con contadores de pulsar/soltar (dos fuentes de verdad) y que `Gamepad` sintetizara `KeyboardEvent` (frágil y mezclaría el mando con `use-keys`).
- **`padHeld` como prop opcional junto a `padPresses`.** Mismo patrón que SPEC 10: lo que no lo usa lo ignora y ningún juego cambia de comportamiento.
- **El toque rápido cuenta un fotograma.** Una pulsación que empieza y acaba entre dos fotogramas gira o acelera ese fotograma, para poder afinar la puntería a toques. El teclado no cambia.
- **B acelera además de ↑.** Por ergonomía con dos pulgares (ver Asignación). A dispara porque es el botón principal, a la derecha.
- **Sin ráfaga en A.** Igual que Espacio; mismo juego y mismo leaderboard para los dos controles.
- **Vertical en teléfonos, aviso en horizontal.** Reutiliza `compact` y el aviso de SPEC 10 sin código nuevo y cumple todos los objetivos de 360 a 430 px. El horizontal solo serviría con un diseño nuevo (mando a los lados), que conviene hacer una vez para todos los juegos 4:3.
- **Sin COLORES ni skins.** METEOR STORM no tiene skins; SELECT queda atenuado hasta el spec de skins.
- **Sin cambios en el leaderboard.** La puntuación sale del mismo motor; no hace falta migración.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un botón se queda "pegado" (el sistema roba el toque sin `pointerup`). | `pointercancel` y `lostpointercapture` ya lo sueltan; además `ArcadePlayer` vacía `padHeld` en `blur`, `visibilitychange` y al reiniciar o salir. Criterio con `blur`. |
| `onRelease` se llama dos veces (`pointerup` + `lostpointercapture`). | `setPadHeld` es idempotente y devuelve el mismo objeto si no cambia nada. |
| Cada pulsar/soltar vuelve a renderizar `ArcadePlayer` y el canvas. | Ya pasa con `padPresses`; son pocos eventos por segundo y el canvas lee refs dentro del bucle. |
| En vertical la nave y las balas se ven pequeñas (escala 0,45: la nave mide unos 10 px). | Es un 17 % más grande que hoy (362 frente a 310 px). Se revisa en el móvil real; si cuesta, agrandar trazos sería un cambio de `render.ts` en otro spec. |
| El pulgar izquierdo no llega a ↑ y ← a la vez. | B acelera. |
| En tablet táctil en horizontal (1024×768) no sale el aviso y el mando queda en parte bajo el pliegue (hay que desplazar). | Ya pasa en NEON ASCENT; entra en el spec del diseño horizontal (Pregunta abierta 1). |
| Los specs móviles 12–14 tocan los mismos archivos (`immersive-paths.ts` y su test, `globals.css`, `ArcadePlayer`). | Cambios pequeños y aditivos; al fusionar, el test de `IMMERSIVE_PATHS` lista todas las rutas. Si otro spec también necesita botones mantenidos, debe reutilizar `padHeld` en vez de crear otro mecanismo. |

---

## Lo que **no** entra en este spec

- **No:** skins ni el botón COLORES (spec del sistema de skins).
- **No:** diseño horizontal con el mando a los lados, ni ajustes para tablets.
- **No:** disparo automático, hiperespacio en ↓, apuntar o disparar tocando el canvas.
- **No:** deslizar el dedo entre flechas de la cruceta.
- **No:** cambios en el motor (`state.ts`), el dibujo (`render.ts`) o las constantes de METEOR STORM.
- **No:** migraciones, cambios en `games` / `scores`, ni en el Salón o el detalle.
- **No:** cambios en el modal de GAME OVER (ya arreglado en el PR #32).
- **No:** manifest/PWA ni el desbordamiento de la barra de navegación en otras pantallas.

---

## Preguntas abiertas

> **Decididas el 2026-12-21:** se aceptan todas las recomendaciones de abajo. Lo que queda fuera (vista horizontal con el mando a los lados, giro antihorario, sacar la bola con A o B, hiperespacio, disparo automático) pasa a un spec compartido futuro o a `game-expander`.

1. **Teléfono en horizontal: ¿aviso o mando a los lados?** En horizontal (844×390) el CRT podría medir unos 480×360 (con el HUD también a un lado) con la cruceta a la izquierda y A/B a la derecha, más grande que en vertical (362×271). **Recomendación:** en este spec, el aviso "GIRA EL MÓVIL" (cero código nuevo, todos los objetivos cumplidos); el diseño con mando a los lados, en un spec compartido para los juegos apaisados (METEOR STORM, BRICK BREAKER, NEON SNAKE) que también resuelva las tablets.
2. **¿Ráfaga al mantener A?** **Recomendación:** no, un disparo por pulsación como con Espacio. Si en el móvil real cansa, cambiarlo a la vez para A y para Espacio (el motor ya lo admite: `fire` mantenido dispararía cada 0,2 s), nunca solo para el mando.
3. **¿Deslizar el dedo entre ← y → sin levantarlo?** Es habitual en juegos táctiles y ayudaría a girar. **Recomendación:** no en este spec; probarlo primero en el móvil real. Si hace falta, sería un cambio de `Gamepad` para todos los juegos (cambiar de botón con `pointermove` + `elementFromPoint`), en un spec propio.
4. **¿Aprovechar la altura que sobra en vertical (≈ 230 px a 390×844)?** Se podría mostrar la fila START/SELECT o bajar el mando hacia el pulgar. **Recomendación:** no; mantener el mismo mando compacto que NEON ASCENT y los 16 px decididos, por coherencia entre juegos. PAUSA está en el HUD.
5. **¿↓ con alguna función (hiperespacio)?** **Recomendación:** no; sería una mecánica nueva con efecto en el leaderboard (para `game-expander`). ↓ queda atenuado.
6. **¿A dispara y B acelera, o al revés?** **Recomendación:** A dispara (botón principal, el de más a la derecha, como en los mandos clásicos) y B acelera.
