# SPEC 17 — Evidencia: cuentas con Supabase Auth

**Fecha:** 2026-12-21 · **Navegador:** Chromium headless, 390×844 y 1440×900, build de producción.

> **Alcance de esta verificación.** El proyecto real de Supabase aún no tiene la fase 1 configurada (la CLI no tiene sesión), así que la migración **no está aplicada**. Los flujos se probaron contra un Supabase **simulado**: las migraciones reales del repositorio sobre un Postgres embebido (PGlite) y una imitación de las rutas de Auth y REST que usa la app. Los correos y las cuentas de las capturas son ficticios.

## Resultado

| Comprobación | Resultado |
| --- | --- |
| `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` | Sin errores (546 tests; 1 aviso de lint anterior, en `docs/evidence/spec-16`) |
| Migración sobre PGlite: permisos, RLS, nombres y `submit_score` | 28 de 28 |
| Flujos en el navegador contra el Supabase simulado | Todos correctos |
| Sin variables de Supabase | La app funciona como invitado y el formulario avisa |
| Proyecto real: login con un correo inexistente | «CORREO O CONTRASEÑA INCORRECTOS» |
| `supabase-js` fuera del JS inicial de la Home | Correcto |
| Tipo de renderizado de las rutas existentes | Sin cambios; `/acceso` sigue siendo estática |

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

## Pendiente contra el proyecto real

1. Completar la fase 1 de «Configuración externa».
2. Aplicar la migración, ejecutar `npm run db:types` y revisar los avisos de seguridad. `database.types.ts` se amplió a mano con la forma esperada; el comando debe regenerarlo.
3. Repetir los criterios con correos reales. En especial, los que el simulador no puede demostrar:
   - que `onboarding@resend.dev` funciona como remitente;
   - que las demás sesiones no se renuevan tras cambiar la contraseña.
4. Borrar las cuentas y puntuaciones de prueba.
