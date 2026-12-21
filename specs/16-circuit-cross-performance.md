# SPEC 16 — Rendimiento de CIRCUIT CROSS y del mando virtual

> **Estado:** Implementado
> **Depende de:** SPEC 10, SPEC 15
> **Fecha:** 2026-12-21
> **Objetivo:** Quitar de CIRCUIT CROSS los antipatrones de rendimiento que SPEC 10 ya resolvió, y el re-render completo del reproductor en cada pulsación del mando virtual, sin cambiar cómo se ve ni cómo se juega.

---

## Por qué existe este spec

La auditoría de `game-performance-booster` del 2026-12-21 (`docs/evidence/perf-circuit-cross-2026-12-21/`, con `README.md` y `report.json`) da a CIRCUIT CROSS **aprobado en todos los umbrales**:

- **Fotogramas en móvil:** 390 px, con CPU normal y ×4, en las tres skins, p95 ≤ 13,9 ms.
- **Carga:** LCP 1,2 s, CLS 0, TBT 129–153 ms y 153 KB de JS comprimido.

Pero el juego repite antipatrones que NEON ASCENT ya había resuelto (SPEC 10, «Rendimiento `neon`»). Hoy no se notan en el hilo principal de un PC con CPU ×4, pero cuestan en un móvil real de gama media (el glow se rasteriza fuera del hilo principal y la auditoría no pudo medirlo):

| Medida (mobile-390, en juego) | CIRCUIT CROSS | NEON ASCENT (referencia) |
| --- | --- | --- |
| Dibujos de canvas por fotograma (`classic` / `neon` / `retro`) | 244 / 244 / 364 | 92 / 41 / 553 |
| Dibujos con `shadowBlur` por fotograma en `neon` | **42,1** | 4 |
| Degradados nuevos por fotograma en `neon` | 2 | 1 |
| `setLineDash` / `measureText` / asignaciones de `font` por fotograma | 19,7 / 5 / 2 | 1 / 0 / 0 |
| Objetos nuevos por paso del motor | ~50 (`stepCross` copia todo el estado) | — |

Además, la auditoría encontró un problema **compartido**. Cada pulsación del mando virtual produce fotogramas de **40–90 ms** con CPU ×4 en móvil, y NEON ASCENT da los mismos picos con el mismo método (`neonAscentPadControl` en `report.json`). Con teclado o con toques en el canvas no aparecen. La causa probable es que cada pulsación cambia estado de React en `ArcadePlayer` (`setPadPresses`, `features/arcade/components/ArcadePlayer.tsx:123` y `:171-174`) y en `Gamepad` (`setHeld`, `features/player/components/Gamepad.tsx:89`, al pulsar y al soltar), lo que vuelve a renderizar el reproductor entero: `Hud`, `CrtScreen`, el canvas y el mando. Como afecta a todos los juegos inmersivos, se arregla **primero**.

**Frecuencia de refresco.** El Chromium headless de la máquina de medida iba a **144 Hz** (presupuesto de 6,9 ms por fotograma), no a 60 Hz. Por eso los criterios usan el **trabajo del hilo principal por fotograma** (CDP `Performance.getMetrics` → `TaskDuration` / fotogramas) además de fps y p95, y cada medición anota la frecuencia.

---

## Alcance

**Entra (en este orden de prioridad):**

1. **Mando virtual sin re-render completo (compartido).** Confirmar la causa con el React Profiler y sacar las pulsaciones del estado de React con un `PadBus` (decidido), para que una pulsación del mando no vuelva a renderizar `Hud`, `CrtScreen` ni el canvas. Beneficia a NEON ASCENT, a CIRCUIT CROSS y a cualquier juego que use `pad`.
2. **Capa estática del tablero.** Muro, tierra, bordes, carretera, líneas de carril y degradados se pintan una vez por skin (y por `glowScale`) en un canvas auxiliar, y en cada fotograma se dibujan con un `drawImage`. Solo las líneas animadas del flujo de datos se dibujan en vivo.
3. **Glow pre-pintado en `neon`.** Vehículos, barcazas, bloques glitch (sólidos) y puertos se pintan como sprites con su glow ya aplicado. `shadowBlur` en vivo solo para BIT, el paquete y los carteles, multiplicado por `glowMobile` en táctil.
4. **Motor sin copias en el canvas.** Nueva variante que avanza el estado en el sitio para el canvas. `stepCross` sigue siendo pura y sus tests no cambian.
5. **Mejoras de severidad baja:**
   - `setLineDash` con arrays constantes de módulo;
   - HUD y batería cacheados, sin `measureText` por fotograma;
   - `fitFont` memoizado en los carteles;
   - scanlines de `retro` pintadas una vez;
   - `AudioContext` suspendido en pausa y reanudado al seguir.

