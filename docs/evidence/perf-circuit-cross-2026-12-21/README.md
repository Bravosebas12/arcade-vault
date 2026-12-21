# Auditoría de rendimiento — CIRCUIT CROSS (`circuit-cross`)

Fecha: 2026-12-21. Auditor: `game-performance-booster`. Código: `main` en `727254a` (SPEC 15 fusionado). Build de producción (`npm run build`, Next 16.4.6) servido con `npx next start -p 3100`. Chromium 1243 headless con `playwright-core` 1.66.1. Datos en bruto: `report.json`.

## Resumen

- **Pasa todos los umbrales.** En móvil 390 (táctil, DPR 3) el juego no baja nunca del refresco ni con CPU ×4, en las tres skins. El p95 máximo es 13,9 ms (umbral ≤ 17 ms). Carga con 4G lenta y CPU ×4: LCP 1,2 s, CLS 0, TBT 129–153 ms y 153 KB de JS comprimido.
- **Ojo con la frecuencia.** Esta sesión de Chromium headless iba a **144 Hz** (la referencia de la memoria se tomó a 60 Hz). Por eso los fps salen alrededor de 144 y no se comparan directamente con los 60 de la referencia. La cifra comparable es el **trabajo del hilo principal por fotograma**: como máximo 6,8 ms con CPU ×4 en móvil, frente a un presupuesto de 16,7 ms a 60 Hz. Ninguna caída frente a la referencia.
- **Sin antipatrones bloqueantes.** `onStats` solo cuando cambia algo, `onGameOver` una vez, `use-game-loop`, entradas acumuladas hasta el siguiente fotograma, subpasos acotados, `rng` inyectado, paleta y `matchMedia` leídos fuera del bucle, `retro` sin `shadowBlur` ni degradados.
- **Hallazgos de tipo «Media».** No tienen impacto medible en el hilo principal, pero repiten lo que SPEC 10 ya resolvió:
  - `neon` hace **42 dibujos con `shadowBlur` por fotograma**, frente a 4 en NEON ASCENT;
  - el tablero estático se repinta entero en cada fotograma (con 2 degradados nuevos en `neon`);
  - el motor clona el estado entero en cada fotograma, unos 50 objetos.
- **Hallazgo compartido (no exclusivo del juego).** Cada pulsación del **mando virtual** produce fotogramas de 40–90 ms con CPU ×4 en móvil. NEON ASCENT da los mismos picos con el mismo método, así que el origen está en `ArcadePlayer`/`Gamepad` y no en CIRCUIT CROSS.

## Mediciones de fotogramas (en juego, 4 s, con entradas)

Entradas: en móvil, toques en ◀ ▶ del mando virtual sobre la fila de salida (BIT sigue vivo); en escritorio, flechas ← → ↓. La columna «trabajo/fot.» es el `TaskDuration` de CDP dividido entre los fotogramas. «Pintados/fot.» cuenta las llamadas a `fillRect` y confirma que el bucle dibuja durante toda la ventana.

