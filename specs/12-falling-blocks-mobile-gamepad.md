# SPEC 12 — FALLING BLOCKS jugable en móvil con el mando virtual

> **Estado:** Aprobado
> **Depende de:** SPEC 07 (FALLING BLOCKS), SPEC 10 (mando virtual, modo compacto, pantalla inmersiva)
> **Fecha:** 2026-12-21
> **Nota de implementación:** se implementó sobre SPEC 16, así que los botones mantenidos no llegan al canvas como una prop `padHeld` (la que describe este spec), sino por el mismo `PadBus` que las pulsaciones: `padBus.held()` (y `hold` / `releaseAll` en `ArcadePlayer`). El comportamiento es el descrito. Ver `docs/evidence/spec-12/README.md` (Integración con SPEC 16).
> **Objetivo:** Que `falling-blocks` (FALLING BLOCKS, `/juegos/falling-blocks/jugar`, canvas 420×600) se juegue entero sin teclado, con el mando virtual de SPEC 10 debajo del CRT, en la misma pantalla inmersiva que NEON ASCENT (sin barra de navegación, HUD con PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR, modo compacto en móvil vertical y aviso "GIRA EL MÓVIL" en móvil horizontal), sin cambiar las reglas, la puntuación ni el teclado.

---

## Por qué existe este spec

La plataforma decidió el 2026-12-21 que **todo juego debe poder jugarse entero en móvil**. FALLING BLOCKS hoy solo se juega con teclado: el canvas no escucha ningún evento táctil ni de puntero, y no hay ningún control en pantalla. En un móvil se puede pausar y salir, pero no mover, rotar ni soltar una pieza: la partida termina sola cuando las piezas llegan arriba.