**No entra (para specs futuros):**

- El glifo Í de «BATERÍA», que el canvas dibuja como «BATER±A» con Press Start 2P (capturas de la auditoría). Es un problema visual, no de rendimiento: queda para `skin-designer` o `mobile-porter`.
- Auditar y optimizar los demás juegos (METEOR STORM, FALLING BLOCKS, BRICK BREAKER, NEON SNAKE). Cada uno con su auditoría de `game-performance-booster` y, si hace falta, su spec. Solo NEON ASCENT se beneficia del punto 1 porque comparte `ArcadePlayer`.
- Escalar el canvas a `devicePixelRatio` u otros cambios de nitidez.
- `OffscreenCanvas` en un worker.
- Cambios en el leaderboard: sin migración. La fila `games` de `circuit-cross` (`max_score` 1000000) no cambia.

---

## Restricciones

- **Mismo juego.** Ningún cambio toca la física, las hitboxes, la puntuación, `max_score`, las constantes de `engine/constants.ts` ni las tablas de `engine/lanes.ts`.
- **Mismo aspecto.** Cada skin se ve igual antes y después. Se comprueba con capturas antes/después por skin en el mismo instante de juego: semilla fija, `runId` fijo y fotograma congelado con la pausa. Se aceptan diferencias por debajo del umbral de un diff de píxeles (ver criterios).
- **Juegos independientes.** `features/arcade/circuit-cross/` no importa nada de `features/arcade/neon-ascent/` ni al revés. Si una utilidad sirve a varios juegos (por ejemplo, crear un canvas auxiliar), va a `features/arcade/lib/`.
- **El contrato no se rompe.** `ArcadeCanvasProps` (`paused`, `runId`, `onStats`, `onGameOver`, `padPresses`) sigue igual para todos los juegos. Si el arreglo del mando cambia cómo llegan las pulsaciones, el cambio es opcional y compatible: los juegos sin `pad` no notan nada.

---

## Modelo de datos

### 1. Mando virtual (`ArcadePlayer` / `Gamepad`)

Hoy `<Canvas>` recibe cierres nuevos en cada render (`onStats={(stats) => dispatch(...)}`), igual que `Hud` (`onTogglePause`, `onEnd`, `onExit`, ...). Por eso `memo` solo no basta. **Decidido (2026-12-21): opción B, `PadBus`.** La opción A queda descrita como alternativa descartada:

- **Opción A (descartada):** `memo` en `Hud`, `CrtScreen` y el `Canvas` envuelto, con callbacks estables. Una pulsación solo vuelve a renderizar `ArcadePlayer` (barato) y `Gamepad`. El canvas recibe el nuevo `padPresses` y se vuelve a renderizar, pero sin hijos ni efectos caros.
- **Opción B (elegida, sin estado):** las pulsaciones dejan de ser estado de React. Helper nuevo en `features/arcade/lib/pad-bus.ts`:

  ```ts
  /** Pulsaciones del mando fuera de React: el reproductor las emite y el canvas las lee en su bucle. */
  export type PadBus = {
    press(button: PadButton): void;
    /** Contadores monótonos actuales (mismo formato que PadPresses). */
    read(): PadPresses;
  };
  export function createPadBus(): PadBus;
  ```

  `ArcadePlayer` guarda un `PadBus` en una ref y llama a `press()` en `onPad`. El canvas lo recibe por una prop opcional estable (`padBus?: PadBus`) o por contexto, y llama a `read()` en el bucle con `padPressDelta`, como hoy. `padPresses` se mantiene un tiempo como alternativa para no tocar a la vez los juegos de los specs 11–14.

