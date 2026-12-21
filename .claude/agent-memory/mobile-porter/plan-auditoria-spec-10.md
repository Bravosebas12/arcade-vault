---
name: plan-auditoria-spec-10
description: Plan exacto de la auditoría móvil post-implementación de SPEC 10 (neon-ascent): comprobaciones de código, capturas y rutas; ejecutar cuando exista la rama spec-10-neon-ascent-game
metadata:
  type: project
---

# Plan de auditoría post-implementación — SPEC 10 NEON ASCENT

Estado: `implementada` — ejecutado el 2026-12-21 (informe `docs/evidence/spec-10/README.md`). El MCP de Playwright no estaba disponible: se usó `playwright-core` desde el scratchpad con `executablePath` al Chromium de `%LOCALAPPDATA%/ms-playwright/chromium-1243`. Ojo: en escritorio el mando queda bajo el pliegue; hay que hacer `scrollIntoViewIfNeeded` antes de `mouse.down` o el clic no llega. Disparador: existe la rama `spec-10-neon-ascent-game` y `features/arcade/neon-ascent/`.
**Why:** el usuario pidió que la revisión de este juego haga SOLO dos cosas: (1) validar el código contra diseño (bloque GAMEPAD de `references/home-about/styles.css` / `app/globals.css`, skins de `references/templates/games with themes/neon-ascent/`) y spec 10; (2) capturas con el MCP de Playwright según la regla de CLAUDE.md, y copiar las relevantes a `docs/evidence/spec-10/`.
**How to apply:** no auditar otras pantallas ni re-estilar; informe en `docs/evidence/spec-10/README.md` (tabla captura → qué muestra → veredicto). Antes: `npm install` (el worktree no tenía node_modules el 2026-12-21) y leer `node_modules/next/dist/docs/` si se va a recomendar `viewport`/`manifest`.

## 0. Preparación
- `git checkout spec-10-neon-ascent-game`, `npm run build`, `npx next start` en segundo plano; parar el servidor al final.
- Contextos Playwright: `mobile-390` = 390×844, `isMobile: true`, `hasTouch: true`, DPR 3; `mobile-844` = 844×390 mismo contexto (horizontal); `desktop-1440` = 1440×900; `desktop-1280` = 1280×720. Extra si hay dudas: `mobile-360` 360×640 (Android bajo) y `mobile-390s` 390×664 (Safari con barra).
- En cada captura: inyectar estilo sin animaciones/transiciones, `await document.fonts.ready`, `scrollTo(0,0)`. Comprobar `(pointer: coarse)` = true en el contexto móvil antes de probar GIRA EL MÓVIL.

## 1. Comprobaciones de código (leer el diff de la rama)
1. `ArcadePlayer`: props nuevas opcionales (`compact`, `pad`, `skin`, `home`); los otros 4 juegos no las pasan (grep en sus `*Player.tsx`). Acción `pause`/`setPaused` explícita para GIRA EL MÓVIL (hoy solo existe `togglePause`).
2. `arena-fit.ts`: fórmula compacta en `fitArenaScreen` + test; los mismos números en la CSS `.av-arena-compact` (idealmente pasados como variables CSS desde TS, sin literales duplicados). Presupuesto real a 390×844: medir HUD, CRT (padding 6 + `.crt-bottom`), separación 16 y mando; sumar márgenes de `.av-player` (32 arriba, 32 abajo hoy).
3. `Hud.tsx`: botones COLORES y ◂ REGRESAR solo con su prop; `.hud-actions` con `flex-wrap` en ≤ 620 px (hoy no tiene wrap → riesgo de scroll horizontal); altura de botones ≥ 44 px; etiqueta corta "◂ ARCADE VAULT"; qué hace la fila de stats en compacto.
4. `Gamepad.tsx`: DOM coherente con las clases `.gp`, `.gp-body`, `.gp-col`, `.gp-dpad` (`.dp-up/down/left/right`, `.dp-hub` + `.dp-hub-gem`), `.gp-actions` (`.ab.a/.ab.b` con `.ab-letter` y `.ab-ring`), `.gp-vapor` (neon), `.gp-cabinet` (retro), `.gp-brand` "ARCADE VAULT ◆ NEON ASCENT"; `pointerdown` + `preventDefault`; `.on` se quita en `pointerup`, `pointercancel` y `lostpointercapture`; `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` en el mando; `role="group" aria-label="Mando"`, `aria-label` por botón; ↓ con `aria-disabled` y sin `.on`; en compacto ocultos `.gp-top`, `.gp-bottom`, `.gp-col-mid`, `.gp-legend` (y `.gp-col-label` si existe); `margin-top: 16px` sobrescribe el `22px` de `.gp`.
5. `NeonAscentCanvas`: `pointerdown` con `preventDefault`, ignora botón ≠ 0 de ratón, cuenta multitáctil; `touch-action: none` + `user-select: none` en el canvas; toques ignorados en pausa; `padPresses` consumidos por fotograma; `padToTaps` puro y con test; `useKeyDown` ignora `repeat`; `glowMobile` por `matchMedia("(pointer: coarse)")`; `hudScale` aplicado a todos los textos (HUD 36 px, carteles, causa) y la banda del HUD crece con la escala.
6. `Nav.tsx` + `shared/lib/immersive-paths.ts` (+ test): `null` solo en `/juegos/neon-ascent/jugar`; sin hueco.
7. Skin: `?skin=` leído en efecto (re-ejecutado al volver por Cache Components, con caída a `classic`); `history.replaceState`; el mando cambia de tema con la skin.
8. GIRA EL MÓVIL: condición `pointer: coarse` + horizontal; no aparece con el modal abierto ni cuando el teclado virtual estrecha el viewport (Android); pausa al entrar, no reanuda solo.
9. `app/layout.tsx`: si se añade `export const viewport`, que NO ponga `maximumScale`/`userScalable: false`; si pone `viewportFit: "cover"`, el mando y el HUD deben usar `env(safe-area-inset-*)`.
10. Ningún cambio visual en los otros 4 juegos (comparar capturas antes/después de uno, p. ej. snake a 390).