| Viewport | Skin | CPU | fps (144 Hz) | p95 | máx. | fot. > 17 ms | tareas largas | trabajo/fot. | pintados/fot. |
|---|---|---|---|---|---|---|---|---|---|
| mobile-390 | classic | ×1 | 131,3 | 7,2 ms | 104 ms¹ | 7 | 1 | 1,58 ms | 214 |
| mobile-390 | classic | ×4 | 131,5 | 13,9 | 48,5 | 10 | 0 | 6,79 | 222 |
| mobile-390 | neon | ×1 | 144,0 | 7,1 | 7,3 | 0 | 0 | 1,32 | 213 |
| mobile-390 | neon | ×4 | 137,5 | 7,1 | 48,6 | 3 | 0 | 5,82 | 214 |
| mobile-390 | retro | ×1 | 144,0 | 7,2 | 7,7 | 0 | 0 | 1,18 | 332 |
| mobile-390 | retro | ×4 | 134,5 | 13,8 | 55,6 | 4 | 0 | 5,89 | 334 |
| desktop-1440 | classic | ×1 | 144,0 | 7,1 | 7,2 | 0 | 0 | 0,74 | 214 |
| desktop-1440 | classic | ×4 | 144,0 | 7,1 | 7,3 | 0 | 0 | 3,97 | 212 |
| desktop-1440 | neon | ×1 | 144,0 | 7,1 | 7,2 | 0 | 0 | 0,81 | 213 |
| desktop-1440 | neon | ×4 | 143,3 | 7,1 | 27,9 | 1 | 0 | 4,73 | 211 |
| desktop-1440 | retro | ×1 | 143,8 | 7,1 | 14,0 | 0 | 0 | 0,74 | 335 |
| desktop-1440 | retro | ×4 | 143,0 | 7,1 | 27,8 | 1 | 0 | 4,20 | 331 |

¹ Una sola tarea larga de 109 ms en la primera pulsación del mando (calentamiento); no se repite en las otras skins.

**Otros estados, con CPU ×4 en móvil:**

| Estado | Fotogramas | Trabajo por fotograma |
|---|---|---|
| Intro (cartel «¡CRUZA!», con `fitFont`/`measureText` en cada fotograma) | 142–144 fps | 3,1–3,8 ms |
| Tras pausar y reanudar (P, P) | 129–137 fps; p95 7,2–13,9 ms; máx. 21–49 ms (pulsaciones del mando) | 5,9–7,3 ms |
| «Rush»: hacia arriba sin parar, muertes y ráfagas de fragmentos | 143–144 fps; p95 7,1 ms | 3,9–4,6 ms |

En escritorio todos los estados van a 143–144 fps. En la primera pasada, el primer «retro ×4» de escritorio tuvo un fotograma suelto de 555 ms; no se repitió en 3 nuevas pasadas (`rerunDesktopX4`), así que no es reproducible.

**El nivel no aumenta la carga.** Cada carril tiene un número fijo de piezas que dan la vuelta (`lanes.ts`) y el nivel solo cambia su velocidad. Por eso el estado más cargado coincide con el de juego normal en cualquier ronda.

### Referencia (memoria, 60 Hz) frente a hoy

| | Referencia | Hoy (144 Hz) | Veredicto |
|---|---|---|---|
| Móvil 390 (normal / ×4) | 60 / 60 fps, p95 16,7 ms | 131–144 / 131–138 fps, p95 ≤ 13,9 ms; trabajo ≤ 6,8 ms por fotograma | Sin caída |
| Escritorio 1440 (normal / ×4) | 56 / 57 fps, p95 ~33 ms (compositor headless) | 144 / 143–144 fps, p95 7,1 ms | Sin caída. El p95 de 33 ms de la referencia era del compositor a 60 Hz; hoy no aparece. |

## Carga (mobile-390, 4G lenta: 150 ms, 1,6 Mbps; CPU ×4; caché desactivada; 3 pasadas)

| Ruta | FCP | LCP | TBT | CLS | JS comprimido | Total |
|---|---|---|---|---|---|---|
| `/juegos/circuit-cross/jugar` | 952–964 ms | 1200–1208 ms | 129–153 ms | 0 | 153 KB | 259 KB |
| `/juegos/neon-ascent/jugar` (control) | 952–960 ms | 1192–1204 ms | 113–185 ms | 0 | 156 KB | 262 KB |
| Referencia de circuit-cross (memoria) | 956 ms | 1220 ms | 83 ms | 0 | 150–167 KB | — |

**Pasa:** LCP < 2,5 s, CLS < 0,1, TBT < 200 ms, JS dentro del rango. El TBT sube frente a la referencia (83 → ~142 ms), pero el control de NEON ASCENT sube igual en esta misma sesión (92 → ~152 ms). Es el método de aproximación (tareas largas tras el FCP hasta 4 s después de `load`), no una regresión.

