# Fix: modal de GAME OVER en móvil y mando verde en la skin retro (2026-12-21)

Hallazgos pendientes de la auditoría móvil de SPEC 10 (`docs/evidence/spec-10/README.md`):

- **Modal de GAME OVER (los 5 juegos):** a 390 px el botón GUARDAR PUNTUACIÓN se salía del modal, el campo del nombre (14 px) hacía que iOS Safari ampliara la página al enfocarlo y los botones medían 41 px.
- **Mando de NEON ASCENT en `retro`:** el tema ámbar `.gp-cabinet` chocaba con el canvas verde «Fósforo de pozo».

## Cambios

- `app/globals.css`, bloque documentado "Fix: GAME OVER modal on phones":
  - con `max-width: 620px` o `pointer: coarse`, el campo del nombre pasa a 16 px (iOS deja de ampliar) y los botones a 44 px de alto como mínimo;
  - con `max-width: 620px`, el campo y GUARDAR van en columna a todo el ancho, igual que JUGAR DE NUEVO y VOLVER AL VAULT.
  - En escritorio con ratón el modal sigue exactamente como el prototipo.
- `app/globals.css`, tema nuevo `.gp-phosphor` (añadido documentado, con la misma estructura que los temas del prototipo y la paleta retro F0–F3). `features/player/components/Gamepad.tsx` asigna `retro` a `.gp-phosphor`. El spec 10 lo recoge.

## Capturas (build de producción, Playwright con Chromium)

| Captura | Qué muestra | Veredicto |
|---|---|---|
| `game-over-modal/mobile-390/fix-neon-ascent.png` | Modal tras una partida real de NEON ASCENT: el campo y los tres botones a todo el ancho, dentro del modal | ✅ |
| `game-over-modal/mobile-390/fix-brick-breaker.png` | El mismo modal en BRICK BREAKER (lo comparten los 5 juegos) | ✅ |
| `game-over-modal/mobile-360/*.png` | Igual a 360×640 | ✅ |
| `game-over-modal/desktop-1440/fix-brick-breaker.png` | Escritorio sin cambios: campo y botón en fila, como el prototipo | ✅ |
| `gamepad/mobile-390/fix-retro-phosphor.png` | `?skin=retro` en móvil: el mando verde fósforo combina con el canvas | ✅ |
| `gamepad/desktop-1440/fix-retro-phosphor.png` | Lo mismo en escritorio, con el mando en una fila | ✅ |

**Mediciones** (`measurements.json`): a 390 y 360 px todos los botones del modal quedan dentro del viewport (390: de 39 a 351 px; 360: de 39 a 321 px) y miden 44 px; el campo mide 16 px y `visualViewport.scale` sigue en 1 tras enfocarlo; en escritorio `.input-row` sigue en `row`. El mando retro tiene la clase `gp gp-phosphor`, con fondo `#0b2a14 → #031a09`.

El zoom en iOS se comprueba por la regla (letra de 16 px); Chromium no reproduce el zoom de Safari, así que conviene confirmarlo en un iPhone real.
