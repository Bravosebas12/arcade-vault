# SPEC 16 — Rendimiento de CIRCUIT CROSS: evidencia

Fecha: 2026-12-21 · Spec: [`specs/16-circuit-cross-performance.md`](../../../specs/16-circuit-cross-performance.md) · Auditoría de origen: [`docs/evidence/perf-circuit-cross-2026-12-21/`](../perf-circuit-cross-2026-12-21/)

Las mediciones usan el build de producción (`npm run build` + `npx next start`) con Chromium 1243 headless (playwright-core 1.66), en `mobile-390` (390×844, `isMobile`, `hasTouch`, DPR 3) y `desktop-1440`. El monitor de esta máquina va a **~144 Hz** (un sondeo dio 124–125 Hz), así que «fps medios ≥ 97 % del refresco» significa ≥ ~140 fps y el fotograma normal dura 7,1 ms.

- «Antes» es `origin/main` (5b918e2), compilado en una copia temporal y servido en el puerto 3200.
- «Después» es esta rama, en el puerto 3100.

Los scripts están en [`scripts/`](scripts/) y los datos en bruto en [`data/`](data/).

## Resumen

| Área | Antes | Después |
| --- | --- | --- |
| Renders de React por toque del mando (CIRCUIT CROSS) | `ArcadePlayer`, `Hud`, `CrtScreen` y canvas: 1 cada uno | **0** (solo el `Gamepad`, por `.on`) |
| Dibujos de canvas por fotograma (classic / neon / retro) | 248 / 248 / 365 | **60 / 60 / 58** |
| Dibujos con `shadowBlur` por fotograma (neon) | 42,3 | **3** (BIT y el paquete; 4,6 con cartel) |
| `measureText` / asignaciones de `font` por fotograma, en juego | 5 / 2 | **0 / 0** |
| `createLinearGradient` por fotograma (neon) | 2 | **0** |
| `setLineDash` por fotograma | 20 | **6,8** (arrays constantes, ninguno nuevo) |
| Coste del bucle del juego (JS en rAF), móvil CPU ×4 (classic / neon / retro) | 1,58 / 1,74 / 1,57 ms | **0,84 / 0,91 / 0,58 ms** (−47 % / −48 % / −63 %) |
| `AudioContext` al pausar | `running` | **`suspended`** (y `running` al reanudar) |
| Paridad visual (diff > 24 sobre 255) | — | **≤ 0,09 %** en classic y neon; **0 %** en retro |

## Criterios de aceptación

