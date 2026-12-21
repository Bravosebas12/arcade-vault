# SPEC 14 — NEON SNAKE jugable en móvil con el mando virtual

> **Estado:** Aprobado
> **Depende de:** SPEC 09, SPEC 10
> **Fecha:** 2026-12-21
> **Nota de implementación:** se implementó sobre SPEC 16, así que los botones mantenidos no llegan al canvas como una prop `padHeld` (la que describe este spec), sino por el mismo `PadBus` que las pulsaciones: `padBus.held()` (y `hold` / `releaseAll` en `ArcadePlayer`). El comportamiento es el descrito. Ver `docs/evidence/spec-14/README.md` (Integración con SPEC 16).
> **Objetivo:** Que `snake` (NEON SNAKE, `/juegos/snake/jugar`, canvas 672×520) se juegue entero sin teclado con el mando virtual de SPEC 10, en la misma pantalla inmersiva que NEON ASCENT, sin cambiar las reglas, la puntuación ni el teclado.

---

## Por qué existe este spec

La plataforma decidió el 2026-12-21 que **todos los juegos deben poder jugarse en móvil**. Hoy NEON SNAKE solo se controla con el teclado (flechas y WASD): en un teléfono no se puede girar la serpiente, así que el juego **no es jugable** (bloqueante en la auditoría móvil).

