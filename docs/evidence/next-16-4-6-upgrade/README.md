# Actualización de seguridad de Next.js 16.4.2 → 16.4.6 y pruebas de regresión y rendimiento

Fecha: 2026-12-21. Rama: `spec-15-circuit-cross-game` (cambios de `package.json` / `package-lock.json`, para un commit `chore(deps)` aparte).

## Qué cambió

- `next` y `eslint-config-next` 16.4.2 → **16.4.6** (parche de la misma versión menor). `npm audit` marcaba `next` 16.0.0–16.4.4 con 7 avisos moderados (caché de `use cache` entre parámetros, bypass de SVG en el optimizador de imágenes, cookie HttpOnly en Edge, inyección de respuestas en self-hosted, envenenamiento de shells de fallback en Cache Components).
- `npm audit fix` (sin `--force`) para las dependencias de desarrollo: `vite` (crítico, servidor de desarrollo expuesto, llega por Vitest), `cross-spawn` (crítico, Windows), `minimatch`, `semver` y `typescript-eslint` (moderados). Resultado: **0 vulnerabilidades**.
- `npm run build` ya no se detiene con `SecurityFatalError`. Lint, `tsc --noEmit`, 408 tests y build: OK.

## Pruebas (build de producción, Chromium headless, `playwright-core` 1.63)

17 rutas × 2 tamaños (`desktop-1440` 1440×900 y `mobile-390` 390×844 táctil, DPR 3): Home, Biblioteca, Salón, Acerca de, Acceso y Detalle + Jugar de los 6 juegos. Datos completos en `report.json`.

| Comprobación | Resultado |
| --- | --- |
| Estado HTTP | 34/34 → 200; `/api/health` → 200 `{"supabase":"ok"}` |
| Errores de consola o de página / peticiones fallidas | 0 / 0 |
| Desbordamiento horizontal | ninguno |
| Barra de navegación | presente en todas salvo `/juegos/neon-ascent/jugar` y `/juegos/circuit-cross/jugar` (inmersivas), como debe |
| CLS | 0 en todas salvo Salón (0,017 escritorio, 0,088 móvil; < 0,1 = bueno) |
| JS por página (comprimido) | 150–167 KB; total de la página 250–318 KB |

### Carga en móvil con red 4G lenta (150 ms, 1,6 Mbps) y CPU ×4

| Ruta | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- |
| `/` | 1088 ms | 1356 ms | 240 ms | 0 |
| `/biblioteca` | 1080 ms | 1080 ms | 191 ms | 0 |
| `/salon` | 976 ms | 976 ms | 129 ms | 0 |
| `/juegos/circuit-cross` | 1072 ms | 1104 ms | 189 ms | 0 |
| `/juegos/circuit-cross/jugar` | 956 ms | 1220 ms | 83 ms | 0 |
| `/juegos/neon-ascent/jugar` | 952 ms | 1220 ms | 92 ms | 0 |
| `/juegos/asteroids/jugar` | 960 ms | 960 ms | 119 ms | 0 |

Todas con LCP < 2,5 s y CLS < 0,1 (umbral "bueno" de Core Web Vitals); TBT < 200 ms salvo la Home (240 ms, animaciones de su portada).

### Fotogramas de los juegos (4 s en juego, normal y con CPU ×4)

| Juego | Móvil 390 (normal / ×4) | Escritorio 1440 (normal / ×4) |
| --- | --- | --- |
| METEOR STORM | 60 / 60 fps | 52 / 48 fps |
| FALLING BLOCKS | 60 / 60 | 55 / 56 |
| BRICK BREAKER | 60 / 60 | 50 / 53 |
| NEON SNAKE | 60 / 60 | 57 / 51 |
| NEON ASCENT | 60 / 60 | 56 / 53 |
| CIRCUIT CROSS | 60 / 60 | 56 / 57 |

En móvil todos van a 60 fps estables (p95 16,7 ms), también con la CPU ×4: ningún juego está limitado por CPU. En escritorio el p95 es de 33 ms en todos los juegos por igual, también los más simples y sin depender de la carga: es la sincronización del compositor del Chromium headless en una ventana grande, no del juego. Conviene confirmarlo en un navegador real. La memoria (`performance.memory`) sale 9,5 MB en todos porque Chromium la redondea; no sirve para comparar.

## Capturas revisadas

`desktop-1440/` y `mobile-390/`: Home, Biblioteca, Salón, y la pantalla de juego de CIRCUIT CROSS, NEON ASCENT y METEOR STORM. Sin regresiones visuales tras la actualización.