## 2. Capturas (ruta base `.playwright-screenshots/player/<feature>/<viewport>/<estado>.png`)
| feature | viewport | estados |
| --- | --- | --- |
| `immersive-layout` | mobile-390, mobile-390s, mobile-360, desktop-1440, desktop-1280 | `intro.png` (¡SUBE!), `playing.png`, `full-page.png` (fullPage, para ver qué queda bajo el pliegue) |
| `skins` | mobile-390, desktop-1440 | `classic.png`, `neon.png`, `retro.png` (vía `?skin=` y vía botón COLORES) |
| `gamepad` | mobile-390, desktop-1440 | `idle-classic.png`, `idle-neon.png`, `idle-retro.png`, `pressed-up.png`, `pressed-a.png`, `pressed-right.png`, `down-disabled.png` (+ `gamepad.styles.json`: tamaños de `.dp`/`.ab`, separación, `touch-action`) |
| `hud` | mobile-390, desktop-1440 | `actions.png` (5 botones; + `hud.styles.json` con altura de botones y `scrollWidth` del documento) |
| `pause` | mobile-390 | `paused-hud.png`, `paused-start.png` (si START visible) |
| `rotate-hint` | mobile-844 | `rotate.png` (GIRA EL MÓVIL + pausado), y volver a 390×844 `back-portrait.png` |
| `game-over-modal` | mobile-390, desktop-1440 | `canvas-game-over.png` (causa visible), `modal.png`, `modal-input-focus.png` (foco en el input; en móvil comprobar zoom: `visualViewport.scale`), `saved.png` |
| `no-nav` | desktop-1440, mobile-390 | `top.png` (sin `.av-nav` ni hueco) ; comparar con `shared/nav/mobile-390/other-route.png` (`/biblioteca` sigue con nav) |
| `touch-input` | mobile-390 | `after-tap.png` (tras `page.touchscreen.tap` en el canvas: salto, sin scroll ni zoom; registrar `scrollY`, `visualViewport.scale`, `getSelection().toString()` en `touch.styles.json`) |
- Leaderboard (solo si el usuario lo pide): `hall-of-fame/tabs/desktop-1440/neon-ascent.png`, `game-detail/top10/mobile-390/neon-ascent.png`, `library/platform-chip/mobile-390/filtered.png`.
- Mediciones obligatorias a 390×844: ancho y alto del `<canvas>` mostrado (objetivo spec ≥ 330 px de ancho), `document.documentElement.scrollWidth <= 390`, `getBoundingClientRect().bottom` del mando ≤ 844, tamaño mínimo de cada objetivo táctil.
- Copiar a `docs/evidence/spec-10/player/<viewport>/` las relevantes y escribir el README con veredictos.

## 3. Hallazgos de la revisión del spec (2026-12-21) a verificar en el código
Ver filas de 2026-12-21 en [[MEMORY]]: presupuesto de altura irreal (HUD 110 px no se cumple con 4 stats + 5 botones), `.hud-actions` sin wrap, botones < 44 px, orientación falsa con teclado Android, falta acción `pause`, riesgo 522 dice "200 px reservados" (contradice 336), input del modal de 14 px (zoom iOS), sin `viewport`/`themeColor`/manifest.