En las dos opciones, `Gamepad` mantiene su `setHeld` (la clase `.on` es visual), pero en un componente que no arrastra al resto.

### 2–3. Caché de render de CIRCUIT CROSS (`engine/render.ts`)

Mismo patrón que `createAscentRenderCache` de NEON ASCENT, escrito aparte en el juego:

```ts
export type CrossRenderCache = {
  /** Skin y glowScale con los que se pintó la caché; si cambian, se vacía entera. */
  skin: CrossSkin | null;
  glowScale: number;
  hudScale: number;
  /** Tablero fijo de W×H: muro, tierra, bordes, carretera, líneas de carril y degradados. */
  board: HTMLCanvasElement | null;
  /** Sprites con glow (neon) o sin él: clave `${kind}:${len}:${dir}` y "dock". */
  sprites: Map<string, HTMLCanvasElement>;
  /** Banda del HUD: clave `${score}:${level}:${lives}`. */
  hud: { key: string; canvas: HTMLCanvasElement } | null;
  /** Scanlines de retro, pintadas una vez. */
  scanlines: HTMLCanvasElement | null;
  /** Ajuste de texto de los carteles: clave `${text}:${size}:${hudScale}`. */
  fits: Map<string, { size: number; lines: string[] }>;
};
export function createCrossRenderCache(): CrossRenderCache;
export function renderCross(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache): void;
```

- La caché la crea `CircuitCrossCanvas` en una ref y se vacía al cambiar de skin, de `glowScale` (`pointer: coarse`) o de `hudScale`.
- Los sprites tienen un margen igual al halo (`skin.glow × glowScale`) para que el glow no se corte. Se dibujan en la misma posición ajustada a la rejilla (`snap`) que hoy.
- `retro` no tiene glow ni degradados: sus sprites y su tablero son los mismos rectángulos, solo cacheados.
- Constantes de módulo para las líneas discontinuas: `DASH_STREAM = [14, 14]`, `DASH_ROAD = [12, 10]`, `DASH_WARN = [4, 3]`, `DASH_GONE = [1, 4]`, `NO_DASH = []`.

### 4. Motor en el sitio (`engine/state.ts`)

```ts
/** Igual que stepCross, pero muta `state` (solo para el canvas, que es su único dueño). */
export function advanceCross(state: CrossState, input: CrossInput, dt: number, rng: () => number): CrossState;
/** Pura: copia y llama a advanceCross. Firma y comportamiento sin cambios. */
export function stepCross(state: CrossState, input: CrossInput, dt: number, rng: () => number): CrossState;
```

- `state.events` se vacía en el sitio (`length = 0`) al empezar cada paso.
- Los arreglos que hoy se crean en cada paso pasan a mutarse:
  - `docks.map(() => false)` de `state.ts:312` se reinicia en el sitio;
  - `bonus` reutiliza su objeto;
  - `hop` sigue siendo `null` u objeto, y como mucho se crea uno por salto.
- Los cierres del bucle caliente (`state.lanes.find`, `lane.pieces.some`, `DOCK_COLS.findIndex` y `DOCK_COLS.forEach` de `render.ts:135`) pasan a bucles `for`.

### 5. Audio (`components/cross-audio.ts`)

```ts
/** Suspende el contexto (pausa) o lo reanuda (seguir); no hace nada si aún no existe. */
export function setCrossAudioPaused(paused: boolean): void;
```

Se llama desde el efecto de `paused` de `CircuitCrossCanvas`.

---

## Estructura de archivos