Estado medido el 2026-12-21 con un build de producción (`playwright-core`, Chromium 153, contexto táctil con `isMobile`). Capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/falling-blocks-before.png`:

| Viewport | Medido hoy | Problema |
| --- | --- | --- |
| 390×844 | Barra de navegación presente; HUD de 197 px de alto; canvas 310×443 que empieza en y = 352; CRT hasta y = 883 (más alto que la pantalla); `scrollWidth` 396 | No hay ningún control táctil; el canvas no cabe entero sin desplazar; hay scroll horizontal (causa: `.av-nav`, hallazgo H-D de mobile-porter) |
| 360×640 | Canvas 238×340 desde y = 352, termina en 692 > 640; `scrollWidth` 396 | Ídem, y la parte baja del tablero queda fuera de la pantalla |
| 844×390 (móvil girado) | Canvas 168×240; `scrollWidth` 919 | Tablero diminuto, scroll horizontal, sin aviso de girar |
| 1440×900 | Canvas 420×600, barra de navegación | Bien con teclado; sin mando |

Además, el canvas tiene `touch-action: auto`, así que arrastrar el dedo sobre el tablero desplaza la página, y la columna CONTROLS del canvas solo nombra teclas ("Space caída").

SPEC 10 ya construyó todas las piezas reutilizables: `Gamepad` (`features/player/components/Gamepad.tsx`), las props opcionales de `ArcadePlayer` (`compact`, `pad`, `home`, `hideLives`), `padPresses` en el contrato del canvas, `IMMERSIVE_PATHS`, el modo compacto `.av-arena-compact` y el aviso "GIRA EL MÓVIL". Este spec las conecta a FALLING BLOCKS y añade lo único que falta para un juego de piezas: **autorrepetición mientras se mantiene una dirección de la cruceta** (el mando de SPEC 10 solo cuenta pulsaciones, y en NEON ASCENT no hacía falta mantener nada).

---

## Alcance

**Entra:**

- **Mando virtual** bajo el CRT en `/juegos/falling-blocks/jugar`, en PC y en móvil, con la asignación de la tabla de "Asignación de controles".
- **Autorrepetición** (retardo + intervalo, tipo DAS/ARR) de ←, → y ↓ mientras se mantienen pulsados en el mando, calculada en el canvas fotograma a fotograma con una función pura compartida y testada.
- **Estado "mantenido" del mando** en el contrato: `Gamepad` avisa de qué botones están pulsados y `ArcadePlayer` lo pasa al canvas como prop opcional `padHeld`.
- **Pantalla inmersiva:** la ruta entra en `IMMERSIVE_PATHS` (sin `Nav`), `FallingBlocksPlayer` pasa `compact`, `home`, `hideLives` y `pad`.
- **HUD compacto sin COLORES:** rejilla de 2×2 (PAUSA, ARCADE VAULT / FIN, SALIR) en lugar de la de NEON ASCENT pensada para 5 botones.
- **Canvas:** `touch-action: none` y `user-select: none`; columna CONTROLS con las teclas y los botones del mando.
- **Tests:** asignación de botones a acciones, autorrepetición, detección de pieza fijada y la ruta inmersiva.
- **Verificación** con Playwright en `docs/evidence/spec-12/`.

**No entra:**

- Cambios en las reglas del motor (`applyFallingBlocksAction`, `stepFallingBlocks`), en la puntuación o en `max_score`.
- **Leaderboard:** ninguna migración ni cambio en `games`, `scores`, `submit_score`, el Salón o el Detalle. `max_score` sigue en 10000000.
- Skins de FALLING BLOCKS y el botón COLORES (ver "Lo que no entra").
- Cambios en el teclado: las mismas teclas, con la autorrepetición del sistema operativo de siempre.
- El modal de GAME OVER en móvil (ya arreglado en PR #32).

---

## Asignación de controles

El motor tiene hoy cinco acciones (`FallingBlocksAction`): `left`, `right`, `rotate` (solo en sentido horario, con desplazamientos `[0, -1, 1, -2, 2]`), `softDrop` y `hardDrop`. No hay rotación antihoraria ni reserva (*hold*). El teclado actual (`KEY_ACTIONS` en `FallingBlocksCanvas.tsx`) es: ← `left`, → `right`, ↓ `softDrop`, ↑ y X `rotate`, Espacio `hardDrop`; P y Escape pausan (los gestiona `ArcadePlayer`). Cada `keydown` es una acción, incluida la autorrepetición del sistema.

| Botón del mando | Acción | Autorrepetición al mantener | `aria-label` |
| --- | --- | --- | --- |
| ← | `left` | Sí: retardo 0,17 s, intervalo 0,05 s | "Mover a la izquierda" |
| → | `right` | Sí: retardo 0,17 s, intervalo 0,05 s | "Mover a la derecha" |
| ↓ | `softDrop` | Sí: retardo 0,10 s, intervalo 0,05 s; se corta al fijarse una pieza (ver abajo) | "Bajar" |
| ↑ | `rotate` | No | "Rotar" |
| A | `rotate` | No | "Rotar" |
| B | `hardDrop` | No | "Caída rápida" |
| START | pausa / reanuda (como PAUSA del HUD) | — | "Pausa" |
| SELECT | sin función: atenuado y `aria-disabled` (lo hace `ArcadePlayer` solo, porque no se le pasa `skin`) | — | — |

- **↑ y A rotan** para mantener la paridad con el teclado (↑ ya rota) y porque rotar es la acción más frecuente: va en el botón grande de la derecha y en la cruceta.
- **B es la caída rápida** (la acción de Espacio), una sola por pulsación: nunca se repite, para que mantener B no suelte varias piezas seguidas.
- **Pulsar y soltar rápido** (menos de 0,17 s) mueve exactamente una casilla, igual que un toque de tecla.
- **← y → a la vez:** ninguna de las dos se repite mientras las dos estén pulsadas (cada pulsación suelta sigue moviendo una casilla).
- **Corte de ↓ tras fijar:** si una pieza se fija mientras ↓ está mantenido (por la caída suave o por la caída automática), ↓ deja de repetirse hasta que se suelta y se vuelve a pulsar. Así la pieza nueva no baja sola por un dedo que se quedó apoyado. Solo afecta al mando; el teclado sigue igual.
- **Multitáctil:** se puede mantener ← con el pulgar izquierdo y pulsar A o B con el derecho; `Gamepad` ya captura cada puntero por separado.
- **Orden dentro de un fotograma:** si en un mismo fotograma llegan varias pulsaciones, el canvas las aplica en este orden fijo: movimientos (← y →), rotaciones (↑ y A), caída suave (↓) y por último caída rápida (B). Así "mover y soltar" en el mismo fotograma deja la pieza donde el jugador apuntó.
- **Pausa y fin:** en pausa, con el juego parado o durante el retardo de GAME OVER, `ArcadePlayer` no cuenta pulsaciones (como hoy) y pasa `padHeld` vacío; el canvas reinicia sus temporizadores de repetición. Al reanudar, un botón que siga pulsado empieza de nuevo su retardo.
- **Teclado:** sin cambios. `useKeyDown` sigue convirtiendo cada `keydown` (con la autorrepetición del sistema) en una acción.

### Autorrepetición: dónde vive

- **No en el motor:** las reglas no cambian; repetir es "aplicar la misma acción varias veces", algo que ya hace el teclado con cada `keydown`.
- **No en `Gamepad` con temporizadores:** un `setInterval` en la interfaz no se congela con el bucle, no conoce el `dt` limitado ni la pausa, y obligaría a un `setState` de `ArcadePlayer` cada 50 ms.
- **Sí en el canvas, con una función pura compartida:** `features/arcade/lib/auto-repeat.ts` exporta `autoRepeatCount(heldBefore, dt, { delay, interval })`, que devuelve cuántas repeticiones caen en el tramo `(heldBefore, heldBefore + dt]` de tiempo mantenido (la primera a los `delay` segundos y luego una cada `interval`). Es genérica (sirve para otros juegos con cruceta) y se prueba sola, con tolerancia a errores de coma flotante. Cada fotograma, el canvas suma `dt` al tiempo mantenido de cada botón repetible que esté en `padHeld`, aplica tantas acciones como devuelva la función y pone a 0 el tiempo de los botones que ya no están.
- Los valores (0,17 / 0,05 s para ←/→ y 0,10 / 0,05 s para ↓) viven en una sola constante `PAD_REPEAT` de `features/arcade/falling-blocks/engine/controls.ts`, para ajustarlos tras probar en un móvil real (pregunta abierta 3).

---

## Cambios en el contrato y en los componentes compartidos

Todos son **opcionales y retrocompatibles**: METEOR STORM, BRICK BREAKER y NEON SNAKE no los usan y no cambian; NEON ASCENT recibe `padHeld` y lo ignora.

- **`features/arcade/model/arcade-game.ts`:** nuevo tipo `PadHeld = Readonly<Record<PadButton, boolean>>` (con `EMPTY_PAD_HELD` y `setPadHeld` en `features/arcade/lib/pad-presses.ts`, forma común a los specs 11–14 definida en SPEC 11) y prop opcional `padHeld?: PadHeld` en `ArcadeCanvasProps` ("botones del mando pulsados ahora; vacío en pausa o con el juego parado; START y SELECT nunca aparecen").
- **`features/player/components/Gamepad.tsx`:** prop opcional `onRelease?: (button: PadButton) => void`, llamada al soltar (`pointerup`, `pointercancel`, `lostpointercapture`); la pulsación sigue llegando por `onPress`. Los botones desactivados nunca se marcan, y la activación por teclado es una pulsación sin mantener.
- **`features/arcade/components/ArcadePlayer.tsx`:** marca el botón con `setPadHeld(held, button, true)` en `onPress` (puntero) y lo suelta en `onRelease`; vacía `padHeld` en `blur` y en `visibilitychange` a oculta, para que ningún botón se quede "pegado" repitiendo; y pasa al canvas `padHeld = paused || stopped ? EMPTY_PAD_HELD : held`, solo cuando hay `pad` (igual que `padPresses`). START y SELECT se filtran antes.
- **Coordinación con los specs móviles 11, 13 y 14** (escritos en paralelo): si alguno de ellos llega antes a `main` con un estado "mantenido" en el contrato (otro nombre u otra forma), este spec reutiliza el suyo en lugar de añadir `padHeld`. La regla de oro es una sola forma de leer botones mantenidos para todos los juegos.

---

## Pantalla de juego

Igual que NEON ASCENT (SPEC 10, "Pantalla de juego: mando virtual, HUD y barra de navegación"), con las decisiones del usuario que valen para todos los juegos:

- **Sin barra de navegación:** `"/juegos/falling-blocks/jugar"` se añade a `IMMERSIVE_PATHS` (`shared/lib/immersive-paths.ts`) y a su test. Se actualiza el comentario ("Today only NEON ASCENT").
- **HUD:** PAUSA / REANUDAR, ◀ REGRESAR AL ARCADE VAULT (prop `home`; vuelve a `/` sin confirmación y reinicia el reproductor), FIN y SALIR. **Sin COLORES**, porque el juego no tiene skins todavía. `hideLives`: el juego no tiene vidas, así que en escritorio no se muestra "Vidas —".
- **Mando:** siempre visible, en PC y en móvil, a **16 px** del borde inferior del CRT. Tema `classic` (cian). `brand` "FALLING BLOCKS". Leyenda en escritorio: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA". Sin `onGesture`: el juego no tiene sonido.
- **Canvas:** `touch-action: none` y `user-select: none` (estilo en línea o clase), para que arrastrar sobre el tablero no desplace la página ni seleccione nada. Tocar el canvas no hace nada (pregunta abierta 2). El canvas ignora el menú contextual.
- **Columna CONTROLS del canvas:** cuando el canvas recibe `padPresses` (es decir, hay mando), las filas pasan a nombrar teclas y botones: "← → mover", "↑ X A rotar", "↓ bajar", "Spc B caída", "P pausa". `fitFont` ya encoge el texto si no cabe en los 100 px de la columna. Sin mando, la columna sigue como hoy.

### Modo compacto (móvil vertical, ≤ 620 px)

- `FallingBlocksPlayer` pasa `compact`. Aplica el CSS de `.av-arena-compact` tal cual: márgenes de 8 px, HUD solo con botones (sin `.hud-stat`: la columna del canvas ya muestra SCORE, LINES y LEVEL), marco del CRT de 6 px sin `.crt-bottom`, mando compacto (sin tiras, etiquetas, START/SELECT ni leyenda; cruceta de 46 px por botón, A/B de 64 px) y presupuesto `COMPACT_CHROME_HEIGHT_PX = 354`.
- **HUD de 4 botones:** la rejilla de 6 columnas de SPEC 10 coloca PAUSA y ARCADE VAULT en 2 columnas cada una y FIN y SALIR en 3, lo que con 4 botones deja 2 columnas vacías en la primera fila. Nueva regla en el bloque compacto de `globals.css`: cuando `.hud-actions` no tiene un 5.º botón, todos ocupan 3 columnas (2×2: PAUSA | ARCADE VAULT / FIN | SALIR). Se escribe con `:has()` (`.hud-actions:not(:has(> :nth-child(5)))`) o con una clase de `Hud` según el número de botones; la altura sigue siendo de dos filas (≈ 112 px), así que el presupuesto no cambia. PAUSA ↔ REANUDAR no mueve ningún botón.
- **Tamaños previstos con la fórmula de `arena-fit`** (420×600, proporción 0,7):

| Viewport | Alto para la pantalla | Pantalla prevista | Ancho disponible |
| --- | --- | --- | --- |
| 390×844 | 844 − 354 = 490 | ≈ 343×490 | 362 |
| 390×664 (Safari con barra) | 310 | ≈ 217×310 | 362 |
| 360×640 | 286 | ≈ 200×286 | 332 |

  A 360×640 el tablero mide unos 143 px de ancho (casillas de ≈ 14 px): pequeño pero jugable con el mando, y se acepta igual que en NEON ASCENT. `hud-scale` sigue agrandando los textos del canvas (columna limitada a `MAX_PANEL_SCALE` 1,7).

### Móvil en horizontal

- Con `compact`, `ArcadePlayer` ya muestra "GIRA EL MÓVIL" + "FALLING BLOCKS SE JUEGA EN VERTICAL" y pausa con la acción `pause` cuando hay `pointer: coarse`, `screen.orientation.type` horizontal y el lado corto de la pantalla ≤ 620 px. Sin cambios de código: solo se verifica.
- Una tablet en horizontal (1024×768) juega sin aviso con la fórmula de escritorio (≈ 328×468) y el mando debajo.

### Escritorio

- 1440×900: sin barra de navegación; la pantalla llega a su tamaño lógico 420×600 (900 − 300 = 600); el mando, con A/B en la misma fila (`1fr auto 1fr`), queda en parte bajo el pliegue. Se acepta como en SPEC 10: en PC el control principal es el teclado.

---

## Estructura de archivos

```
features/arcade/model/arcade-game.ts                 # + PadHeld y prop opcional padHeld
features/arcade/lib/auto-repeat.ts (+ test)          # autoRepeatCount, genérica
features/player/components/Gamepad.tsx               # + onRelease opcional (forma común de SPEC 11)
features/arcade/components/ArcadePlayer.tsx          # guarda held y pasa padHeld (vacío en pausa o parado)
shared/lib/immersive-paths.ts (+ test)               # + "/juegos/falling-blocks/jugar"
app/globals.css                                      # HUD compacto de 4 botones en 2×2 (bloque SPEC 10)
features/arcade/falling-blocks/
  engine/controls.ts (+ controls.test.ts)            # KEY_ACTIONS (movido, sin cambios), PAD_ACTIONS, PAD_REPEAT, orden por fotograma
  engine/state.ts (+ state.test.ts)                  # + pieceLocked(prev, next), pura
  engine/render.ts                                   # columna CONTROLS con botones del mando cuando hay mando
  components/FallingBlocksCanvas.tsx                 # consume padPresses y padHeld; touch-action: none
  components/FallingBlocksPlayer.tsx                 # compact, home, hideLives y pad