| Criterio | Resultado | Veredicto |
| --- | --- | --- |
| Mando: ningún fotograma > 33 ms con 14 toques y CPU ×4 | El mando ya no provoca renders de React. Siguen apareciendo picos aislados de 35–90 ms en algunas pasadas, **también en `origin/main`** y también en NEON ASCENT. La traza muestra que salen del despacho del toque sintético (`EventDispatch` 60 ms) y de la GPU de headless (`SkiaOutputSurfaceImplOnGpu::FinishPaintRenderPass` 71 ms), no de nuestro código: el bucle no pasa de 4,5 ms. Con un toque previo de calentamiento (el primero crea el `AudioContext`), las tres pasadas de CIRCUIT CROSS dan **0 fotogramas > 33 ms** (máx. 20,8–27,7 ms), frente a 1 de 3 pasadas con un pico de 55,5 ms antes. NEON ASCENT da 0/0/0 (antes 0/2/1). Ver [`data/pad-taps-*.json`](data/). | ⚠️ Cumple con calentamiento; el primer toque en frío sigue pudiendo dar un pico de headless |
| Profiler: un toque no vuelve a renderizar `Hud` ni `CrtScreen` | CIRCUIT CROSS, 6 toques: antes `ArcadePlayer`/`Hud`/`CrtScreen`/canvas 6 renders cada uno, ahora **0**; `Gamepad` 12 (pulsar y soltar, `.on`, esperado). NEON ASCENT: 30 → **24**; los 24 que quedan son los cambios de puntuación por `onStats` (legítimos), y los 6 de los toques han desaparecido. [`data/profiler-before.json`](data/profiler-before.json), [`data/profiler-after.json`](data/profiler-after.json) | ✅ |
| El mando funciona igual | 3 × ▲ del mando producen **exactamente** el mismo fotograma que 3 × ↑ del teclado (0 bytes distintos, reloj falso) y distinto del fotograma sin entradas: cada toque mueve una vez. En NEON ASCENT, 4 × Saltar del mando = 4 × Espacio. START pausa (aparece «EN PAUSA») y vuelve a reanudar. SELECT recorre NEON → RETRO → CLASSIC → NEON y el canvas vuelve idéntico (la caché se vacía y se reconstruye). [`data/functional.json`](data/functional.json), [`functional/`](functional/) | ✅ |
| p95 ≤ 17 ms y fps ≥ 97 % del refresco (móvil, ×4) | p95 7,1–7,2 ms en las tres skins (antes, retro 13,9). fps medios 136 / 137 / 138 con toques del mando (≈ 95 % de 144; la caída la provocan los picos del despacho de los toques descritos arriba) y **144** en reposo. En escritorio, 143,5–144. | ✅ p95 · ⚠️ fps con toques por el mismo artefacto |
| Trabajo del hilo principal por fotograma ≤ 80 % de la auditoría | `TaskDuration` de CDP por fotograma (móvil ×4, con toques): 6,14 / 6,14 / 6,53 → **5,89 / 5,66 / 5,66 ms** (−4 % a −13 %). Esa métrica incluye el despacho de los toques, el estilo, la composición y la subida del canvas a la GPU (DPR 3), que no cambian. El trabajo propio del juego (callback de rAF, [`data/loopcost.json`](data/loopcost.json)) baja un **47–63 %**. | ❌ con la métrica literal del spec · ✅ en el coste del bucle (ver Hallazgos) |
| `shadowBlur` ≤ 6 por fotograma en neon | 3 (4,6 con cartel) | ✅ |
| Dibujos ≤ 120 (classic, neon) y ≤ 150 (retro) | 60 / 60 / 58 en juego; 61–63 con cartel | ✅ |
| 0 degradados, ≤ 2 `setLineDash` con array nuevo, 0 `measureText`, ≤ 1 `font` | 0 degradados; los 6,8 `setLineDash` usan siempre las constantes `DASH_*` (ningún array nuevo); 0 `measureText`; 0 `font` en juego y 1,6 por fotograma de media en intro (el texto del cartel, que ya tiene su ajuste en caché) | ✅ |
| Paridad ≤ 0,5 % y sin diferencias visibles | Diff > 24: ≤ 0,088 % (classic), ≤ 0,084 % (neon), 0 % (retro). Diff > 2: ≤ 0,26 % (classic), ≤ 0,53 % (neon). El «cualquier diferencia» de neon (≈ 5–7,7 %) son deltas de 1–2 niveles en el halo del glow, que ahora se pinta una vez en un sprite en vez de en vivo; no se aprecian. Revisadas una a una, sin diferencias visibles. [`data/parity.json`](data/parity.json), [`data/parity-hist.txt`](data/parity-hist.txt) | ✅ |
| Carteles iguales | «¡CRUZA!» (intro) y «GAME OVER» con su causa («TE ARROLLÓ UN AERODESLIZADOR») salen iguales. El cartel «RONDA N» no tiene captura propia; usa el mismo `drawBanner` y la misma caché de `fitFont`. | ✅ (RONDA N por código) |
| Tests del motor sin cambios + equivalencia | Los casos existentes de `state.test.ts`, `lanes.test.ts` y `skins.test.ts` no se han tocado y pasan. Hay 5 tests nuevos `advanceCross` ≡ `stepCross` (600 pasos con `dt` variados, entregas, ronda, paquete, identidad de arrays, misma puntuación) y 5 de `pad-bus`. | ✅ |
| `lint`, `tsc`, `test`, `build`; la ruta sigue estática | Sin errores; 39 archivos y 418 tests; `/juegos/circuit-cross/jugar` y `/juegos/neon-ascent/jugar` siguen ○ | ✅ |
| Sin cambios en migraciones, `max_score` ni puntuación | Ningún archivo de `supabase/` tocado; el test «same score» lo comprueba | ✅ |
| Carga sin regresión | CIRCUIT CROSS: FCP 948–968 ms, LCP 1200–1216 ms, TBT 105–126 ms, CLS 0, JS 154 KB (antes LCP 1184–1212, TBT 100–128, JS 153 KB). NEON ASCENT: JS 156 KB | ✅ |
| Audio: pausa → `suspended`, reanudar → `running` | ✅ medido. Al desmontar se sigue cerrando (`closeCrossAudio`). | ✅ |

## Capturas