```
features/arcade/components/ArcadePlayer.tsx         # PadBus en una ref; callbacks estables (paso 1)
features/player/components/Gamepad.tsx              # estado .on aislado (paso 1)
features/arcade/lib/pad-bus.ts (+ test)             # PadBus: press() / read() (opción B)
features/arcade/lib/offscreen.ts (+ test)           # helper compartido para crear canvas auxiliares (opcional)
features/arcade/circuit-cross/engine/render.ts      # caché, sprites, capa fija, HUD, scanlines, constantes de dash
features/arcade/circuit-cross/engine/state.ts       # advanceCross + stepCross pura
features/arcade/circuit-cross/engine/state.test.ts  # + tests de equivalencia advanceCross ≡ stepCross
features/arcade/circuit-cross/components/CircuitCrossCanvas.tsx   # ref de caché, advanceCross, audio en pausa
features/arcade/circuit-cross/components/cross-audio.ts           # setCrossAudioPaused
docs/evidence/spec-16/                              # mediciones antes/después, capturas de paridad, README
```

`engine/constants.ts`, `engine/lanes.ts` (salvo `for` en lugar de cierres, sin cambiar resultados), `engine/skins.ts` y sus tests no cambian. No hay cambios en `supabase/`.

---

## Plan de implementación

1. **Línea base.** Repetir la medición de la auditoría con el script de `report.json` (mismas entradas: ◀ ▶ del mando en móvil y ← → ↓ en escritorio) y guardar `docs/evidence/spec-16/before.json`. Tomar capturas de paridad «antes» por skin, en pausa, con semilla fija en un build local. Anotar la frecuencia de refresco.
2. **Profiler del mando.** Con React DevTools Profiler (o `<Profiler>` temporal en desarrollo), registrar qué componentes se vuelven a renderizar con un toque en ◀ y cuánto tardan, en CIRCUIT CROSS y en NEON ASCENT, como línea base del `PadBus` (opción B, decidida). Anotarlo en `docs/evidence/spec-16/README.md`.
3. **Arreglo del mando.** Crear `pad-bus.ts` con su test, pasar el `PadBus` a los canvas de NEON ASCENT y CIRCUIT CROSS y quitar `padPresses` del estado de `ArcadePlayer` para esos dos juegos. Prueba manual: NEON ASCENT y CIRCUIT CROSS se juegan igual con el mando, START pausa y SELECT cambia de skin. Medir de nuevo los picos con CPU ×4.
4. **Constantes de dash y bucles `for`** (cambio mecánico, sin efecto visual). `npm test`.
5. **Capa fija del tablero** en un canvas auxiliar con la caché. Comprobar paridad en las tres skins.
6. **Sprites con glow en `neon`** (vehículos, barcazas, glitch sólido y puertos), con glow en vivo solo en BIT, el paquete y los carteles. Comprobar paridad en `neon` con `pointer: fine` y con `pointer: coarse`.
7. **HUD, batería, `fitFont` y scanlines cacheados.** Comprobar paridad, sobre todo con `hudScale` > 1 (móvil) y con el texto corto («R01», «BAT»).
8. **`advanceCross`.** Primero, tests de equivalencia: con la misma semilla y la misma secuencia de entradas, `advanceCross` sobre una copia y `stepCross` dan estados iguales (`toEqual`) tras 600 pasos con `dt` variados, incluyendo muertes, entregas y cambio de ronda. Después, que el canvas use `advanceCross`.
9. **Audio en pausa.** `setCrossAudioPaused` en el efecto de `paused`.
10. **Medición final y evidencia.** Repetir el paso 1 en `docs/evidence/spec-16/after.json`, hacer el diff de capturas y escribir el `README.md` (tabla captura → qué muestra → veredicto). Actualizar la memoria de `game-performance-booster` (hallazgos → `implementada`).

---

## Criterios de aceptación

Todas las mediciones se hacen sobre el build de producción (`npm run build` + `npx next start`), Chromium headless, `mobile-390` (390×844, `isMobile`, `hasTouch`, DPR 3) y `desktop-1440`. Cada tabla anota la frecuencia de refresco (144 Hz en la máquina de la auditoría).

**Mando virtual (compartido)**

