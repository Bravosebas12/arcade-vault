# SPEC 17 — Evidencia: cuentas con Supabase Auth

**Fecha:** 2026-12-21 · **Navegador:** Chromium headless, 390×844 y 1440×900, build de producción.

> **Alcance de esta verificación.** Todos los flujos se probaron contra un Supabase **simulado**: las migraciones reales del repositorio sobre un Postgres embebido (PGlite) y una imitación de las rutas de Auth y REST que usa la app. Los principales se repitieron después contra el **proyecto real** (ver «Proyecto real»). Las capturas son del simulado, con correos y cuentas ficticios.

## Resultado

| Comprobación | Resultado |
| --- | --- |
| `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` | Sin errores (546 tests; 1 aviso de lint anterior, en `docs/evidence/spec-16`) |
| Migración sobre PGlite: permisos, RLS, nombres y `submit_score` | 28 de 28 |
| Flujos en el navegador contra el Supabase simulado | Todos correctos |
| Sin variables de Supabase | La app funciona como invitado y el formulario avisa |
| `supabase-js` fuera del JS inicial de la Home | Correcto |
| Tipo de renderizado de las rutas existentes | Siguen prerenderizadas (○/◐) y `/acceso` es estática. No se compiló la versión anterior para compararlas |

## Proyecto real

Con la migración aplicada y la fase 1 configurada, a 1440 px.

| Comprobación | Resultado |
| --- | --- |
| `npm run db:types` | Idéntico a lo escrito a mano |
| Registro con un correo real, enlace, CONTINUAR y perfil creado | Correcto, en otro navegador |
| `onboarding@resend.dev` como remitente SMTP | Funciona; solo entrega al dueño de la cuenta de Resend |
| Contraseña mínima de 8 en el servidor | Correcto: 7 caracteres dan `weak_password` |
| Login, contraseña incorrecta, recarga, panel de cuenta y cerrar sesión | Correcto |
| Puntuación de una cuenta, con su nombre y `user_id` | Correcto |
| Invitado con el nombre de una cuenta | Rechazado (`name_taken`) |
| Registro con un nombre ocupado | «ESE NOMBRE YA ESTÁ OCUPADO» |
| Recuperación por correo y login con la contraseña nueva | Correcto |
| Tras cambiarla: contraseña anterior y sesión de otro navegador | Rechazadas (`invalid_credentials`, `refresh_token_not_found`) |
| Leer `profiles` o `scores.user_id` sin sesión | Rechazado (`42501`) |
| Avisos de seguridad | `submit_score` e `is_player_name_available`, intencionados. `rls_auto_enable` es ajena a este spec: la usa el disparador de eventos `ensure_rls` y PostgreSQL no permite llamar directamente a ese tipo de función |
| Cuentas de prueba | Borradas; el ranking conserva sus 7 puntuaciones |

## Capturas

Cada una está en `mobile-390` y `desktop-1440`, salvo las de `shared/`.

| Captura | Qué muestra | Veredicto |
| --- | --- | --- |
| `auth/*/login.png`, `registro.png` | Las dos pestañas de `/acceso` | Correcto |
| `auth/*/registro-error.png` | Contraseña corta: mensaje, borde y foco en el campo | Correcto |
| `auth/*/revisa-tu-correo.png` | Tras registrarse, con REENVIAR en 60 s | Correcto |
| `auth/*/confirmar.png` | `/auth/confirm` antes de pulsar CONTINUAR | Correcto |
| `auth/*/elige-tu-nombre.png` | Otra persona ocupó el nombre antes de confirmar el correo | Correcto |
| `auth/*/cuenta.png` | Panel de cuenta | Correcto |
| `auth/*/recuperar.png`, `recuperar-enviado.png`, `nueva-contrasena.png` | Recuperación de contraseña | Correcto |
| `auth/*/enlace-caducado.png` | Enlace ya usado | Correcto |
| `player/*/nombre-de-cuenta.png` | Fin de partida con cuenta: nombre fijo | Correcto |
| `player/*/nombre-ocupado.png` | Invitado con el nombre de una cuenta | Correcto |
| `shared/mobile-390/barra-invitado.png`, `menu-elegir-nombre.png` | Barra en una línea y menú móvil | Correcto |

## Hallazgos corregidos

- **Barra a 390 px:** el botón de cuenta ocupaba dos líneas y desbordaba 6 px. Ya ocurría con «Iniciar Sesión».
- **Modal de fin de partida en móvil:** la caja del nombre quedaba aplastada. También era anterior.
- **Recuperación:** el límite de correos por dirección solo salta si la cuenta existe, así que mostrarlo la revelaría. Se responde igual que en un envío normal.

## Pendiente

1. Poner en español los asuntos de los dos correos en el panel de Supabase: en la prueba llegaron en inglés.
2. Antes de abrir la app a usuarios, la fase 2 de «Configuración externa».