## Llamadas al canvas por fotograma (2 s de juego, móvil, sin entradas)

| Juego · skin | Dibujos | Con `shadowBlur` | Degradados nuevos | `setLineDash` | `measureText` | Asignaciones de `font` |
|---|---|---|---|---|---|---|
| circuit-cross · classic | 244 | 0 | 0 | 19,7 | 5 | 2 |
| circuit-cross · **neon** | 244 | **42,1** | **2** | 19,2 | 5 | 2 |
| circuit-cross · retro | 364 | 0 | 0 | 19,7 | 5 | 2 |
| neon-ascent · neon (referencia) | 41 | 4 | 1 | 1 | 0 | 0 |

## Checklist de antipatrones

| # | Antipatrón | Resultado |
|---|---|---|
| 1 | Renders de React por fotograma | OK: `sameStats` (`CircuitCrossCanvas.tsx:246-250`); `onGameOver` una vez gracias a `run.over` (`:251-254`). |
| 2 | Bucle propio o que no para | OK: `useGameLoop(..., paused)` (`:224-255`). `ArcadePlayer` lo detiene con `stopped` tras el game over y los efectos se limpian al desmontar. |
| 3 | `shadowBlur` caro | **Hallazgo 3**: glow en vivo en cada vehículo, barcaza, celda glitch, puerto, HUD y batería. `glowMobile` 0,5 sí se aplica (`:99`). `retro` no tiene glow. |
| 4 | Dibujo estático repetido | **Hallazgos 1 y 4**: tablero, HUD y scanlines se repintan en cada fotograma, y en `neon` se crean 2 degradados por fotograma. |
| 5 | Basura en el bucle | **Hallazgo 2** (clonado del estado) y **5** (arrays de `setLineDash`, cadenas del HUD). |
| 6 | Lecturas de estilo en el bucle | OK: paleta y skin en un efecto (`:193-196`); `matchMedia` en un listener (`:174-189`). |
| 7 | Estelas y partículas | N/A: no hay estela; los fragmentos de la muerte se calculan al dibujar, sin búfer. |
| 8 | Mundo que crece | OK: piezas fijas que dan la vuelta (`lanes.ts:48-51`); colisiones O(piezas del carril). |
| 9 | Canvas reconfigurado | Menor: `imageSmoothingEnabled` en cada fotograma (`render.ts:483`, barato); `measureText` repetido (hallazgo 4). El tamaño del canvas solo se fija en JSX. |
| 10 | Audio | Menor (hallazgo 7): un único `AudioContext` que se cierra al desmontar, pero no se suspende en pausa. |
| 11 | Entradas y listeners | OK: `dirsRef` acumula hasta el fotograma; no hay `pointermove`; los listeners se quitan. Ver el **hallazgo 6** (compartido) sobre el coste del mando. |
| 12 | Recursos sin precargar | N/A: sin sprites ni archivos de audio. |
| 13 | Determinismo y pasos | OK: `createRng(Date.now() + runId)`; subpasos de 1/120 s con `dt` ≤ 0,05 s (máximo 6 por fotograma). |

## Hallazgos

Prioridad = severidad × alcance; a igual prioridad, primero lo barato. Ninguna propuesta cambia la física, las hitboxes, la puntuación ni el aspecto.

