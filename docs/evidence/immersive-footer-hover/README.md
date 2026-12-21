# Pantallas de juego inmersivas: sin pie de página y sin resaltado pegado en táctil

Fecha: 2026-12-21. Hallazgos 1 y 4 de la auditoría móvil de SPEC 15 (`docs/evidence/spec-15/README.md`); afectan a NEON ASCENT y CIRCUIT CROSS.

| Cambio | Archivo |
| --- | --- |
| `Footer` no se renderiza en `IMMERSIVE_PATHS`, igual que `Nav` (pasa a componente cliente con `usePathname`) | `shared/components/Footer.tsx` |
| Con `@media (hover: none)`, los botones del HUD de los reproductores inmersivos (`.av-arena-compact .hud-actions .btn`) no conservan el aspecto `:hover` tras un toque; el ratón en escritorio mantiene el `:hover` del prototipo | `app/globals.css` (añadido documentado junto al bloque del mando) |

## Verificación (build de producción, Playwright, táctil)

| Pantalla | Tamaño | Alto de la página / alto visible | Pie | COLORES tras tocarlo |
| --- | --- | --- | --- | --- |
| NEON ASCENT | 390×844 | 844 / 844 (antes 916) | no | sin brillo |
| NEON ASCENT | 360×740 | 740 / 740 | no | sin brillo |
| NEON ASCENT | 430×932 | 932 / 932 | no | sin brillo |
| CIRCUIT CROSS | 390×844 | 844 / 844 (antes 909) | no | sin brillo |
| CIRCUIT CROSS | 360×740 | 740 / 740 | no | sin brillo |
| CIRCUIT CROSS | 430×932 | 932 / 932 | no | sin brillo |

- El pie sigue en `/`, `/biblioteca` y `/juegos/asteroids/jugar` (escritorio 1440×900).
- En escritorio con ratón, `:hover` de COLORES sigue mostrando el brillo cian del prototipo.
- `mobile-390/*-after-colores-tap.png`: la página entera cabe; tras tocar COLORES la skin cambia y el botón vuelve a su aspecto normal. Veredicto: OK.

Decidido (2026-12-21): el mando sigue por debajo del borde de la ventana en escritorio. Se juega con teclado (como en SPEC 10) y reservarle sitio reduciría la pantalla del juego a unos 260–360 px de alto.