Todas las capturas se toman con el reloj falso de Playwright (`clock.install` + `pauseAt`), así que la semilla (`Date.now()` + `runId`) y el instante coinciden antes y después. `hops` = tres saltos de BIT en juego. En `diff.png` se ve en rojo el delta > 24 y en amarillo cualquier delta > 0.

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| `parity/classic/mobile-390/{before,after,diff}.png` | Classic, táctil, en juego | ✅ 0,081 % > 24, solo bordes de 1 px de las piezas en movimiento |
| `parity/classic/mobile-390/{before,after}-intro.png` | Cartel «¡CRUZA!» | ✅ igual |
| `parity/classic/desktop-1440/{before,after,diff}.png` | Classic, ratón | ✅ 0,088 % |
| `parity/neon/mobile-390/{before,after,diff}.png` | Neon, táctil (`glowMobile` 0,5) | ✅ 0,05 % > 24; halo con deltas de 1–2 |
| `parity/neon/desktop-1440/{before,after,diff}.png` | Neon, ratón (glow completo) | ✅ 0,084 % |
| `parity/neon/desktop-1440/{before,after}-gameover.png` | «GAME OVER» + causa | ✅ igual |
| `parity/retro/*/{before,after,diff}.png` | Retro, 390 y 1440 | ✅ idénticas (0 píxeles) |
| `functional/pad-3-up.png` / `keys-3-up.png` | 3 × ▲ del mando frente a 3 × ↑ | ✅ idénticas |
| `functional/skin-cycle-{before,after}.png` | En pausa, antes y después de tres cambios de skin | ✅ idénticas |

## Hallazgos durante la implementación

1. **El canvas visible hereda `letter-spacing` del CSS.** El `body` tiene `letter-spacing: 0.01em` y el canvas lo hereda: `getComputedStyle(canvas).letterSpacing` es `"0.14px"`. Su `ctx.letterSpacing` lee `''`, pero `measureText` y `fillText` aplican ese espaciado. Un canvas auxiliar (fuera del DOM) usa `0px`, así que el HUD cacheado salía ~1 px más estrecho por texto: `measureText("PUNTOS ")` mide 70,98 en el canvas visible y 70 en el auxiliar. **Arreglo:** `syncCache` copia el `letter-spacing` calculado del canvas visible y `ctxOf` lo aplica a cada canvas auxiliar. Con esto, el diff del HUD y de la batería pasa de ~0,4 % a 0. **NEON ASCENT tiene probablemente la misma diferencia en su HUD cacheado** (fuera de alcance; anotado para `game-performance-booster`).
2. **Los contornos discontinuos del glitch no van en sprite.** Los avisos («warn», 2 px) y los bloques ya desaparecidos («gone», 1 px) se emborronaban al dibujarse como sprite en posiciones de medio píxel. Como no tienen glow, ahora se dibujan en vivo (un `setLineDash` por carril). Solo el bloque sólido, que sí tiene glow, usa sprite.
3. **Audio y pausa.** El `pointerup` del propio botón START (o cualquier gesto) llamaba a `unlockCrossAudio`, que reanudaba el contexto recién suspendido. `cross-audio.ts` ahora recuerda que el juego está en pausa y no reanuda hasta que `setCrossAudioPaused(false)` lo pide.
4. **`TaskDuration` no mide el coste del juego.** Con DPR 3, la mayor parte del tiempo del hilo principal por fotograma (≈ 5 ms de ≈ 5,7 ms con CPU ×4) es despacho de entradas, estilo, composición y subida del canvas a la GPU: el bucle del juego solo es ≈ 0,6–0,9 ms. Por eso el criterio «≤ 80 % de `TaskDuration`» no se cumple aunque el trabajo propio del juego cae un 47–63 % y los dibujos un 75–84 %. Para próximos specs, el criterio debería medir el callback de rAF ([`scripts/loopcost.mjs`](scripts/loopcost.mjs)).
5. **Picos con toques sintéticos en headless.** Comparando métodos de toque ([`data/pad-taps-methods-after.json`](data/pad-taps-methods-after.json)), los picos de 35–90 ms solo aparecen cuando el toque cae sobre un botón del mando, nunca con toques en zonas vacías ni sin toques. Se dan igual en `origin/main` y en NEON ASCENT, y el primer toque es el peor, porque crea el `AudioContext`. La traza los sitúa en el despacho del evento y en la GPU de headless. Conviene confirmarlo en un móvil real.
