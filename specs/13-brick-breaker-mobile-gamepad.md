# SPEC 13 — BRICK BREAKER jugable en móvil con el mando virtual

> **Estado:** Aprobado
> **Depende de:** SPEC 08, SPEC 10
> **Fecha:** 2026-12-21
> **Nota de implementación:** se implementó sobre SPEC 16, así que los botones mantenidos no llegan al canvas como una prop `padHeld` (la que describe este spec), sino por el mismo `PadBus` que las pulsaciones: `padBus.held()` (y `hold` / `releaseAll` en `ArcadePlayer`). El comportamiento es el descrito. Ver `docs/evidence/spec-13/README.md` (Integración con SPEC 16).
> **Objetivo:** Que `brick-breaker` se juegue entero en un móvil de 390 px sin teclado ni ratón, con la pantalla inmersiva de NEON ASCENT (sin barra de navegación, mando virtual bajo el CRT, modo compacto y aviso "GIRA EL MÓVIL"), sin cambiar cómo se juega con teclado y ratón.

---

## Por qué existe este spec

La plataforma decidió el 2026-12-21 que **todos los juegos deben poder jugarse en móvil**. SPEC 10 construyó las piezas para eso (mando `Gamepad`, `padPresses`, modo compacto, `IMMERSIVE_PATHS`, botón REGRESAR AL ARCADE VAULT), pero solo las usa NEON ASCENT. BRICK BREAKER sigue con la pantalla de escritorio.