docs/evidence/spec-12/                               # capturas revisadas + README
```

- **Cambios en el motor:** solo añadidos puros, sin tocar reglas. `controls.ts` reúne la asignación de teclas (movida desde el canvas, idéntica) y la del mando, para probarlas. `pieceLocked(prev, next)` devuelve `true` cuando entre dos estados se fijó una pieza (en el motor, la única forma de que cambie `next` es `lockPiece`), y la usa el canvas para el corte de ↓.
- `features/arcade/falling-blocks/` sigue sin importar nada de otro juego.
- Sin migración en `supabase/migrations/`.

---

## Plan de implementación

1. **Funciones puras (test primero).**
   - `auto-repeat.test.ts`: con `delay` 0,17 e `interval` 0,05, `autoRepeatCount(0, 0.1)` = 0; `(0.1, 0.1)` = 1; `(0.17, 0.05)` = 1; 20 pasos seguidos de `dt = 0.05` (1 s mantenido) suman 17 (repeticiones en 0,17, 0,22, …, 0,97); `dt = 0` da 0; nunca negativo.
   - `controls.test.ts`: `PAD_ACTIONS` asigna ←/→/↓/↑/A/B como en la tabla y START/SELECT a nada; solo ←, → y ↓ tienen `PAD_REPEAT`; `KEY_ACTIONS` es idéntico al de hoy; el orden por fotograma pone `hardDrop` el último.
   - `state.test.ts`: `pieceLocked` es `true` tras `hardDrop` y tras un `softDrop` que fija, y `false` tras mover, rotar o un paso que solo baja la pieza.
2. **Contrato y mando.** `PadHeld` y `padHeld`; `Gamepad.onRelease` (y `ArcadePlayer` vacía `padHeld` en `blur` y `visibilitychange`); `ArcadePlayer` pasa `padHeld`. Prueba manual: NEON ASCENT se juega igual que antes y los otros 3 juegos no cambian.
3. **Canvas.** `FallingBlocksCanvas` consume `padPresses` con `padPressDelta` (sincroniza su copia al montar, en cada `runId` y en pausa, como `NeonAscentCanvas`), aplica la autorrepetición con `padHeld` y el corte de ↓ con `pieceLocked`, en el orden fijo. `touch-action: none` y `user-select: none`. Columna CONTROLS con el mando.
4. **Pantalla.** `IMMERSIVE_PATHS` (+ test), `FallingBlocksPlayer` con `compact`, `home`, `hideLives` y `pad` (`labels`, `brand`, `legend`), y la regla 2×2 del HUD compacto en `globals.css`. Prueba manual en un móvil real por la Wi-Fi (`npm run dev -- -H 0.0.0.0` y `DEV_ALLOWED_ORIGINS` en `.env.local`).
5. **Verificación con Playwright** (contexto táctil `isMobile` + `hasTouch` para móvil) a 390×844, 390×664, 360×640, 844×390, 1024×768 y 1440×900. Desactivar animaciones, esperar `document.fonts.ready` y `scrollTo(0, 0)`. Capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/`; revisar cada una y copiar las relevantes a `docs/evidence/spec-12/player/<viewport>/` con un `README.md` (captura → qué muestra → veredicto) y las medidas en `measurements/*.json`. Incluir una partida completa jugada solo con toques (CDP `Input.dispatchTouchEvent`) hasta GAME OVER, GUARDAR y la fila en el Salón (o en `av_scores` sin Supabase).
6. **Documentación.** `CLAUDE.md`: la ruta de FALLING BLOCKS pasa a `IMMERSIVE_PATHS` y FALLING BLOCKS se juega con el mando y el modo compacto (mención junto a NEON ASCENT en Architecture); `padHeld` en el contrato. Marcar el punto en `references/to-do/TODO.md`. La tabla **Implemented games** no cambia.