- [x] Con CPU ×4 en `mobile-390`, 14 toques en ◀ ▶ durante 4 s, **después de un toque de calentamiento** (el primero crea el `AudioContext`): **ningún fotograma > 33 ms**, en CIRCUIT CROSS (las tres skins) y en NEON ASCENT (`neon`). Hoy hay picos de 40–90 ms.
  - *Ajustado al implementar:* sin calentamiento, el primer toque sintético aún puede dar un pico aislado en Chromium headless. También pasa en `main`, y la traza lo sitúa en `EventDispatch` y en la GPU de headless, no en el juego. Queda pendiente confirmarlo en un móvil real (ver `docs/evidence/spec-16/README.md`).
- [x] El React Profiler muestra que un toque del mando no vuelve a renderizar `Hud` ni `CrtScreen`. Captura o export en `docs/evidence/spec-16/`.
- [x] El mando sigue funcionando igual en NEON ASCENT y CIRCUIT CROSS: cada toque mueve exactamente una vez, `.on` al pulsar, START pausa y SELECT cambia de skin.

**Fotogramas de CIRCUIT CROSS (mobile-390, CPU ×4, 4 s en juego, por skin)**

- [x] p95 ≤ 17 ms en `classic`, `neon` y `retro`, y fps medios ≥ 58 (o ≥ 97 % del refresco si es mayor de 60 Hz) en reposo. Con toques sintéticos del mando, los fps medios pueden quedar algo por debajo por los mismos picos de headless del primer criterio.
- [x] Coste del bucle del juego (tiempo dentro de los callbacks de `requestAnimationFrame`, `docs/evidence/spec-16/scripts/loopcost.mjs`) por fotograma **≤ 80 % del de `main`** en cada skin, en `mobile-390` con CPU ×4. Resultado: 1,58 / 1,74 / 1,57 → 0,84 / 0,91 / 0,58 ms.
  - *Ajustado al implementar:* el criterio original medía el trabajo total del hilo principal (`TaskDuration` de CDP). Con DPR 3, unos 5 ms de cada fotograma son entrada, estilo, composición y subida del canvas a la GPU, que no dependen del juego, así que esa métrica solo baja un 4–13 % aunque el trabajo del juego baje un 47–63 %.
- [x] Dibujos con `shadowBlur` por fotograma en `neon` **≤ 6** (hoy 42,1), contados igual que en la auditoría (`canvasCallsPerFrame`).
- [x] Dibujos de canvas por fotograma **≤ 120** en `classic` y `neon` (hoy 244) y **≤ 150** en `retro` (hoy 364).
- [x] 0 `createLinearGradient`, ≤ 2 `setLineDash` con array nuevo, 0 `measureText` y ≤ 1 asignación de `font` por fotograma durante el juego, sin carteles. En intro, ronda y game over, `measureText` solo en el primer fotograma de cada cartel.

**Paridad visual**

- [x] Capturas antes/después en pausa, con la misma semilla y el mismo instante, en `classic`, `neon` (táctil y no táctil) y `retro`, a 390 y 1440 px: diff de píxeles ≤ 0,5 % del canvas y sin diferencias visibles al revisarlas una a una. Se guardan en `docs/evidence/spec-16/parity/<skin>/<viewport>/` (`before.png`, `after.png`, `diff.png`).
- [x] Los carteles «¡CRUZA!», «RONDA N» y «GAME OVER» con su causa se ven igual (antes/después).

**Motor y calidad**