Estado actual, medido con el build de producción el 2026-12-21 (capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/brick-breaker-before.png` y `brick-breaker-touch-drag-left.png`):

| Viewport | Medida | Problema |
| --- | --- | --- |
| 390×844 táctil | canvas 310×233, `scrollWidth` 396 | Ningún control táctil. Arrastrar el dedo por el canvas no mueve la pala. |
| 360×640 táctil | canvas 280×210, `scrollWidth` 396 | Igual. |
| 844×390 táctil | canvas 320×240 bajo el pliegue (empieza en y = 237), `scrollWidth` 919 | El canvas no cabe y la barra de navegación desborda. |
| 1440×900 | canvas 800×600, barra de navegación visible | Correcto con teclado y ratón. |

**El juego hoy no se puede jugar en táctil.** `BrickBreakerCanvas` solo escucha `mousemove`. Un toque suelto genera un `mousemove` de compatibilidad y teletransporta la pala una vez. Arrastrar el dedo no genera `mousemove`, así que la pala no sigue al dedo. Tampoco hay botones en pantalla. Es un fallo **Bloqueante** según el criterio de la plataforma.

---

## Alcance

**Entra:**

- Pantalla inmersiva en `/juegos/brick-breaker/jugar`: sin `Nav`, con PAUSA, REGRESAR AL ARCADE VAULT, FIN y SALIR en el HUD.
- Mando virtual bajo el CRT, a 16 px, en PC y en móvil.
- Cruceta ← → con semántica de **mantener pulsado**: una pieza compartida nueva (`padHeld`) porque `padPresses` solo cuenta pulsaciones.
- Arrastre táctil en el canvas: la pala sigue al dedo, como hoy sigue al ratón.
- Modo compacto en móvil vertical (≤ 620 px) y aviso "GIRA EL MÓVIL" en teléfonos en horizontal.
- Rejilla del HUD compacto para 4 botones (sin COLORES).
- Tests de la lógica pura nueva y verificación con Playwright en `docs/evidence/spec-13/`.

**No entra (para specs futuros):**

- Skins de BRICK BREAKER y el botón COLORES. Van en el spec del sistema de skins.
- Diseño "consola" en horizontal (cruceta a un lado y A/B al otro del CRT). Ver Pregunta abierta 2.
- Saque manual de la pelota u otra acción para A/B. Ver Pregunta abierta 1.
- Cambios de leaderboard o migraciones: **este spec no toca Supabase**. `max_score` sigue en 2080 y la fila de `games` no cambia.
- PWA, `viewportFit: "cover"` y áreas seguras.

---

## Modelo de datos

El motor (`features/arcade/brick-breaker/engine/`) **no cambia**. `BrickBreakerInput` ya tiene lo que hace falta:

```ts
// engine/state.ts (sin cambios)
export type BrickBreakerInput = { left: boolean; right: boolean; pointerX: number | null };
```

- `left` / `right`: la pala se mueve a `PADDLE.speed` (400 px lógicos/s) mientras están a `true`.
- `pointerX`: centra la pala en esa x lógica. Se aplica **después** de `left`/`right`, así que gana si llegan los dos en el mismo paso.
- Con `left` y `right` a la vez, la pala no se mueve (resta y suma lo mismo).

Lo nuevo está en el contrato compartido del canvas:

```ts
// features/arcade/model/arcade-game.ts
/** Botones del mando que el jugador mantiene pulsados ahora mismo. */
export type PadHeld = Readonly<Record<PadButton, boolean>>;

export type ArcadeCanvasProps = {
  // ...igual que hoy, más:
  /** Opcional (SPEC 13): solo con `pad`. Todo a false en pausa, parado o sin dedos. */
  padHeld?: PadHeld;
};
```

```ts
// features/arcade/lib/pad-presses.ts
export const EMPTY_PAD_HELD: PadHeld; // todo a false, congelado
export function setPadHeld(held: PadHeld, button: PadButton, down: boolean): PadHeld; // devuelve el mismo objeto si no cambia
```

- `padPresses` (pulsaciones contadas) sigue igual y sirve para acciones sueltas. `padHeld` sirve para acciones continuas. Un canvas puede usar uno, otro o los dos.
- `padHeld` solo cambia al pulsar o soltar un botón, nunca en cada fotograma, así que cabe en estado de React.

---

## Asignación de controles

| Entrada | Acción | Hoy |
| --- | --- | --- |
| ← / → del teclado (mantener) | mover la pala a 400 px/s | igual |
| Ratón sobre el canvas | centrar la pala en el puntero | igual (pasa de `mousemove` a `pointermove`) |
| **Dedo sobre el canvas** (tocar y arrastrar) | centrar la pala bajo el dedo, también si el dedo sale del canvas | **nuevo** |
| **← / → de la cruceta** (mantener) | mover la pala a 400 px/s, igual que el teclado | **nuevo** |
| ↑ / ↓ de la cruceta | sin función: atenuados y `aria-disabled` | — |
| A / B | sin función: atenuados y `aria-disabled` (la pelota sale sola, como en el original) | — |
| START | pausa / reanuda (igual que PAUSA, P y Escape) | — |
| SELECT | sin función (no hay skins): atenuado, como ya hace `ArcadePlayer` sin `skin` | — |

- **Velocidad con la cruceta:** la misma que el teclado (400 px lógicos/s, unos 181 px de pantalla/s a 362 px de ancho). Así el leaderboard es justo entre teclado y mando. A nivel 5 la pelota baja a 438 px/s y la pala cruza el campo en 1,8 s, igual que hoy con teclado.
- **Teclado y cruceta a la vez:** se suman con OR (`ArrowLeft || padHeld.left`).
- **Dedo y cruceta a la vez:** gana el dedo, por el orden del motor. Es el mismo caso que ratón y teclado hoy.
- **Arrastre en el canvas:** posición absoluta, como el ratón. El canvas no tiene otros toques, así que no hay conflicto con gestos.
- **Etiquetas accesibles:** `left` "Mover la pala a la izquierda", `right` "Mover la pala a la derecha", `start` "Pausa".
- **Leyenda en PC:** "← → MOVER LA PALA · RATÓN O DEDO SOBRE LA PANTALLA · P PAUSA".

---

## Pantalla de juego

Se reutiliza tal cual lo que SPEC 10 dejó en `ArcadePlayer`. `BrickBreakerPlayer` pasa:

```tsx
<ArcadePlayer game={game} Canvas={BrickBreakerCanvas} compact home pad={PAD} />
```

- Sin `arena`: el valor por defecto ya es 800×600.
- Sin `skin`: no hay botón COLORES y SELECT queda atenuado.
- Sin `hideLives`: el juego tiene vidas. En escritorio el HUD sigue mostrando "Vidas".
- `PAD = { disabled: ["up", "down", "a", "b"], labels, brand: "BRICK BREAKER", legend }`, sin `onGesture` (ver Riesgos, sonido en iOS).

### 1. Sin barra de navegación

Se añade `"/juegos/brick-breaker/jugar"` a `IMMERSIVE_PATHS` (`shared/lib/immersive-paths.ts`) y a su test. El pie y el fondo se mantienen, igual que en NEON ASCENT.

### 2. HUD

Orden: PAUSA / REANUDAR, ◀ REGRESAR AL ARCADE VAULT, FIN, SALIR. Las salidas no piden confirmación.

**Rejilla compacta con 4 botones.** La regla actual de SPEC 10 da 2 columnas de 6 a PAUSA, COLORES y ARCADE VAULT, y 3 a FIN y SALIR. Sin COLORES, FIN no cabe en la primera fila y quedan 2 columnas vacías. Se añade al bloque SPEC 10 de `globals.css`:

- Si `.hud-actions` tiene 4 botones, cada uno ocupa 3 columnas: rejilla de 2×2 (PAUSA | ARCADE VAULT / FIN | SALIR).
- PAUSA ↔ REANUDAR no mueve ningún botón.
- Se detecta con `:has()` (ya se usa en ese bloque), sin tocar `Hud.tsx`.
- Es una regla compartida: sirve también a los juegos sin skins de los specs 11, 12 y 14. Si uno de ellos la añade antes, este spec la reutiliza.

### 3. Modo compacto en vertical (≤ 620 px)

Se reutiliza `.av-arena-compact` sin cambios de fórmula: marco del CRT de 6 px, sin `.crt-bottom`, HUD sin la fila de datos (el HUD del canvas ya muestra "Score", "Nivel" y una bola por vida, escalados con `hud-scale`) y mando compacto (cruceta + A/B, ≈ 190 px, sin START/SELECT).

En un canvas apaisado el ancho manda: `(alto − 354) × 4/3` es mayor que el ancho disponible en todos los móviles verticales comunes. Presupuesto a 390×844:

| Pieza | Alto (px) |
| --- | --- |
| Margen superior | 8 |
| HUD 2×2 (2 × 44 + 8 + 2 × 8 de relleno + borde) | ≈ 106 |
| Margen del HUD | 8 |
| CRT: canvas 362×271,5 + 2 × 6 de marco | ≈ 284 |
| Separación CRT → mando | 16 |
| Mando compacto | ≈ 190 |
| Margen inferior | 8 |
| **Total** | **≈ 620** (sobran ≈ 224) |

A 360×640: canvas 332×249, total ≈ 597. A 390×664 (Safari con barra): igual que a 390×844, cabe.

- El canvas pasa de 310 a 362 px de ancho a 390 (+17 %). La pala se ve de ≈ 37 px y la pelota de ≈ 7 px.
- La docstring de `compact` en `ArcadePlayer` dice "para juegos verticales". Se cambia a "para pantallas estrechas en vertical", porque ahora la usa también un juego apaisado.

### 4. Teléfono en horizontal: aviso "GIRA EL MÓVIL"

Se reutiliza el aviso de SPEC 10 sin cambios: con `compact`, `pointer: coarse`, `screen.orientation` horizontal y lado corto ≤ 620 px, aparece "GIRA EL MÓVIL / BRICK BREAKER SE JUEGA EN VERTICAL" y el juego se pausa (acción `pause`). No aparece con el juego parado ni con el modal abierto. Las tablets en horizontal juegan sin aviso.

Motivo: a 844×390, con el mando debajo, el canvas quedaría en 320×240 (el mínimo de `arena-fit`) y la página mediría unos 815 px. Hay que desplazarse para ver el mando. En vertical, el canvas mide 362×271 y todo cabe a la vez. Un diseño horizontal con el mando partido a los lados del CRT daría un canvas de ≈ 482×362. Es mejor, pero es una pieza compartida nueva (Pregunta abierta 2).

### 5. PC (> 620 px)

- Mando completo en una fila (regla `1fr auto 1fr` de SPEC 10), con START y SELECT y la leyenda.
- A 1440×900, sin la barra de navegación, el canvas sigue a 800×600 y el mando empieza por encima del borde inferior. La leyenda puede quedar bajo el pliegue: se acepta, como en SPEC 10, porque en PC el control principal es el teclado.
- El ratón y el teclado funcionan exactamente igual que hoy.

### 6. Entrada en el canvas

- `pointermove` sustituye a `mousemove`. Para el ratón se comporta igual (también se dispara sin pulsar).
- `pointerdown` (cualquier tipo): fija `pointerX`, llama a `preventDefault` (no se disparan eventos de ratón de compatibilidad) y captura el puntero con `setPointerCapture`, para que el arrastre siga si el dedo sale del canvas.
- El botón derecho del ratón no hace nada (`e.button !== 0`).
- En pausa se ignora (igual que hoy, el efecto depende de `paused`).
- En el `<canvas>`: `touch-action: none`, `user-select: none`, `-webkit-user-select: none` y `-webkit-touch-callout: none`. No hay zoom, ni desplazamiento, ni selección al arrastrar.

### 7. Mantener pulsado (pieza compartida)

- Forma común a los specs 11–14 (definida en SPEC 11, «Flujo de los botones mantenidos»): `Gamepad` acepta un callback opcional `onRelease?: (button: PadButton) => void`; la pulsación sigue llegando por `onPress`.
  - `onRelease` se llama en `pointerup`, `pointercancel` y `lostpointercapture`, los mismos sitios donde hoy se quita `.on`; puede llegar dos veces por pulsación, así que el consumidor es idempotente.
  - La activación por teclado (Enter/Espacio sobre un botón enfocado) es una pulsación sin mantener: `ArcadePlayer` solo marca como mantenidos los botones pulsados con el puntero. Así ningún botón se queda pulsado.
  - Al perder el foco la ventana (`blur`) o al ocultarse la pestaña (`visibilitychange`), `ArcadePlayer` vacía `padHeld` (`EMPTY_PAD_HELD`).
- `ArcadePlayer` guarda `padHeld` con `setPadHeld`:
  - Las liberaciones se aplican siempre.
  - Las pulsaciones solo cuentan para cruceta, A y B, y solo con el juego en marcha (mismo filtro que `padPresses`).
  - Al canvas le pasa `EMPTY_PAD_HELD` mientras `paused || stopped`, y `padHeld` en otro caso. Al reanudar, un botón que siguió pulsado durante la pausa vuelve a contar.
- `BrickBreakerCanvas` guarda `padHeld` en un ref y lo lee en cada fotograma: `left: keys.isDown("ArrowLeft") || padHeld.left`.

`padPresses` no se usa en este juego: no hay acciones sueltas.

---

## Estructura de archivos

```
features/arcade/model/arcade-game.ts                 # + PadHeld y prop opcional padHeld
features/arcade/lib/pad-presses.ts (+ test)          # + EMPTY_PAD_HELD y setPadHeld
features/player/components/Gamepad.tsx               # + onRelease opcional (forma común de SPEC 11)
features/arcade/components/ArcadePlayer.tsx          # estado padHeld; lo pasa al canvas con pad; docstring de compact
features/arcade/brick-breaker/components/BrickBreakerCanvas.tsx   # pointer events, touch-action, padHeld en el bucle
features/arcade/brick-breaker/components/BrickBreakerPlayer.tsx   # compact, home, pad
features/arcade/brick-breaker/engine/state.test.ts   # + 2 tests de la semántica que usa el mando
shared/lib/immersive-paths.ts (+ test)               # + /juegos/brick-breaker/jugar
app/globals.css                                      # bloque SPEC 10: rejilla 2×2 del HUD compacto con 4 botones
docs/evidence/spec-13/                               # capturas revisadas + README
```

- `features/arcade/brick-breaker/engine/` no cambia salvo los tests.
- Ningún archivo de `supabase/` cambia.
- NEON ASCENT no pasa `onRelease` ni lee `padHeld`, así que no cambia.

---

## Plan de implementación

1. **`padHeld` puro (test primero).** En `pad-presses.test.ts`:
   - `EMPTY_PAD_HELD` tiene los 8 botones a `false`.
   - `setPadHeld` devuelve un objeto nuevo al cambiar y el mismo objeto si no cambia.

   Añadir `PadHeld` y la prop opcional al contrato. `npm test` pasa.
2. **Tests del motor (sin cambiar el motor).** En `state.test.ts`:
   - Con `left` y `right` a la vez durante 1 s, `paddleX` no cambia.
   - Con `left: true` y `pointerX: 600` en el mismo paso, la pala queda centrada en 600.
3. **`Gamepad.onRelease`.** Llamado al soltar; los botones activados por teclado nunca quedan mantenidos, y `ArcadePlayer` vacía `padHeld` en `blur`/`visibilitychange`. Prueba manual en NEON ASCENT: se juega igual.
4. **`ArcadePlayer`.** Estado `padHeld`, filtro de pausa/parado y prop al canvas solo con `pad`. Docstring de `compact`. Prueba manual: los otros juegos no cambian.
5. **`BrickBreakerCanvas`.** `pointermove` + `pointerdown` con captura, estilos táctiles en el `<canvas>` y `padHeld` en el bucle. Prueba manual en PC: el ratón y las flechas se comportan igual.
6. **Pantalla inmersiva.** `BrickBreakerPlayer` con `compact home pad={PAD}`, la ruta en `IMMERSIVE_PATHS` (+ test) y la rejilla 2×2 en `globals.css`. Prueba manual a 390×844 y 1440×900.
7. **Evidencia.** Capturas en `.playwright-screenshots/player/mobile-gamepad/<viewport>/brick-breaker-*.png`. Revisarlas una a una, copiar las relevantes a `docs/evidence/spec-13/player/<viewport>/` y escribir `docs/evidence/spec-13/README.md` (captura → qué muestra → veredicto). Incluir las de "antes" ya tomadas.

---

## Criterios de aceptación

Verificación con Playwright (`playwright-core` + Chromium) sobre `npm run build && npx next start`. Contextos táctiles con `isMobile`, `hasTouch` y `pointer: coarse`. Animaciones desactivadas, `document.fonts.ready` y `scrollTo(0, 0)` antes de cada captura.

**Pantalla**

- [x] En `/juegos/brick-breaker/jugar` no existe `.av-nav` en ningún viewport. En `/juegos/brick-breaker` sí existe.
- [x] El HUD muestra PAUSA, REGRESAR AL ARCADE VAULT ("ARCADE VAULT" a ≤ 620 px), FIN y SALIR, y no muestra COLORES.
- [x] REGRESAR lleva a `/` y SALIR a `/juegos/brick-breaker`, sin confirmación. Al volver a la ruta empieza una partida nueva.
- [x] La separación entre el borde inferior del CRT y el mando mide 16 px (±1).

**390×844 táctil**

- [x] `document.documentElement.scrollWidth` ≤ 390.
- [x] El canvas mide ≥ 355 px de ancho y mantiene 4:3 (±1 px).
- [x] El borde inferior de `.av-gamepad` está a ≤ 844 px sin desplazar: HUD, canvas y mando se ven a la vez.
- [x] Los 4 botones del HUD forman una rejilla 2×2. Cada uno mide ≥ 44 px de alto, con ≥ 8 px de separación.
- [x] PAUSA ↔ REANUDAR no mueve la caja de ningún botón (diferencia de `getBoundingClientRect` = 0).
- [x] No se ve la fila START/SELECT. ↑, ↓, A y B tienen `aria-disabled="true"`.

**360×640 táctil**

- [x] `scrollWidth` ≤ 360, canvas ≥ 325 px de ancho y borde inferior del mando ≤ 640.

**844×390 táctil**

- [x] Durante la partida se ve "GIRA EL MÓVIL" y el juego está en pausa. Con el modal de GAME OVER abierto, el aviso no aparece.
- [x] `scrollWidth` ≤ 844: la barra de navegación ya no desborda.

**1440×900 (ratón y teclado)**

- [x] El canvas mide 800×600.
- [x] La cruceta, START/SELECT y A/B están en una sola fila. El borde superior de `.av-gamepad` está a < 900 px.
- [x] Mover el ratón sobre el canvas centra la pala en el puntero. ← y → la mueven. P, Escape, START y PAUSA pausan y reanudan.
- [x] Clic mantenido en ← de la cruceta mueve la pala. Al soltar, para.

**Táctil (390×844)**

- [x] Arrastrar el dedo por el canvas lleva la pala bajo el dedo. Su centro, leído con `getImageData` en la fila de la pala, queda a ≤ 2 % del ancho del canvas de la x del dedo.
- [x] Si el dedo sale del canvas durante el arrastre, la pala sigue al dedo (limitada a las paredes).
- [x] Durante el arrastre: `scrollY` sigue en 0, `visualViewport.scale` sigue en 1 y no hay texto seleccionado.
- [x] Mantener ← de la cruceta 1 s mueve la pala hasta la pared o unos 400 px lógicos. Al soltar, la pala se detiene en el siguiente fotograma.
- [x] Si el dedo se desliza fuera del botón mientras lo mantiene y se levanta fuera, la pala también se detiene (el botón pierde `.on`).
- [x] En pausa, mantener ← no mueve la pala. Al reanudar con el dedo aún pulsado, la pala vuelve a moverse.
- [x] Una partida completa (perder las 3 vidas) se juega solo con táctil y termina en el modal de GAME OVER. GUARDAR y JUGAR DE NUEVO funcionan con toques.

**Regresiones**

- [ ] NEON ASCENT se juega igual: cruceta, A/B, START y COLORES. Su canvas no recibe `padHeld`.
- [x] Los juegos que aún no tengan su spec móvil siguen con la barra de navegación y sin mando.
- [x] `npm test`, `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan.
- [x] `docs/evidence/spec-13/README.md` existe con su tabla de capturas y veredictos.

---

## Decisiones

- **Sí:** reutilizar `compact`, `home`, `pad`, el aviso de rotación e `IMMERSIVE_PATHS` de SPEC 10 sin cambiar fórmulas. El canvas apaisado solo hace que manden el ancho en vez del alto.
- **Sí:** jugar en vertical en el teléfono y avisar en horizontal. Con el mando debajo, el vertical da el canvas más grande de los dos (362×271 frente a 320×240) y todo se ve sin desplazar.
- **No:** diseño horizontal con el mando a los lados del CRT en este spec. Da más canvas, pero es una pieza nueva del reproductor compartido que beneficia también a METEOR STORM y NEON SNAKE. Va en su propio spec (Pregunta 2).
- **Sí:** `padHeld` como prop opcional nueva, en vez de deducir el "mantener" de `padPresses`. Los contadores no dicen cuándo se suelta un botón.
- **Sí:** `onRelease` separado de `onPress` en `Gamepad` (forma común de los specs 11–14). NEON ASCENT y los juegos de acciones sueltas no cambian, y el teclado no deja botones pegados.
- **Sí:** la cruceta a 400 px/s, como el teclado. El leaderboard no distingue cómo se jugó.
- **No:** turbo con A/B ni aceleración progresiva. Rompería la igualdad con el teclado y cambiaría el juego original.
- **Sí:** arrastre absoluto en el canvas, como el ratón. Es el control natural de un rompeladrillos táctil y no necesita cambiar el motor.
- **No:** arrastre relativo (la pala se mueve lo que se mueve el dedo). Es distinto del ratón y necesitaría estado nuevo en el canvas.
- **Sí:** A, B, ↑ y ↓ atenuados. El original no tiene saque ni disparo, y la pelota sale sola.
- **No:** anclar el mando al borde inferior de la pantalla. Sobran ≈ 224 px a 390×844, pero cambiaría la disposición compartida con NEON ASCENT. Se puede revisar con datos de un móvil real.
- **No:** cambios en Supabase, `max_score` ni el catálogo.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un botón de la cruceta se queda "mantenido" (se pierde el `pointerup`) y la pala se va sola contra la pared. | Captura de puntero, liberación en `pointercancel` y `lostpointercapture`, suelta todo en `blur`/`visibilitychange`, y `EMPTY_PAD_HELD` en pausa. Hay un criterio de aceptación para soltar fuera del botón. |
| La pelota de ≈ 7 px es difícil de seguir a 362 px de ancho. | Es el tamaño máximo en vertical. El diseño horizontal (Pregunta 2) la llevaría a ≈ 9,6 px. Se valora con un móvil real en la verificación. |
| El dedo tapa la pala al arrastrar. | El dedo puede ir bajo la pala o fuera del canvas gracias a la captura de puntero. La cruceta es la alternativa sin tapar. |
| Sonido mudo en iOS: `HTMLAudioElement.play()` fuera de un gesto. | Hoy pasa igual con el ratón. Se comprueba en un iPhone real. Si falla, un fix aparte desbloquea el audio con `pad.onGesture` y el `pointerdown` del canvas (como `unlockAscentAudio`). No bloquea jugar. |
| Los specs 11, 12 y 14 (en paralelo) definen también "mantener pulsado" o la rejilla de 4 botones con otra forma. | `padHeld`, `onRelease` y la rejilla 2×2 se describen como piezas compartidas. El primero que se implemente las crea y los demás las reutilizan. Antes de implementar, revisar qué ha entrado en `main`. |
| `pointermove` cambia el comportamiento del ratón en PC. | Para el ratón, `pointermove` se dispara igual que `mousemove`. Hay un criterio de aceptación de escritorio. |
| `:has()` no existe en navegadores antiguos. | Ya se usa en el bloque SPEC 10. Sin `:has()` la rejilla vuelve a la regla de 5 botones: se ve con un hueco, pero se puede usar. |

---

## Lo que **no** entra en este spec

- Skins de BRICK BREAKER y el botón COLORES (spec del sistema de skins).
- Diseño horizontal "consola" del reproductor.
- Saque manual, turbo u otras acciones para A/B.
- Desbloqueo del audio en iOS, salvo que la verificación lo encuentre roto (entonces, fix aparte).
- Leaderboard, migraciones y `max_score`.
- PWA, áreas seguras y `viewportFit: "cover"`.
- Los demás juegos (specs 11, 12 y 14).

Cada uno de estos puntos, si llega, irá en su propio spec.

---

## Preguntas abiertas

> **Decididas el 2026-12-21:** se aceptan todas las recomendaciones de abajo. Lo que queda fuera (vista horizontal con el mando a los lados, giro antihorario, sacar la bola con A o B, hiperespacio, disparo automático) pasa a un spec compartido futuro o a `game-expander`.

1. **¿A y B hacen algo?** Hoy la pelota sale sola tras perder una vida, así que A y B no tienen acción.
   - **Opción a:** dejarlos atenuados.
   - **Opción b:** añadir un "saque": la pelota espera en la pala hasta pulsar A (o Espacio). Da un respiro al jugador táctil, pero cambia el juego original y su motor.
   - **Recomendación:** opción a en este spec. El saque, como idea para `game-expander`.
2. **¿Diseño horizontal en teléfonos?** Con la cruceta a la izquierda y A/B a la derecha del CRT, a 844×390 el canvas mediría ≈ 482×362 en vez de 362×271 en vertical.
   - **Recomendación:** aviso "GIRA EL MÓVIL" ahora, y un spec compartido del reproductor para los tres juegos apaisados (METEOR STORM, BRICK BREAKER y NEON SNAKE) cuando estén cerrados los specs 11–14.
3. **¿Arrastre en el canvas además de la cruceta?** El usuario pidió el mando, y el arrastre es un control extra.
   - **Recomendación:** sí. Es el control más natural para este juego, cuesta pocas líneas, no cambia el motor y el ratón ya funciona así.
4. **Velocidad de la pala con la cruceta.**
   - **Recomendación:** 400 px/s, igual que el teclado. Revisarlo solo si las partidas con un móvil real muestran que no llega a tiempo en el nivel 5.