| # | Comprobación | Hallazgo | Archivo:línea | Severidad × alcance | Propuesta |
|---|---|---|---|---|---|
| 1 | Conteo de llamadas al canvas; lectura de código | El tablero estático se repinta entero en cada fotograma: muro, franjas de tierra con 24 puntos, bordes, carretera y líneas discontinuas de carril. En `neon` se crean además 2 `createLinearGradient` por fotograma. Gran parte de los 244 dibujos por fotograma son fijos. | `features/arcade/circuit-cross/engine/render.ts:67-131` (degradados en `:77` y `:113`) | Media (2) × todas las skins (3) = **6** | Pintar una vez la capa fija (muro, tierra, carretera, líneas de carril y degradados) en un canvas auxiliar por skin, y repintarla solo al cambiar de skin. Después, un `drawImage` por fotograma más las líneas animadas del flujo, como el `tunnelBack` de NEON ASCENT (`neon-ascent/engine/render.ts:78-99`). |
| 2 | Lectura de código | `stepCross` copia el estado entero en cada fotograma: `cloneLanes` crea 11 carriles y unas 33 piezas, más `bot`, `hop`, `docks`, `bonus` y `events`. Son unos 50 objetos por fotograma (3000/s a 60 Hz) que alimentan al recolector de basura. | `engine/state.ts:329-337`, `engine/lanes.ts:122-124` | Media (2) × todo el juego (3) = **6** | Mantener la API pura para los tests y añadir una variante que avance en el sitio (`stepCrossInPlace`), o un doble búfer reutilizado, para el canvas: el canvas ya es el único dueño de `run.state`. |
| 3 | 42,1 dibujos con `shadowBlur` por fotograma en `neon` (4 en NEON ASCENT) | Glow en vivo en cada vehículo (`:168`), barcaza (`:210`), celda glitch sólida (`:226`), puerto (`:139`), texto del HUD (`:408`), batería (`:464`), BIT (`:311`) y paquete (`:277`). SPEC 10 lo limita a pocos elementos. En táctil sigue activo con ×0,5. | `engine/render.ts:57-61` y llamadas | Media (2) × skin `neon` (2) = **4** | Sprites de vehículo, barcaza, bloque glitch y puerto pintados una vez con su glow, con clave tipo × largo × sentido × skin × `glowScale` y un margen para el halo, como los muros de NEON ASCENT (`neon-ascent/engine/render.ts:342-362`). Glow en vivo solo para BIT, el paquete y los carteles. |
| 4 | 5 `measureText` y 2 `font` por fotograma | El HUD superior y la batería se repintan en cada fotograma: `measureText` de textos casi fijos, plantillas y `padStart`, aunque solo cambian con puntos, ronda o vidas. Los carteles (intro, ronda, game over) recalculan `fitFont` en cada fotograma. Las scanlines de `retro` son 131 `fillRect` por fotograma (por eso tiene 364 dibujos frente a 244). | `engine/render.ts:389-438`, `:347-365`, `:476-479` | Baja (1) × todas (3) = **3** | Cachear la banda del HUD en un canvas auxiliar con clave puntos/ronda/vidas/`hudScale`/skin (como `cache.hud` de NEON ASCENT); memoizar `fitFont` por texto + tamaño + `hudScale`; scanlines en un canvas o patrón con un único `drawImage`. |
| 5 | 19,7 `setLineDash` por fotograma | Se crea un array nuevo en cada llamada (flujo ×5, carriles, glitch en aviso o desaparecido). También hay cierres por fotograma: `DOCK_COLS.forEach` (`:135`), `lane.pieces.some` (`state.ts:242`) y `state.lanes.find` (`state.ts:97`). | `engine/render.ts:90`, `:123`, `:240`, `:246` | Baja (1) × todas (3) = **3** (la más barata) | Constantes de módulo (`DASH_STREAM`, `DASH_ROAD`, `DASH_WARN`, `DASH_GONE`, `NO_DASH`) y bucles `for` en lugar de `forEach`/`some`. |
| 6 | Picos de 40–90 ms en cada pulsación del mando con CPU ×4 en móvil (10 fotogramas de más de 17 ms en 4 s). Control: NEON ASCENT da los mismos picos (`neonAscentPadControl`). Con toques en el canvas o con teclado no aparecen. | Cada pulsación cambia estado de React en `ArcadePlayer` (`setPadPresses`) y en `Gamepad` (`setHeld` al pulsar y al soltar), lo que vuelve a renderizar el reproductor entero. Es **compartido**, no de CIRCUIT CROSS. | `features/arcade/components/ArcadePlayer.tsx:123`, `:171-174`; `features/player/components/Gamepad.tsx:89` | Media (2) × todos los juegos con mando (3) = **6**, de momento sin superar el umbral de p95 | Confirmarlo con el React Profiler. Después, `memo` para `Hud`/`CrtScreen`/`Canvas`, o pasar las pulsaciones por una ref o un emisor en lugar de por estado (solución en `features/arcade/lib/`, válida para NEON ASCENT y CIRCUIT CROSS). |
| 7 | Lectura de código | El `AudioContext` no se suspende en pausa; solo se cierra al desmontar. Los osciladores son de un solo uso y no hay límite, aunque como mucho hay 2–5 por evento. | `components/cross-audio.ts:9-24`, `CircuitCrossCanvas.tsx:112-116` | Baja (1) × todo (3) = **3** | `audio.suspend()` al pausar y `resume()` al reanudar, en el efecto de `paused`. |