---

## Criterios de aceptación

**Juego en móvil (390×844, táctil):**

- [x] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` terminan sin errores.
- [x] En `/juegos/falling-blocks/jugar` no hay `.av-nav` ni hueco donde estaba; el HUD empieza en y ≈ 8.
- [x] `document.documentElement.scrollWidth` ≤ 390 (hoy 396), y ≤ 360 a 360×640.
- [x] HUD (2×2: PAUSA | ARCADE VAULT / FIN | SALIR), pantalla y mando se ven a la vez sin desplazar: la pantalla mide **al menos 330 px de ancho** (≈ 343×490 previsto) y el borde inferior del mando queda ≤ 844. A 360×640, la pantalla mide al menos 190 px de ancho y el mando termina ≤ 640.
- [x] Los botones del HUD miden ≥ 44 px de alto, con ≥ 8 px de separación y letra de 10 px; pausar no mueve ningún botón. El CRT está a 16 px del mando.
- [x] Un toque en ← o → mueve la pieza exactamente una casilla; mantenerlo 1 s la lleva a la pared (repite tras 0,17 s cada 0,05 s); al soltar se detiene.
- [x] Mantener ↓ baja la pieza y suma 1 punto por fila; cuando la pieza se fija, la siguiente no baja sola hasta soltar y volver a pulsar ↓.
- [x] ↑ y A rotan una vez por pulsación (mantener no rota más); B suelta la pieza una sola vez aunque se mantenga.
- [x] Mantener ← y pulsar A a la vez mueve y rota; ← y → a la vez no repiten.
- [x] Se puede jugar una partida **entera solo con toques**: mover, rotar, bajar, soltar, completar al menos una línea, llegar a GAME OVER, escribir el nombre, GUARDAR y ver la puntuación en el Salón (o en `av_scores` sin Supabase).
- [x] Tocar o arrastrar sobre el canvas o el mando no desplaza la página, no hace zoom (`visualViewport.scale` 1) ni selecciona texto; ningún botón se queda marcado `.on` tras soltar.
- [x] PAUSA (y START en escritorio) congela el juego; las pulsaciones en pausa no hacen nada y, al reanudar con un botón aún pulsado, no hay un salto de varias casillas.
- [x] SELECT está atenuado y con `aria-disabled`; los demás botones tienen los `aria-label` de la tabla.
- [x] La columna CONTROLS del canvas nombra las teclas y los botones del mando y no se sale de la columna.

**Orientación y escritorio:**

- [x] A 844×390 (móvil girado) aparece "GIRA EL MÓVIL" / "FALLING BLOCKS SE JUEGA EN VERTICAL" y el juego queda en pausa; al volver a vertical sigue en pausa. Con el modal de GAME OVER abierto no aparece el aviso.
- [x] A 1024×768 táctil (tablet) no aparece el aviso y se juega con el mando.
- [x] A 1440×900: sin barra de navegación; pantalla de 420×600; HUD con Jugador, Puntuación y Nivel (sin Vidas) y los botones PAUSA, ◀ REGRESAR AL ARCADE VAULT, FIN y SALIR; mando completo con A/B en la misma fila y la leyenda; el ratón juega igual que el dedo.
- [x] REGRESAR AL ARCADE VAULT lleva a `/` sin confirmación y, al volver al juego, empieza una partida nueva.

**Sin regresiones:**

- [x] El teclado funciona exactamente igual que antes (←, →, ↓, ↑, X, Espacio, P, Escape, con la autorrepetición del sistema).
- [x] NEON ASCENT se juega y se ve igual (su HUD de 5 botones conserva su rejilla); METEOR STORM, BRICK BREAKER y NEON SNAKE siguen con barra de navegación, sin mando ni `.av-arena-compact`. *(Verificado: BRICK BREAKER y NEON SNAKE sin cambios; METEOR STORM ya es inmersivo por SPEC 11 y se ve igual que en esa rama.)*
- [x] No hay migración nueva y el leaderboard (`max_score` 10000000) no cambia.
- [x] La consola no muestra errores.

---

## Decisiones

- **Sí:** misma pantalla inmersiva que NEON ASCENT (sin `Nav`, PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR, mando siempre visible a 16 px, salir sin confirmación). Son decisiones del usuario del 2026-12-21 que valen para todos los juegos.
- **Sí:** ↑ y A rotan; B es la caída rápida. Paridad con el teclado (↑ rota, una tecla de acción suelta la pieza) y la acción más usada en el botón grande.
- **No:** ↑ como caída rápida (convención moderna del género). Rompería la paridad con el teclado, donde ↑ rota, y la leyenda tendría dos significados para la misma flecha.
- **Sí:** autorrepetición en el canvas con una función pura, no en el motor ni con temporizadores en `Gamepad` (ver "Autorrepetición: dónde vive").
- **Sí:** `padHeld` como prop opcional nueva, en lugar de cambiar `padPresses`: los contadores de SPEC 10 siguen sirviendo para "una acción por pulsación" y los juegos que no necesitan mantener no cambian.
- **Sí:** corte de ↓ tras fijar una pieza, solo en el mando. En táctil no se nota si el dedo sigue apoyado; con teclado el retardo de repetición del sistema (≈ 0,5 s) ya lo hace raro.
- **No:** autorrepetición propia para el teclado. El usuario pidió que el teclado no cambie.
- **Sí:** modo compacto y aviso "GIRA EL MÓVIL", porque el canvas es vertical (420×600) como el de NEON ASCENT y en horizontal el tablero mediría 168×240.
- **Sí:** HUD compacto en 2×2 cuando no hay COLORES, sin cambiar el presupuesto de 354 px.
- **No:** gestos en el canvas (tocar para rotar, deslizar para mover). El mando cubre todas las acciones y evita toques accidentales sobre el tablero.

---

## Riesgos

- **Contrato compartido en paralelo.** Los specs 11, 13 y 14 pueden añadir su propia forma de "botón mantenido" (por ejemplo, para el empuje de METEOR STORM o la pala de BRICK BREAKER). **Mitigación:** el que llegue primero a `main` fija el nombre y la forma; los demás lo reutilizan (ver "Cambios en el contrato").
- **Botón "pegado".** Si el navegador no envía `pointerup` (cambio de app, notificación), la pieza seguiría moviéndose. **Mitigación:** `Gamepad` vacía `held` en `pointercancel`, `lostpointercapture`, `blur` y `visibilitychange`, y `ArcadePlayer` pasa vacío en pausa.
- **Valores de repetición.** 0,17 / 0,05 s pueden sentirse lentos o nerviosos en un móvil real. **Mitigación:** una sola constante `PAD_REPEAT`; ajustar tras la prueba en dispositivo y anotarlo en la evidencia.
- **Pantallas bajas.** A 360×640 el tablero mide ≈ 143 px de ancho. **Mitigación:** se acepta como en NEON ASCENT; si la prueba real lo hace injugable, la pregunta abierta 5 propone ganar ≈ 52 px con el HUD en una fila.
- **`:has()`** en la regla 2×2. Está en todos los navegadores actuales; si da problemas, `Hud` añade una clase según el número de botones.

---

## Lo que no entra en este spec

- Skins de FALLING BLOCKS y el botón COLORES / SELECT: los define el spec del sistema de skins (agente `skin-designer`), que llegará aparte; cuando exista, FALLING BLOCKS pasará `skin` y el HUD volverá a la rejilla de 5 botones.
- Rotación antihoraria y reserva de pieza (*hold*): son cambios de reglas (ver preguntas 1 y 4).
- Gestos táctiles sobre el canvas.
- Vibración (`navigator.vibrate`) al fijar o limpiar líneas.
- Áreas seguras (notch), manifest y PWA: van en el spec de PWA de la plataforma.
- Los otros juegos: METEOR STORM, BRICK BREAKER y NEON SNAKE tienen sus propios specs móviles (11, 13, 14).
- Leaderboard: sin migración ni cambios.

---

## Preguntas abiertas

> **Decididas el 2026-12-21:** se aceptan todas las recomendaciones de abajo. Lo que queda fuera (vista horizontal con el mando a los lados, giro antihorario, sacar la bola con A o B, hiperespacio, disparo automático) pasa a un spec compartido futuro o a `game-expander`.

1. **¿Añadir rotación antihoraria (B o una tecla Z)?** Muchos juegos del género la tienen y en táctil ahorra dos rotaciones. **Recomendación:** no en este spec. Es una regla nueva del motor (`rotateCCW` con sus desplazamientos y tests) y cambiaría B; pasarla a `game-expander` como expansión y, si se acepta, B pasaría a rotar al revés y la caída rápida a ↑ o a una pulsación larga.
2. **¿Gestos sobre el canvas (tocar = rotar, deslizar = mover/soltar)?** **Recomendación:** no por ahora. El mando ya cubre todo; los gestos se pueden añadir en otro spec si la prueba real muestra que el pulgar prefiere el tablero.
3. **¿Valores definitivos de la autorrepetición?** **Recomendación:** empezar con 0,17 s de retardo y 0,05 s de intervalo (←/→) y 0,10 / 0,05 s (↓), probar en un móvil real durante la verificación y ajustar solo `PAD_REPEAT`.
4. **¿Reserva de pieza (*hold*) en SELECT?** SELECT queda libre y sería un buen sitio. **Recomendación:** no; es una mecánica nueva y SELECT está reservado para COLORES cuando llegue el sistema de skins.
5. **¿HUD compacto en una sola fila para ganar ≈ 52 px de pantalla?** A 360 px "REANUDAR" no cabe en un cuarto del ancho. **Recomendación:** 2×2 en este spec; revisar en la verificación si a 390 px cabe en una fila con etiquetas más cortas.
6. **¿Llevar el corte de ↓ tras fijar también al teclado?** **Recomendación:** no; el usuario pidió el teclado sin cambios.