Medido el 2026-12-21 sobre el build de producción (capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/snake-current.png`):

| Viewport | Hoy | Problema |
| --- | --- | --- |
| 390×844 (táctil) | Canvas 310×240; celda 11,1 px; barra de navegación de 81 px; HUD de 197 px; `scrollWidth` 396 | Sin control táctil. Texto del HUD del canvas a ≈ 8,3 px (tope `MAX_HUD_FONT` 18). 6 px de scroll horizontal (la barra) |
| 360×640 (táctil) | Canvas 280×217; celda 10 px; `scrollWidth` 396 | Igual, y el tablero sale ya por debajo de la mitad de la pantalla |
| 844×390 (móvil girado) | Canvas 310×240; `scrollWidth` 919 | Scroll horizontal de 75 px; el CRT queda fuera de la pantalla |
| 1440×900 | Canvas 672×520 (celda 24 px) | Correcto, pero sin mando ni la pantalla inmersiva de NEON ASCENT |

SPEC 10 ya construyó las piezas reutilizables: `Gamepad` (`features/player/components/Gamepad.tsx`), las props opcionales de `ArcadePlayer` (`compact`, `pad`, `home`), `padPresses` en el contrato del canvas, `padPressDelta`, `IMMERSIVE_PATHS`, el modo compacto `.av-arena-compact` y el aviso "GIRA EL MÓVIL". Este spec las conecta a NEON SNAKE y resuelve lo único propio de este juego: **los giros son una cola con reglas** (`queueTurn`: sin repetidos, sin media vuelta y como mucho 2 pendientes), y el mando debe entrar por esa misma cola y en el orden en que se pulsó.

Es el primer juego **apaisado** (672×520) que pasa al modo compacto. En vertical el ancho manda: el tablero sube de 310 a 362 px a 390 de ancho (celda de 11,1 a 12,9 px) porque desaparecen la barra de navegación, los datos del HUD y el marco de 24 px.

---

## Alcance

**Entra:**

- Pantalla inmersiva en `/juegos/snake/jugar`: sin `Nav`, HUD con PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR, mando bajo el CRT a 16 px.
- Mando virtual: cruceta ↑ ↓ ← → = girar (por la misma cola que el teclado); START = pausa; A, B y SELECT sin función (atenuados).
- Función pura que ordena los giros del mando llegados en un mismo fotograma, con test.
- Sonido con solo el mando (desbloqueo del `AudioContext` dentro del gesto, como H-10 de SPEC 10).
- Modo compacto en móvil vertical (≤ 620 px), con el HUD de 4 botones en rejilla 2×2.
- Aviso "GIRA EL MÓVIL" en teléfonos en horizontal (reutilizado sin cambios).
- HUD del canvas legible a 360 y 390 px (texto ≥ 10 px CSS).
- Canvas sin zoom, desplazamiento ni selección al tocarlo.
- **Opcional (pregunta abierta 1):** deslizar el dedo sobre el canvas para girar, como entrada secundaria.

**No entra:** reglas, mapas, velocidades, puntuación, teclado, skins y leaderboard (ver "Lo que no entra").

---

## Diseño

### 1. Mapa de controles

Hoy el juego solo tiene una acción del jugador: **girar** (4 direcciones). No hay "empezar" ni "continuar": la intro "MAPA 1", el cambio de mapa ("MAPA N") y la pausa tras perder una vida (`dying`) duran un tiempo fijo y pasan solos. P y Escape son la pausa del contenedor.

| Acción | Teclado (sin cambios) | Mando | Deslizar (opcional) |
| --- | --- | --- | --- |
| Girar arriba | ↑ / W | ↑ de la cruceta | deslizar hacia arriba |
| Girar abajo | ↓ / S | ↓ de la cruceta | deslizar hacia abajo |
| Girar a la izquierda | ← / A | ← de la cruceta | deslizar a la izquierda |
| Girar a la derecha | → / D | → de la cruceta | deslizar a la derecha |
| Pausa / reanudar | P / Escape (contenedor) | START (oculto en compacto; ahí está PAUSA del HUD) | — |
| — | — | A y B: sin función, atenuados con `aria-disabled` | — |
| — | — | SELECT: sin función (no hay skins); `ArcadePlayer` ya lo desactiva sin `skin` | — |

- **Mismas reglas que el teclado.** Un giro del mando es exactamente un giro de teclado: entra en `SnakeInput.turns` y `queueTurn` lo descarta si repite la dirección, si es media vuelta o si ya hay 2 pendientes.
- **Fuera de `playing` se pierden**, igual que con el teclado: durante "MAPA N" y `dying`, `stepSnake` vuelve antes de leer `input.turns`.
- **En pausa no hacen nada:** `ArcadePlayer` ya no cuenta las pulsaciones del mando en pausa ni con el juego parado; el canvas sincroniza su copia de `padPresses` al pausar, como `NeonAscentCanvas`.
- **Mantener pulsado no repite.** La serpiente sigue avanzando sola, así que una pulsación = un giro. No hace falta `padHeld` (SPEC 12 y 13).
- **Una pulsación por `pointerdown`.** El mando captura el puntero en el botón pulsado, así que arrastrar el pulgar de ↑ a ← sin levantarlo no gira a la izquierda (ver pregunta abierta 3).

### 2. Entrada del mando: la misma cola que el teclado

`padPresses` son contadores por botón (SPEC 10): si dos direcciones distintas llegan en el mismo fotograma (≈ 16 ms, o más con el móvil cargado), **se pierde su orden**. En NEON ASCENT daba igual (todo era "saltar"). En NEON SNAKE el orden cambia el camino: yendo a la derecha, ↑ y luego ← sube y gira a la izquierda, pero ← y luego ↑ descarta ← (media vuelta) y solo sube.

Solución sin tocar el contrato compartido: una función pura nueva en `features/arcade/snake/engine/input.ts`:

```ts
/** Directions pressed on the pad since the last frame, in the order that queues the most turns. */
export function padTurns(delta: Readonly<Record<Direction, number>>, heading: Direction): Direction[];
```

- Toma cada dirección con `delta > 0` **una sola vez** (repetir la misma dirección nunca añade un giro).
- Primero van las perpendiculares a `heading`, en el orden fijo ↑ ↓ ← →; después el resto.
- `heading` es la dirección hacia la que irá la serpiente tras los giros ya pendientes: el último de `[state.dir, ...state.queue, ...giros de teclado de este fotograma]`.
- Con 2 direcciones distintas, como mucho un orden mete las dos en la cola, y la regla lo elige. El único caso ambiguo (dos opuestas a la vez, p. ej. ↑ y ↓ yendo a la derecha) se resuelve de forma fija: gana ↑ / ←.

`SnakeCanvas`, en cada fotograma y antes de `stepSnake`: calcula `padPressDelta(actual, visto)`, toma ↑ ↓ ← → del resultado, los ordena con `padTurns` y los **añade después** de los giros de teclado en `turnsRef`. Después llama a `stepSnake(state, { turns }, dt, rng)` como hoy. El motor no cambia.

### 3. Motor

**Sin cambios de reglas.** `state.ts`, `maps.ts`, `constants.ts` y sus tests no cambian. `stepSnake` ya recibe giros en orden y aplica `queueTurn`. Lo nuevo es puro y con test:

- `engine/input.ts`: `padTurns` (punto 2) y, si se aprueba la pregunta 1, `KEY_DIRS` movido desde `SnakeCanvas.tsx` sin cambios.
- `engine/hud-layout.ts`: decide tamaño de letra y textos del HUD del canvas según la escala (punto 6).
- `features/arcade/lib/swipe.ts` (solo si se aprueba la pregunta 1): `swipeDirection(dx, dy, threshold)` (punto 7). Va en `lib/` porque no depende de NEON SNAKE.

### 4. Pantalla de juego (SPEC 10 aplicado a NEON SNAKE)

- **Sin barra de navegación:** `/juegos/snake/jugar` entra en `IMMERSIVE_PATHS`. Quita también el scroll horizontal de 6 px (390) y de 75 px (844×390) que hoy causa la barra en esta ruta.
- **`SnakePlayer`** pasa a `ArcadePlayer`: `compact`, `home` y `pad`. No pasa `skin` (no hay skins) ni `hideLives` (el juego tiene 3 vidas y el HUD de escritorio sigue mostrando "VIDAS").

```ts
const PAD: ArcadePadConfig = {
  disabled: ["a", "b"],
  labels: { up: "Girar arriba", down: "Girar abajo", left: "Girar a la izquierda", right: "Girar a la derecha", start: "Pausa" },
  brand: "NEON SNAKE",
  legend: "FLECHAS / WASD GIRAR · P PAUSA",
  onGesture: unlockSnakeAudio,
};
```

- **HUD:** PAUSA / REANUDAR, ◀ REGRESAR AL ARCADE VAULT, FIN y SALIR, en ese orden; las dos salidas no piden confirmación. Sin COLORES: las skins de NEON SNAKE son un spec futuro (sistema de skins de `skin-designer`).
- **Rejilla 2×2 del HUD compacto (pieza compartida con SPEC 12 y 13):** con 4 botones, la rejilla de 6 columnas de SPEC 10 deja 2 columnas vacías en la primera fila. En el bloque compacto de `globals.css`, si `.hud-actions` no tiene un 5.º botón, cada botón ocupa 3 columnas: PAUSA | ARCADE VAULT / FIN | SALIR. La altura sigue siendo de dos filas (≈ 112 px), así que `COMPACT_CHROME_HEIGHT_PX` (354) no cambia. Si SPEC 12 o 13 ya la han añadido, se reutiliza.
- **Mando:** tema `classic` (cian) y 16 px bajo el CRT. En compacto (≤ 620 px vertical) se ocultan las tiras, las etiquetas, START/SELECT y la leyenda, como en NEON ASCENT. Cruceta de 144 px (botones de 46 px) y A/B de 64 px atenuados.
- **Sonido:** hoy el `AudioContext` se crea en el `keydown`. Con solo el mando no sonaría nunca, y en iOS Safari un contexto creado fuera de un gesto queda suspendido. Módulo nuevo `features/arcade/snake/components/snake-audio.ts` (`unlockSnakeAudio`, `getSnakeAudio`, `closeSnakeAudio`), igual que `ascent-audio.ts` y sin importarlo (un juego nunca importa otro). Lo llaman el teclado, `pad.onGesture` y, con deslizar, el `pointerdown`/`pointerup` del canvas.
- **Canvas:** `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent` y `onContextMenu` con `preventDefault`, como `NeonAscentCanvas`. Un toque sin deslizar no hace nada.

### 5. Disposición y orientación

**Vertical (≤ 620 px): modo compacto.** El canvas es apaisado, así que en vertical lo limita el **ancho**, no el alto: pantalla = ancho del viewport − 16 (márgenes de `.av-player`) − 12 (marco de 6 px del CRT). La fórmula de `.av-arena-compact .crt` y `fitArenaScreen(..., { compact: true })` ya sirve para cualquier proporción (lee `--arena-w` / `--arena-h`); no cambia.

**Horizontal en teléfono: aviso "GIRA EL MÓVIL".** Se reutiliza sin cambios: con `compact`, `pointer: coarse`, `screen.orientation.type` horizontal y lado corto ≤ 620 px aparece "GIRA EL MÓVIL / NEON SNAKE SE JUEGA EN VERTICAL" y el juego se pausa (acción `pause`). No aparece con el juego parado ni con el modal abierto. El motivo: con el mando debajo, a 844×390 el tablero no cabe (quedan unos 100 px de alto). En vertical la celda mide 12,9 px; una disposición apaisada con la cruceta y A/B a los lados del CRT daría unos 13,6 px, casi lo mismo, a cambio de una maqueta nueva. Esa maqueta encaja mejor en un spec compartido para los juegos apaisados (pregunta abierta 2).

**Tablet en horizontal y escritorio:** diseño de escritorio sin barra (fórmula de 300 px reservados). El CRT cabe entero; el mando queda debajo y en PC puede pedir desplazar la página, igual que en NEON ASCENT (aceptado en SPEC 10: en PC manda el teclado).

**Objetivos medibles** (posiciones previstas con las medidas reales de NEON ASCENT en compacto: HUD de 114 px, mando de 178 px):

| Viewport | Disposición | Pantalla del canvas | Celda | Comprobación |
| --- | --- | --- | --- | --- |
| 390×844 táctil | compacto | 362×280 | 12,9 px | HUD 8–122, CRT 130–422, mando 438–616; `scrollWidth` ≤ 390 y `scrollHeight` ≤ 844 |
| 390×660 (Safari con barra) | compacto | 362×280 | 12,9 px | termina en ≈ 624 ≤ 660, sin desplazar |
| 360×640 táctil | compacto | 332×257 | 11,9 px | mando termina en ≈ 593 (+ 8 de margen = 601 ≤ 640); `scrollWidth` ≤ 360 |
| 844×390 táctil | aviso "GIRA EL MÓVIL" + pausa | — | — | `scrollWidth` ≤ 844; el juego no avanza |
| 1024×768 táctil (tablet) | escritorio sin barra, sin aviso | ≈ 605×468 | 21,6 px | se juega con el mando |
| 1440×900 | escritorio sin barra | 672×520 | 24 px | CRT entero sin desplazar; mando en una fila (cruceta, START/SELECT, A/B) a 16 px |

Mínimos de aceptación: celda ≥ 12,5 px a 390 de ancho y ≥ 11,5 px a 360 (la serpiente y las frutas de 12×12 se distinguen); pantalla ≥ 330 px de ancho a 360 y ≥ 360 px a 390.

### 6. HUD del canvas legible en móvil

Hoy la letra del HUD del canvas es `min(10 × escala, MAX_HUD_FONT)` con `MAX_HUD_FONT = 18`. A 362 px de ancho (escala 1,86) eso da 9,7 px CSS, y a 332 px (escala 2,02), 8,9 px: por debajo del mínimo de 10 px para Press Start 2P. Este spec lo arregla así:

- `MAX_HUD_FONT` pasa a 24 (= 10 × `MAX_HUD_SCALE`), así que la letra se ve siempre a 10 px CSS en anchos ≥ 280 px. 24 px caben en la banda de 40 px.
- Si el texto no cabe en su hueco, se acorta en este orden: "PUNTOS 000120" → "000120" (el amarillo y la posición lo identifican), después "MAPA N · NOMBRE" → "MAPA N" (ya lo hace hoy). "VIDAS", los cuadrados de vida y el contador de frutas no se quitan.
- La decisión va en `engine/hud-layout.ts` (pura, con test) y supone que Press Start 2P avanza 1 em por carácter. `render.ts` solo pinta lo que devuelve. `fitFont` sigue como red de seguridad.
- Cálculo a 332 px (letra 20,2): 12 + "000120" 121 + 16 + "MAPA 1" 121 + 16 + fruta y "10/10" 129 + 16 + "VIDAS" 101 + 4 + vidas 61 + 12 ≈ 609 ≤ 672.
- Los carteles "MAPA N" / "GAME OVER" ya escalan (título 30 × min(escala, 1,6)) y se ven a ≥ 12 px. No cambian.

### 7. Deslizar sobre el canvas (opcional, pregunta abierta 1)

Solo si se aprueba. Es una entrada secundaria: el mando sigue siendo la principal y la que se exige en los criterios.

- En `pointerdown` sobre el canvas (solo el primer dedo, `isPrimary`) se guarda un ancla. En cada `pointermove`, si el desplazamiento desde el ancla llega a **24 px CSS** (≈ 2 celdas a 390), `swipeDirection(dx, dy, 24)` da el eje dominante y su sentido. El giro se añade a `turnsRef` (misma cola, mismas reglas) y el ancla pasa al punto actual. Así un trazo en "L" da 2 giros.
- `swipeDirection` devuelve `null` por debajo del umbral y si `|dx| = |dy|`.
- En pausa, o con el juego parado, se ignora. Un toque sin desplazamiento no hace nada.
- `pointerup`, `pointercancel` y `lostpointercapture` borran el ancla. El canvas captura el puntero para no perder el trazo si el dedo sale.

### 8. Leaderboard

**Sin cambios.** No hay migración: la fila `snake` de `games`, su `max_score` (1000000) y su `sort_order` (4) siguen igual, y no se ejecuta `npm run db:types`. El guardado (`submitScore`), el Salón y el Detalle no se tocan. El modal de GAME OVER ya cabe en móvil (PR #32) y no se vuelve a especificar.

---

## Estructura de archivos

```
features/arcade/snake/
  engine/input.ts (+ input.test.ts)             # nuevo: padTurns (y KEY_DIRS movido, si hay deslizar)
  engine/hud-layout.ts (+ hud-layout.test.ts)   # nuevo: letra y textos del HUD del canvas según la escala
  engine/render.ts                              # usa hud-layout; MAX_HUD_FONT 24
  components/snake-audio.ts                     # nuevo: AudioContext desbloqueado dentro del gesto
  components/SnakeCanvas.tsx                    # consume padPresses (+ padTurns); touch-action: none; audio; deslizar (opcional)
  components/SnakePlayer.tsx                    # compact, home, pad
features/arcade/lib/swipe.ts (+ swipe.test.ts)  # nuevo, solo con la pregunta 1 aprobada
features/arcade/components/ArcadePlayer.tsx     # solo el comentario de `compact` (ya no es solo para juegos verticales)
shared/lib/immersive-paths.ts (+ test)          # añade /juegos/snake/jugar
app/globals.css                                 # bloque SPEC 10: HUD compacto de 4 botones en 2×2 (si no lo ha añadido SPEC 12 o 13)
docs/evidence/spec-14/                          # capturas y README de la verificación
CLAUDE.md                                       # Project state, rutas inmersivas, modo compacto
```

`Gamepad.tsx`, `pad-presses.ts`, `arcade-game.ts`, `arena-fit.ts`, `play-state.ts` y el motor de reglas (`state.ts`, `maps.ts`, `constants.ts`) **no cambian**. `arena-fit.test.ts` gana dos casos (punto 5).

---

## Plan de implementación

1. **Pantalla inmersiva (test primero).** En `immersive-paths.test.ts`, `IMMERSIVE_PATHS` pasa a `["/juegos/neon-ascent/jugar", "/juegos/snake/jugar"]`. `isImmersivePath("/juegos/snake/jugar")` y con `/` final dan `true`. La ruta de NEON SNAKE sale de la lista de `false`. Añadir la ruta. Prueba manual: `/juegos/snake/jugar` sin barra; `/juegos/snake` con barra.
2. **Funciones puras con test primero.**
   - `padTurns`:
     - yendo a la derecha, `{ up: 1, left: 1 }` → `["up", "left"]`, y con `stepSnake` la serpiente sube una celda y gira a la izquierda en la siguiente;
     - yendo a la derecha, `{ up: 1, down: 1 }` → `["up", "down"]` y solo `up` entra en la cola;
     - `{ up: 3 }` → `["up"]`;
     - todo a 0 → `[]`;
     - con `heading` tomado de la cola (`dir` derecha y `queue` `["up"]`), `{ left: 1 }` → `["left"]` y entra.
   - `hud-layout`:
     - con escala 1 da letra 10 y "PUNTOS 000000";
     - para anchos mostrados de 332 y 362 px, letra × ancho / 672 ≥ 10;
     - el ancho estimado de todos los textos (1 em por carácter) cabe en 672;
     - "PUNTOS" solo se quita cuando no cabe.
   - `arena-fit.test.ts`: con `compact`, 672×520 en `{ width: 362, height: 844 }` → 362×280, y en `{ width: 332, height: 640 }` → 332×≈257.
   - Con la pregunta 1: `swipeDirection` (umbral, eje dominante, empate → `null`, sentidos).
3. **Canvas y jugador.**
   - Crear `snake-audio.ts`.
   - En `SnakeCanvas`: `padPresses` con `padPressDelta`, sincronizado al montar, en cada `runId` y al pausar; los giros del mando, ordenados con `padTurns`, van tras los del teclado; estilos táctiles del canvas; audio con `unlockSnakeAudio`.
   - En `render.ts`: usar `hud-layout`.
   - `SnakePlayer` con `compact`, `home` y `PAD`.
   - Con la pregunta 1: deslizar.
   - Prueba manual: con ratón y teclado en PC; en un móvil real por la Wi-Fi (`npm run dev -- -H 0.0.0.0` y `DEV_ALLOWED_ORIGINS`) se juegan 2 mapas solo con la cruceta, con sonido.
4. **HUD compacto de 4 botones** en `globals.css`, si no existe ya (revisar `main` por SPEC 12 y 13).
5. **Verificación con Playwright** (`hasTouch` en móvil) a 390×844, 390×660, 360×640, 844×390, 1024×768 y 1440×900. Comprobar:
   - medidas de la tabla del punto 5;
   - pulsaciones reales con CDP `Input.dispatchTouchEvent` en ↑ y ←, que giran la serpiente;
   - A y B atenuados;
   - pausa con PAUSA y START;
   - aviso al girar;
   - modal de GAME OVER;
   - los otros 4 juegos sin cambios.
   Revisar cada captura y versionar las relevantes en `docs/evidence/spec-14/<screen>/<viewport>/` con `docs/evidence/spec-14/README.md` (captura → qué muestra → veredicto). Capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/snake-*.png`, sin animaciones, tras `document.fonts.ready` y `scrollTo(0, 0)`.
6. **Documentación.** En `CLAUDE.md`: Project state (SPEC 14), `IMMERSIVE_PATHS` con NEON SNAKE y "with `compact` (Neon Ascent and Neon Snake)". La tabla **Implemented games** no cambia.

---

## Criterios de aceptación

- [x] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores. Los tests existentes de `snake/engine` pasan sin cambios.
- [x] `features/arcade/snake/` no importa nada de otro juego (tampoco `ascent-audio.ts`).
- [x] En `/juegos/snake/jugar` no hay barra de navegación (escritorio y móvil, sin hueco). En `/juegos/snake` y el resto del sitio, sí.
- [x] El HUD muestra PAUSA, REGRESAR AL ARCADE VAULT (con flecha SVG), FIN y SALIR, sin COLORES. REGRESAR lleva a la Home y, al volver, empieza una partida nueva.
- [x] Debajo del CRT, a 16 px, está el mando. ↑ ↓ ← → giran la serpiente con las mismas reglas que el teclado: sin media vuelta, sin repetir y como mucho 2 giros pendientes. A, B y SELECT están atenuados y no hacen nada. START pausa.
- [x] Yendo a la derecha, pulsar ↑ y ← muy seguido en el mando sube y después gira a la izquierda, igual que con el teclado.
- [x] Una partida entera se juega solo con el mando (≥ 2 mapas, perder las 3 vidas, GAME OVER, GUARDAR, JUGAR DE NUEVO), en móvil real o emulado con toques.
- [x] Las pulsaciones durante "MAPA N", tras perder una vida o en pausa no giran nada al seguir (igual que el teclado).
- [x] Con solo el mando, suenan "comer", "bonus", "morir" y "mapa" (Chromium; en iPhone real se anota en la evidencia).
- [x] Teclado sin cambios: flechas, WASD, P y Escape funcionan como antes.
- [x] A 390×844 con táctil: pantalla 362×280 (± 2 px), celda ≥ 12,5 px. HUD, pantalla y mando se ven a la vez. `scrollWidth` ≤ 390 y `scrollHeight` ≤ 844.
- [x] A 390×660 cabe todo sin desplazar.
- [x] A 360×640 con táctil: pantalla ≥ 330 px de ancho, celda ≥ 11,5 px, nada se desborda, `scrollHeight` ≤ 640.
- [x] El texto del HUD del canvas se ve a ≥ 10 px CSS a 360 y 390. Puntos, mapa, frutas y vidas no se pisan.
- [x] Los 4 botones del HUD compacto forman una rejilla 2×2, de ≥ 44 px de alto y con ≥ 8 px de separación. PAUSA ↔ REANUDAR no mueve ningún botón.
- [x] Tocar el canvas o el mando no hace zoom, no desplaza y no selecciona texto.
- [x] A 844×390 con táctil aparece "GIRA EL MÓVIL / NEON SNAKE SE JUEGA EN VERTICAL" y el juego queda en pausa; `scrollWidth` ≤ 844. Con el modal abierto no aparece. A 1024×768 táctil no hay aviso.
- [x] A 1440×900: canvas 672×520, CRT entero visible sin desplazar, mando en una fila y la leyenda "FLECHAS / WASD GIRAR · P PAUSA".
- [x] METEOR STORM, FALLING BLOCKS, BRICK BREAKER y NEON ASCENT se ven y juegan igual que antes (o como dicten sus propios specs si ya entraron).
- [x] Sin cambios en Supabase: ninguna migración nueva y `database.types.ts` sin tocar.
- [x] Capturas revisadas y versionadas en `docs/evidence/spec-14/` con su README.
- [x] Con la pregunta 1 aprobada: deslizar ≥ 24 px en cualquier dirección gira la serpiente; un trazo en "L" da dos giros; un toque no hace nada.

---

## Decisiones

- **Sí:** misma pantalla inmersiva que NEON ASCENT (sin barra, PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR; salidas sin confirmación; mando siempre visible a 16 px). Lo decidió el usuario para todos los juegos el 2026-12-21.
- **Sí:** la cruceta entra por la misma cola que el teclado (`SnakeInput.turns` → `queueTurn`). Así las reglas de media vuelta y del búfer de 2 son idénticas y el motor no cambia.
- **Sí:** ordenar los giros del mando de un mismo fotograma con `padTurns`, en vez de cambiar `padPresses` por una lista ordenada. Es local, puro y probado, y no toca el contrato que usan NEON ASCENT y los specs 12 y 13. El único caso ambiguo (dos opuestas a la vez) es en la práctica un error del jugador.
- **Sí:** A y B sin función. El teclado no tiene más acciones que girar, y no se inventan controles nuevos en un spec de porte móvil (ver pregunta 4).
- **Sí:** modo compacto también para un canvas apaisado. La fórmula ya es genérica, y en vertical el tablero gana 52 px de ancho frente a hoy.
- **Sí:** "GIRA EL MÓVIL" en horizontal. Con el mando debajo el tablero no cabe, y la vertical da casi la misma celda (12,9 frente a ≈ 13,6 px) sin maqueta nueva.
- **Sí:** subir `MAX_HUD_FONT` a 24 y acortar "PUNTOS" cuando no cabe, en vez de agrandar la banda del HUD como NEON ASCENT. Agrandarla cambiaría la altura lógica (520) y la proporción del tablero de celdas.
- **Sí:** `snake-audio.ts` propio, copia de la idea de `ascent-audio.ts`, porque un juego nunca importa otro. Unificarlo en `features/arcade/lib/` queda en la pregunta 5.
- **Sí:** tema `classic` del mando. El color del mando sigue a las skins, y NEON SNAKE aún no tiene. El verde (`.gp-phosphor`) se reserva para su futura skin `retro`.
- **No:** gestos como entrada principal. El mando es visible, siempre igual y accesible (`<button>` con `aria-label`). Deslizar solo se propone como extra (pregunta 1).
- **No:** cambios de reglas, mapas, velocidades o puntuación. Se juega igual en todas partes y el leaderboard compara lo mismo.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Dos direcciones en el mismo fotograma pierden su orden (`padPresses` son contadores). | `padTurns` elige el orden que mete más giros, con test; criterio de ↑ + ← muy seguido. |
| A 16 celdas/s (mapas altos) un giro cada 62 ms: la latencia del mando (estado de React → efecto → siguiente fotograma) hace llegar tarde un giro. | `pointerdown` es un evento discreto: React confirma y ejecuta los efectos antes del siguiente fotograma. El búfer de 2 giros absorbe el resto. Se prueba en un móvil real en el mapa 5+. |
| El pulgar busca deslizar por la cruceta (de ↑ a ←) y el mando, que captura el puntero, no lo cuenta. | Se acepta en este spec (igual que NEON ASCENT); pregunta 3. |
| Sin `pad.onGesture`, iOS no suena con solo el mando. | `unlockSnakeAudio` en `pad.onGesture`, el teclado y el canvas; comprobar en un iPhone real. |
| La celda de 11,9 px a 360 se ve pequeña para frutas de 12×12. | Es el máximo posible en vertical (ancho completo); criterio ≥ 11,5 px. La horizontal con mando lateral queda en la pregunta 2. |
| Teléfonos muy bajos (p. ej. 360×560): el suelo de 240 px de alto del CRT obliga a desplazar ≈ 24 px. | Se acepta (igual que NEON ASCENT); el juego se sigue viendo y la cruceta queda a mano tras un desplazamiento. |
| Deslizar desde el borde de la pantalla dispara "atrás" en iOS Safari. | El deslizar es opcional; el mando es la entrada principal y no está en el borde. |
| SPEC 12 y 13 (en paralelo) también añaden la rejilla 2×2 o un módulo de audio. | La rejilla se describe igual en los tres; el primero que entre la crea. Antes de implementar, revisar `main`. |
| Cambiar `IMMERSIVE_PATHS` o `globals.css` afecta a otros juegos. | Las reglas nuevas solo aplican con 4 botones en `.av-arena-compact`; se comparan capturas de los otros juegos antes y después. |

---

## Lo que **no** entra en este spec

- Skins de NEON SNAKE (`classic`, `neon`, `retro`) y el botón COLORES: spec del sistema de skins.
- Disposición apaisada con el mando a los lados del CRT para juegos apaisados (pregunta 2).
- Giros relativos con A/B (pregunta 4), deslizar el pulgar por la cruceta (pregunta 3), vibración y silencio.
- Cambios de reglas, mapas, velocidad, puntuación o `max_score`; cualquier migración.
- Manifest/PWA, `viewportFit: "cover"` y áreas seguras.
- El modal de GAME OVER en móvil (ya resuelto en PR #32).

Cada uno de estos puntos, si llega, irá en su propio spec.

---

## Preguntas abiertas

> **Decididas el 2026-12-21:** se aceptan todas las recomendaciones de abajo. Lo que queda fuera (vista horizontal con el mando a los lados, giro antihorario, sacar la bola con A o B, hiperespacio, disparo automático) pasa a un spec compartido futuro o a `game-expander`.

1. **¿Deslizar sobre el canvas como entrada secundaria?** **Recomendación:** sí, en este spec. Es el gesto natural de Snake en móvil, cuesta poco (una función pura y un manejador) y usa la misma cola. El umbral de 24 px evita giros por roce. Si se rechaza, se quitan el punto 7, `swipe.ts` y su criterio; el resto no cambia.
2. **¿Disposición apaisada con el mando a los lados en vez de "GIRA EL MÓVIL"?** **Recomendación:** no en este spec. Hacerla en un spec compartido para los tres juegos apaisados (NEON SNAKE, METEOR STORM y BRICK BREAKER): cruceta a la izquierda y A/B a la derecha del CRT, por ejemplo con `display: contents` en `.gp` y `.gp-body`. Para NEON SNAKE la ganancia es pequeña (≈ 13,6 frente a 12,9 px de celda).
3. **¿Deslizar el pulgar por la cruceta sin levantarlo (cambiar de botón al pasar por encima)?** **Recomendación:** no en este spec. Afecta al `Gamepad` compartido (captura del puntero, `pointermove` entre botones) y a todos los juegos. Mejor en un spec del mando tras probar NEON SNAKE en un móvil real.
4. **¿Dar función a A y B (A = girar en sentido horario, B = antihorario)?** **Recomendación:** no. Añade un esquema de control que el teclado no tiene y que confunde al mezclarlo con la cruceta. Se deja atenuado como ↓ en NEON ASCENT y se puede retomar con las expansiones del juego (`game-expander`).
5. **¿Un módulo de audio compartido (`features/arcade/lib/game-audio.ts`, una fábrica `createGameAudio()`) en vez de `snake-audio.ts`?** **Recomendación:** sí, si SPEC 11–13 también lo necesitan al implementarse. Si no, `snake-audio.ts` local en este spec, y la unificación (con NEON ASCENT) en un refactor aparte.