## Capturas

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `mobile-390/circuit-cross-classic-playing.png` | `classic` en juego tras 4 s de pulsaciones en el mando | OK |
| `mobile-390/circuit-cross-neon-playing.png` | `neon` en juego: glow en vehículos, barcazas, glitch y puertos (hallazgo 3) | OK, caro en glow |
| `mobile-390/circuit-cross-neon-paused.png` | Pausa: tablero atenuado y «EN PAUSA» del CRT | OK |
| `mobile-390/circuit-cross-retro-playing.png` | `retro` con scanlines propias | OK |
| `mobile-390/circuit-cross-retro-rush.png` | Tras el «rush» hacia arriba: ráfaga de fragmentos de BIT (fase `dying`), con 1 vida | OK |
| `mobile-390/circuit-cross-load-slow4g.png` | Página cargada con 4G lenta y CPU ×4 | OK |
| `desktop-1440/circuit-cross-neon-playing.png`, `desktop-1440/circuit-cross-retro-playing.png` | Escritorio en juego | OK |

Capturas en bruto: `.playwright-screenshots/player/performance/<viewport>/circuit-cross-*.png`.

**Fuera del alcance de rendimiento:** en el canvas, la etiqueta «BATERÍA» se ve como «BATER±A» en las capturas, porque la Í no se dibuja bien con Press Start 2P dentro del canvas. Conviene pasárselo a `skin-designer` o `mobile-porter`.

## Limitaciones

- **Refresco de 144 Hz.** No es comparable 1:1 con la referencia de 60 Hz. A 60 Hz el motor hace 2 subpasos por fotograma en vez de ~1; aun así, el trabajo estimado sigue muy por debajo de 16,7 ms.
- **El coste del `shadowBlur` no se ha medido.** Se rasteriza fuera del hilo principal (GPU o hilos de ráster, que en headless pueden ser por software), y `TaskDuration` no lo recoge. El hallazgo 3 se basa en el conteo de llamadas y en el precedente de SPEC 10, no en fps; en un móvil real de gama media puede pesar más. Conviene confirmarlo en un dispositivo o con una traza de GPU.
- **CPU ×4 en un PC no es un móvil real.** Tampoco hay GPU móvil ni limitación térmica.
- **La primera pasada usó toques en el canvas** (= saltar hacia arriba): BIT moría y la partida acababa en GAME OVER, así que sus ventanas de reanudar y «rush» quedaron casi vacías. Se repitió con entradas seguras (`framesFinal`), y el número de pintados por fotograma confirma que el bucle dibuja en todas las ventanas.
- **El TBT es una aproximación** (suma de tareas largas menos 50 ms tras el FCP). Por eso se midió NEON ASCENT como control en la misma sesión.
- **No se provocó un nivel alto.** Por diseño no añade entidades (ver arriba).