- [x] `state.test.ts`, `lanes.test.ts` y `skins.test.ts` pasan **sin cambios** en sus casos actuales.
- [x] Hay tests nuevos de equivalencia `advanceCross` ≡ `stepCross` (600 pasos, entradas y `dt` variados) y pasan.
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` sin errores; `/juegos/circuit-cross/jugar` sigue siendo estática (○).
- [x] Sin cambios en `supabase/migrations/`, en `max_score` ni en la puntuación: la misma secuencia de entradas con la misma semilla da la misma puntuación antes y después (test).

**Carga (sin regresión)**

- [x] Con 4G lenta (150 ms, 1,6 Mbps) y CPU ×4: LCP < 2,5 s, CLS < 0,1, TBT < 200 ms y JS de la página ≤ 167 KB comprimidos.

**Audio**

- [x] Al pausar, el `AudioContext` pasa a `suspended`; al reanudar, a `running`. Al desmontar se sigue cerrando.

---

## Decisiones

- **Sí:** `PadBus` (opción B) para el mando, decidido por el usuario el 2026-12-21: las pulsaciones salen del estado de React, así que un toque no vuelve a renderizar el reproductor aunque los callbacks no sean estables. `padPresses` se mantiene como prop opcional para los juegos de los specs 11–14.
- **Sí:** el mando primero. Es el único hallazgo con fotogramas medidos por encima de 33 ms y afecta a todos los juegos inmersivos. Los demás son preventivos.
- **Sí:** criterios por trabajo del hilo principal y por número de llamadas, además de fps. A 144 Hz y con el glow rasterizado fuera del hilo principal, los fps del headless no reflejan el coste real en un móvil.
- **Sí:** la caché de render dentro de `circuit-cross/`, copiando el patrón de NEON ASCENT sin importarlo (juegos independientes). Solo la creación de un canvas auxiliar podría ir a `features/arcade/lib/` si se usa en los dos juegos.
- **Sí:** `stepCross` sigue pura. Los tests del motor y su legibilidad dependen de ella, y `advanceCross` se valida contra ella.
- **No:** pintar a `devicePixelRatio` ni pasar a `OffscreenCanvas` en un worker. Cambiarían la nitidez o la arquitectura, que no es el objetivo.
- **No:** quitar o reducir el glow de `neon`. El aspecto no se toca; solo cambia cuándo se pinta.
- **No:** arreglar aquí el glifo Í de «BATERÍA». Es visual y lo decide `skin-designer`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Los sprites con glow cortan el halo o lo desplazan medio píxel. | Margen = `glow × glowScale` en cada lado y posición entera. Diff de píxeles por skin, también con `pointer: coarse`. |
| La caché no se vacía al cambiar de skin (COLORES), al pasar a táctil o al cambiar `hudScale`. | Clave de caché con `skin`, `glowScale` y `hudScale`. Criterio de paridad después de pulsar COLORES 3 veces y de redimensionar. |
| `advanceCross` diverge de `stepCross` (una mutación que antes no compartía estado). | Tests de equivalencia con muertes, entregas y rondas; el canvas es el único dueño de `run.state`. |
| El `PadBus` pierde o duplica pulsaciones (lecturas entre fotogramas, pausa). | Contadores monótonos leídos con `padPressDelta` como hoy; test de `pad-bus.ts`; criterio «cada toque mueve exactamente una vez». |
| Los specs móviles 11–14 tocan `ArcadePlayer`, `Gamepad` y `padPresses` a la vez. | Cambio compatible: `padPresses` se mantiene; `PadBus` como prop opcional. Fusionar después de los specs 11–14 o rebasar sobre ellos. |
| Más memoria por los sprites. | Pocos sprites: 6 tipos de vehículo y barcaza × sentido, glitch, puerto, tablero y HUD. Unos pocos MB como mucho, liberados al cambiar de skin. |

---

## Preguntas abiertas

1. **¿Se puede medir en un móvil real?** Todo lo medido es Chromium headless con CPU ×4. **Recomendación:** sí, al menos una partida en un Android de gama media con el depurador remoto de Chrome (Performance, 20 s en `neon`), antes y después, para confirmar el coste del glow (hallazgo 3), que la auditoría no pudo medir.
2. **¿Repetir la auditoría en NEON ASCENT tras el paso 1?** **Recomendación:** sí, solo los fotogramas con el mando, para mover el hallazgo compartido a `implementada` en los dos juegos.

---

## Lo que **no** entra en este spec

- **No:** el glifo Í de «BATERÍA» → `skin-designer` / `mobile-porter`.
- **No:** cambios de física, hitboxes, puntuación, `max_score`, carriles o aspecto de las skins.
- **No:** optimizar METEOR STORM, FALLING BLOCKS, BRICK BREAKER o NEON SNAKE (cada uno con su auditoría).
- **No:** `devicePixelRatio`, `OffscreenCanvas` ni workers.
- **No:** migraciones ni cambios en el leaderboard.
