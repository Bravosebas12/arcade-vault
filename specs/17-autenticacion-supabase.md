# SPEC 17 — Registro, login y recuperación de contraseña con Supabase Auth

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 03, SPEC 04, SPEC 06, SPEC 16
> **Fecha:** 2026-12-21
> **Nota de implementación:** el código está completo y probado contra un Supabase simulado (las migraciones reales sobre un Postgres embebido). Faltan la configuración de la fase 1, aplicar la migración, regenerar los tipos y repetir los criterios contra el proyecto real. Ver `docs/evidence/spec-17/README.md`.
> **Objetivo:** Sustituir el acceso simulado de `/acceso` por cuentas reales de Supabase Auth con correo y contraseña, con un nombre de jugador único que firma las puntuaciones.

---

## Por qué existe este spec

Hoy `/acceso` acepta cualquier dato y guarda `{ name }` en `localStorage["av_user"]`. No hay cuentas, y cualquiera puede firmar una puntuación con el nombre de otro.

La base ya existe:

- SPEC 04 dejó los clientes de Supabase y el refresco de sesión en `proxy.ts`.
- SPEC 06 dejó `scores.user_id`, que `submit_score` ya rellena con `auth.uid()`.

**Por qué se confirma el correo.** Demuestra que la cuenta es de quien usa ese correo. Sin confirmación, cualquiera podría registrar el correo de otra persona, y la recuperación de contraseña le daría esa cuenta a su dueño real.

**Por qué hay dos fases.** Todo se puede programar y probar en local, contra el proyecto remoto de Supabase. Abrirlo a otros usuarios exige además un dominio, porque sin él los correos no les llegan:

- El servicio de prueba de Supabase solo entrega a miembros del equipo (2 mensajes por hora). Además, los proyectos del plan gratuito creados desde el 2026-06-03 no pueden editar las plantillas de correo sin un SMTP propio, y este spec las necesita editadas.
- Resend sin dominio verificado solo entrega al correo del dueño de la cuenta. Basta para probar en local, pero no para usuarios reales.

---

## Alcance

**Entra:**

- **Registro** con nombre de jugador, correo y contraseña, y confirmación del correo.
- **Login** con correo y contraseña.
- **Elegir nombre:** pantalla "ELIGE TU NOMBRE" si otra persona ocupó el nombre pedido antes de que se confirmara el correo.
- **Recuperación de contraseña:** petición, correo y pantalla de nueva contraseña.
- **Panel de cuenta:** con sesión iniciada, `/acceso` muestra nombre, correo y CERRAR SESIÓN.
- **Sesión real** en `SessionProvider`, que se conserva al recargar y se sincroniza entre pestañas.
- **Tabla `profiles`** con el nombre único.
- **Puntuaciones firmadas:** con cuenta, el nombre es siempre el suyo. Sin cuenta se guarda como hasta ahora, salvo con el nombre de una cuenta.
- **Correos en español** de confirmación y recuperación, enviados con Resend como SMTP de Supabase.
- **Dos fases de configuración:** local, que cierra este spec, y producción, documentada para cuando haya dominio y despliegue.
- **Limpieza** del login simulado, de `av_user` y de los botones de Google y GitHub del prototipo.

**No entra (para specs futuros):**

- Login con Google, GitHub u otros proveedores (descartado), enlaces mágicos, passkeys y MFA.
- Cambiar el nombre o el correo, y borrar la cuenta desde la app.
- Reclamar puntuaciones antiguas de invitado.
- Página de perfil, avatar, historial o "TU MEJOR" desde Supabase (sigue saliendo de `av_scores`).
- Rutas protegidas: ninguna pantalla exige cuenta.
- CAPTCHA.
- Comprar el dominio, elegir dónde se despliega la app y desplegarla.
- Cambiar el formulario de contacto (SPEC 03) para que use el dominio nuevo.

---

## Configuración externa

La hace la persona. Los secretos se escriben **solo** en el panel de Supabase: nunca en el repositorio, en `.env.local` ni en el chat. La app no necesita variables nuevas.

`<ref>` es el subdominio de `NEXT_PUBLIC_SUPABASE_URL` y `<dominio>` es el dominio de producción. El código es el mismo en las dos fases: usa el origen de la página actual para construir sus URL.

### Fase 1 — Local (necesaria para implementar)

La app corre en `http://localhost:3000` y usa el proyecto remoto de Supabase. No hace falta dominio ni despliegue.

| Dónde | Qué |
| --- | --- |
| **CLI** | En PowerShell, en la carpeta del proyecto: `npx supabase login` y `npx supabase link --project-ref <ref>`. |
| **Resend** | Crear una clave de API solo para Supabase. |
| **Supabase → SMTP** | Host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña = la clave de API, remitente `onboarding@resend.dev` y nombre "Arcade Vault". |
| **Supabase → proveedor Email** | "Confirm email" **activado** (ya lo está) y contraseña mínima de `8`. |
| **Supabase → URL** | Site URL: `http://localhost:3000`. Redirección permitida: `http://localhost:3000/auth/confirm`. |
| **Supabase → plantillas** | Las dos de la tabla «Plantillas». |

Limitaciones de esta fase:

- Solo recibe correos el dueño de la cuenta de Resend.
- Los enlaces de los correos solo abren en el PC donde corre la app.
- El diseño móvil se comprueba a 390 px en el PC.

### Fase 2 — Producción (antes de abrirlo a usuarios)

No forma parte de los criterios de aceptación de este spec. Solo cambia configuración, no código.

| Dónde | Qué cambia |
| --- | --- |
| **Resend** | Verificar `<dominio>` con sus registros DNS. |
| **Supabase → SMTP** | Remitente `no-reply@<dominio>`. Revisar el límite de correos por hora. |
| **Supabase → URL** | Site URL: `https://<dominio>`. Añadir la redirección `https://<dominio>/auth/confirm`. |
| **Despliegue** | Definir las dos variables `NEXT_PUBLIC_SUPABASE_*`. |

Después se repite en producción, con un correo que no sea del equipo: registro, confirmación, login y recuperación.

Local y producción comparten el mismo proyecto de Supabase, así que también comparten cuentas y puntuaciones. Separarlos en dos proyectos iría en otro spec.

### Plantillas

Son iguales en las dos fases.

| Plantilla | Enlace del botón |
| --- | --- |
| Confirm signup | `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` |
| Reset password | `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery` |

El HTML de las dos plantillas se guarda en `supabase/templates/` como referencia versionada.

---

## Modelo de datos

### Tabla `public.profiles`

```sql
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  player_name text not null constraint profiles_player_name_key unique check (
    char_length(player_name) between 1 and 10
    and player_name = btrim(player_name)
    and player_name = upper(player_name)
    and player_name <> 'INVITADO'
  ),
  created_at  timestamptz not null default now()
);
```

- **Nombre reservado:** `INVITADO` es el nombre por defecto de los invitados. Si alguien lo registrara, ningún invitado podría guardar con él.
- **RLS activado.** Se revocan todos los permisos a `anon` y `authenticated`. Después se conceden a `authenticated`:
  - `select`, con la política `(select auth.uid()) = id`;
  - `insert (id, player_name)`, con `with check ((select auth.uid()) = id)`.
- **El nombre no cambia:** no hay permiso de `update` ni `delete`, y la clave primaria limita a un perfil por cuenta.

### Cuándo se crea el perfil

El perfil se crea **la primera vez que la cuenta entra**, no al enviar el registro. Así, una cuenta sin confirmar no bloquea un nombre.

- El nombre del formulario viaja en `user_metadata.player_name`. En el primer acceso, la app crea el perfil con él.
- Si mientras tanto lo ocupó otra persona, aparece "ELIGE TU NOMBRE".

### Funciones

Las dos son `security definer` con `set search_path = ''`. Se revoca su `execute` a `public` y se concede a `anon` y `authenticated`.

- **`is_player_name_available(p_player_name text) returns boolean`** (nueva): `true` si el nombre es válido y está libre. No devuelve ningún otro dato.
- **`submit_score(...)`**: misma firma, validaciones y límite de 10 s, que se comprueba con el nombre final. Cambia quién firma:

| Quién llama | Nombre guardado | `user_id` |
| --- | --- | --- |
| Cuenta con perfil | El de `profiles`; ignora `p_player_name` | `auth.uid()` |
| Invitado o cuenta sin perfil | `p_player_name`. Si `upper(p_player_name)` está en `profiles`, falla con `name_taken` | `null` |

### Tipos de la app

```ts
// features/session/model/user.ts
export type SessionUser = { id: string; name: string; email: string };
export type SessionState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "needs-name"; id: string; email: string; takenName: string | null }
  | { status: "authenticated"; user: SessionUser };

// features/auth/model/auth.ts
export type AuthMode = "login" | "registro" | "recuperar"; // valor de ?modo=
export type AuthField = "name" | "email" | "password";
export type AuthResult =
  | { status: "ok" }
  | { status: "check-email" }
  | { status: "error"; message: string; field?: AuthField; canResend?: boolean };
```

`useSession()` devuelve `{ session, user, claimName, signOut }`, donde `user` es `null` salvo en `authenticated`. Desaparece `login(user)`: la sesión cambia cuando Supabase lo notifica.

### Reglas de los campos

| Campo | Regla | En la petición |
| --- | --- | --- |
| Nombre | 1–10 caracteres, sin ser `INVITADO` | Sin espacios alrededor y en mayúsculas |
| Correo | Obligatorio y con formato de correo | Sin espacios alrededor |
| Contraseña nueva | Mínimo 8 caracteres y máximo 72 bytes en UTF-8 | Tal cual, sin recortar |
| Contraseña (login) | No vacía | Tal cual |

### Mensajes de error

`features/auth/lib/auth-errors.ts` traduce el `code` de Supabase, nunca el texto del mensaje.

| Caso | Mensaje | Campo |
| --- | --- | --- |
| `invalid_credentials` | CORREO O CONTRASEÑA INCORRECTOS | — |
| `email_not_confirmed` | CONFIRMA TU CORREO PARA ENTRAR (con botón REENVIAR) | — |
| `email_address_invalid` | ESE CORREO NO ES VÁLIDO | Correo |
| `weak_password` | LA CONTRASEÑA ES DEMASIADO DÉBIL | Contraseña |
| `same_password` | USA UNA CONTRASEÑA DISTINTA DE LA ANTERIOR | Contraseña |
| `over_request_rate_limit`, `over_email_send_rate_limit` | DEMASIADOS INTENTOS. ESPERA UNOS MINUTOS | — |
| `signup_disabled`, `email_provider_disabled` | EL REGISTRO ESTÁ CERRADO | — |
| Nombre ocupado | ESE NOMBRE YA ESTÁ OCUPADO | Nombre |
| Enlace de correo inválido o caducado | EL ENLACE NO ES VÁLIDO O HA CADUCADO | — |
| Sin variables, sin red o código desconocido | NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO | — |

---

## Comportamiento

### Registro (`/acceso?modo=registro`)

1. Se validan los campos en el navegador. Si algo falla, no hay petición.
2. Se llama a `is_player_name_available`. Si devuelve `false`, se avisa en el campo.
3. Se llama a `signUp` con `data.player_name` y `emailRedirectTo` = `<origen>/auth/confirm`.
4. Se muestra "REVISA TU CORREO", con REENVIAR disponible cada 60 s.

Si el correo ya tenía cuenta, Supabase no lo indica y la pantalla es la misma. El texto lo cubre: "SI YA TIENES CUENTA, INICIA SESIÓN O RECUPERA TU CONTRASEÑA".

### Login (`/acceso`)

- **Correo y contraseña:** `signInWithPassword`. Con perfil se navega a `/biblioteca`; sin él aparece "ELIGE TU NOMBRE".

### Elegir nombre (`/acceso` con estado `needs-name`)

- Indica qué nombre se ocupó mientras tanto, y la caja sale vacía.
- Al confirmar, se inserta el perfil y se navega a `/biblioteca`.
- Si el `insert` falla por duplicado, se vuelve a leer el perfil. Si ya existe (creado en otra pestaña), se continúa; si no, el nombre está ocupado.
- Se puede salir sin elegir, y también cerrar sesión. Hasta elegirlo se juega y se guarda como invitado. La barra muestra "Elegir nombre" y lleva a `/acceso`.

### Recuperar la contraseña

1. El login enlaza "¿OLVIDASTE TU CONTRASEÑA?" a `/acceso?modo=recuperar`, que solo pide el correo.
2. Se llama a `resetPasswordForEmail` con `redirectTo` = `<origen>/auth/confirm`.
3. Siempre se muestra "SI ESE CORREO TIENE CUENTA, RECIBIRÁS UN ENLACE", exista o no.
4. El enlace abre `/auth/confirm`, que tras pulsar CONTINUAR muestra el formulario de nueva contraseña.
5. Se llama a `updateUser({ password })`, se cierran las demás sesiones con `signOut({ scope: "others" })` y se navega a `/biblioteca`.

### `/auth/confirm`

- Lee `token_hash` y `type` (solo acepta `email` y `recovery`) y muestra un botón CONTINUAR.
- **Solo al pulsarlo** se llama a `verifyOtp`. Algunos filtros de correo abren los enlaces automáticamente y los gastarían antes que el usuario.
- Funciona aunque el correo se abra en otro dispositivo.
- Tras verificar, quita el `token_hash` de la URL.
- Con `type=email`, la sesión queda iniciada y se continúa como en el login.
- Con un enlace inválido o caducado, muestra el error y un enlace para pedir otro.

### Cierre de sesión

`signOut({ scope: "local" })` cierra este navegador y no los demás dispositivos. Si falla, el panel muestra el error y la sesión sigue. JUGAR COMO INVITADO solo navega a `/biblioteca`.

### Pantalla `/acceso`

- **Aspecto:** conserva la tarjeta, las pestañas y las clases del prototipo. El login pide "Correo electrónico" en lugar de "Usuario". Se quitan los botones de Google y GitHub.
- **Modo:** la URL es la única fuente de verdad, y cualquier valor desconocido de `modo` es login. Cambiar de pestaña reemplaza la URL, sin añadir historial, y borra los errores.
- **Envío:** el botón se deshabilita y muestra "CONECTANDO…". No se puede enviar dos veces.
- **Errores:** se anuncian con `role="alert"`. El campo afectado lleva `aria-invalid`, `aria-describedby` y recibe el foco. Se conservan el nombre y el correo escritos.
- **Gestores de contraseñas:** `autocomplete` es `email`, `nickname`, `current-password` o `new-password`, según el campo.
- **Mientras carga la sesión** se muestra la tarjeta sin contenido, para que no aparezca el formulario y salte al panel.
- **Al salir de la ruta** se vacían los campos, porque Cache Components mantiene vivo el estado.

### Navegación

La barra conserva su diseño. Solo cambia el botón de la derecha, que siempre lleva a `/acceso` y ya no cierra la sesión:

| Estado | Botón de la barra | Menú móvil |
| --- | --- | --- |
| `loading` | Ocupa su sitio, pero no se ve ni recibe el foco | "Iniciar Sesión" |
| `guest` | "Iniciar Sesión" | "Iniciar Sesión" |
| `needs-name` | "Elegir nombre" | "Elegir nombre" |
| `authenticated` | El nombre, sin flecha ("KAI") | "Cuenta" |

- Con sesión, el botón lleva `aria-label="Cuenta de KAI"`, porque el nombre solo no explica qué hace.
- En las pantallas de juego la barra sigue sin aparecer.
- "CREAR CUENTA" y "EMPEZAR GRATIS →" de la Home apuntan a `/acceso?modo=registro`.

### Fin de partida

- **Con cuenta:** el modal muestra el nombre como texto, sin caja editable. No se modifica `av_player_name`.
- **Invitado o sin nombre:** la caja funciona como hoy, y el guardado sigue sin bloquear el modal.
- **Nombre de una cuenta:** si llega `name_taken`, el modal vuelve a mostrar la caja con "ESE NOMBRE ES DE UNA CUENTA. ELIGE OTRO O INICIA SESIÓN".
  - El segundo intento cambia el nombre de la entrada ya guardada en `av_scores`, sin añadir otra.
  - Si el jugador ya empezó otra partida (`runId` distinto), la respuesta se ignora.

---

## Arquitectura

- **Auth se llama desde el navegador**, con `createClient()` de `shared/lib/supabase/client.ts`. `@supabase/ssr` guarda la sesión en cookies, así que `proxy.ts` y `submitScore` la reciben sin cambios.
- **`SessionProvider`** importa el cliente con `import()` tras montar, para no añadir `supabase-js` al JS inicial de todas las páginas.
  - Se suscribe a `onAuthStateChange`. No espera otras llamadas de Supabase dentro del callback, porque puede bloquearse: el perfil se lee fuera de él.
  - Si no hay perfil y `user_metadata.player_name` es válido, intenta crearlo. Si no puede, pasa a `needs-name`.
  - Si falla la red al leer el perfil, no pasa a `needs-name`: muestra `user_metadata.player_name` o, si falta, el estado `guest`, y lo reintenta en la siguiente carga.
  - Sin variables de Supabase, el estado es `guest`.
  - Borra la clave antigua `av_user` al montar.
- **Ningún Server Component lee la sesión**, así que las páginas siguen prerenderizadas como hasta ahora.

**Archivos nuevos**

- `supabase/migrations/<timestamp>_add_profiles.sql`
- `supabase/templates/confirmation.html` y `recovery.html`
- `app/auth/confirm/page.tsx`
- `features/auth/model/auth.ts`
- `features/auth/lib/auth-form.ts`, `auth-errors.ts` y `auth-client.ts`, con sus tests
- `features/session/lib/profile.ts` (leer y crear el nombre), con su test
- `features/auth/components/`: `AuthForm.tsx`, `CheckEmail.tsx`, `RecoverForm.tsx`, `ChooseName.tsx`, `AccountPanel.tsx`, `ConfirmScreen.tsx` y `NewPasswordForm.tsx`
- `docs/evidence/spec-17/`

**Archivos que cambian**

- `app/acceso/page.tsx` y `features/auth/components/AuthScreen.tsx`
- `features/session/SessionProvider.tsx` y `features/session/model/user.ts`
- `shared/components/Nav.tsx`
- `features/home/components/HomeScreen.tsx` y `PricingSection.tsx`
- `features/arcade/components/ArcadePlayer.tsx` y `features/arcade/lib/play-state.ts`
- `features/player/components/GameOverModal.tsx` y `features/player/lib/score-storage.ts`
- `features/leaderboard/actions/submit-score.ts`
- `shared/lib/supabase/database.types.ts` (generado), `supabase/config.toml` y `CLAUDE.md`

**Archivos que se borran:** `features/session/lib/session-storage.ts` y su test.

---

## Plan de implementación

Partir de `main` actualizado. Antes de escribir código, leer `authentication-with-cache-components.md` en `node_modules/next/dist/docs/01-app/02-guides/` y usar las skills `supabase` y `supabase-postgres-best-practices`.

1. **Configuración local.** La persona completa la fase 1 de «Configuración externa». Se comprueba con `GET <url>/auth/v1/settings` que `email` está activo y `mailer_autoconfirm` es `false`. Se comprueba también que Supabase entrega un correo de prueba con `onboarding@resend.dev`. Reflejar en `config.toml` la confirmación y la contraseña mínima.
2. **Migración.** Crear `profiles`, sus permisos y su RLS, `is_player_name_available` y el nuevo `submit_score`. Aplicarla con `npx supabase db push --linked --yes`, ejecutar `npm run db:types` y revisar los avisos de seguridad. Prueba manual: un invitado sigue guardando puntuaciones.
3. **Lógica pura.** Crear `auth.ts`, `auth-form.ts`, `auth-errors.ts` y `profile.ts`, con los tests primero.
4. **Operaciones de Auth.** Crear `auth-client.ts` con tests que simulan el cliente: registro, nombre ocupado, credenciales incorrectas, correo sin confirmar, reenvío, recuperación y falta de variables.
5. **Sesión y pantalla.** Cambiar en el mismo paso `SessionProvider`, `Nav`, `AuthScreen` y `/acceso`, con el formulario, "ELIGE TU NOMBRE" y el panel, y borrar `session-storage.ts`. Van juntos porque desaparece `login(user)`. Apuntar los botones de la Home al registro.
6. **Correos.** Crear `/auth/confirm`, "REVISA TU CORREO", la recuperación, la nueva contraseña y las plantillas. Requiere que el SMTP del paso 1 entregue correos.
7. **Puntuaciones.** Añadir `name_taken` a `submitScore`, a `play-state` y al modal, y mostrar el nombre fijo con cuenta. Tests del reducer, de la acción y del cambio de nombre en `av_scores`.
8. **Documentación y evidencia.** Actualizar `CLAUDE.md`, incluida la lista de la fase 2, y guardar las capturas de Playwright en `docs/evidence/spec-17/`, sin correos reales visibles. Borrar del proyecto remoto las cuentas y puntuaciones de prueba.

---

## Criterios de aceptación

Se comprueban en local (`npm run build` y `npx next start` en `http://localhost:3000`) con la configuración de la fase 1.

**Registro y login**

- [ ] Registrar "px_kai" con un correo nuevo muestra "REVISA TU CORREO", no inicia sesión y no crea perfil.
- [ ] Abrir el enlace y pulsar CONTINUAR inicia sesión, crea el perfil `PX_KAI` y la barra muestra "PX_KAI", sin flecha.
- [ ] El enlace de confirmación funciona en un navegador distinto del que se usó para registrarse.
- [ ] Abrir el enlace sin pulsar CONTINUAR no lo gasta.
- [ ] Iniciar sesión sin confirmar muestra el aviso y REENVIAR envía otro correo.
- [ ] Registrar otro correo con "px_kai" muestra "ESE NOMBRE YA ESTÁ OCUPADO".
- [ ] No se puede elegir el nombre "INVITADO", ni en el registro ni en "ELIGE TU NOMBRE".
- [ ] Registrar un correo que ya tiene cuenta muestra la misma pantalla que uno nuevo.
- [ ] Una contraseña de 7 caracteres muestra un error y no hace ninguna petición.
- [ ] Una contraseña incorrecta y un correo sin cuenta muestran el mismo mensaje en el login.

**Nombre ocupado**

- [ ] Si dos personas piden el mismo nombre, se lo queda la primera que confirma. La segunda ve "ELIGE TU NOMBRE" y puede elegir otro.

**Recuperación**

- [ ] Pedir la recuperación muestra el mismo mensaje con un correo con cuenta y con uno sin cuenta.
- [ ] Con el enlace se puede guardar una contraseña nueva. La nueva funciona y la anterior deja de funcionar.
- [ ] Tras cambiarla, otro navegador con la sesión abierta no puede renovarla.
- [ ] Usar el enlace por segunda vez muestra "EL ENLACE NO ES VÁLIDO O HA CADUCADO".

**Sesión**

- [ ] Al recargar cualquier página, la sesión sigue activa.
- [ ] Iniciar o cerrar sesión en una pestaña actualiza la barra de otra pestaña abierta sin recargarla.
- [ ] Pulsar "PX_KAI" en la barra abre el panel de cuenta sin cerrar la sesión.
- [ ] Una cuenta sin nombre muestra "Elegir nombre" en la barra y en el menú móvil, y los dos llevan a "ELIGE TU NOMBRE".
- [ ] A 390 px, la barra cabe en una línea y sin desbordamiento con "Iniciar Sesión", "Elegir nombre" y un nombre de 10 caracteres.
- [ ] CERRAR SESIÓN vuelve a mostrar el formulario y no cierra la sesión de otro navegador.
- [ ] Un `av_user` antiguo no inicia sesión y se borra.
- [ ] Al salir de `/acceso` y volver, los campos están vacíos.

**Puntuaciones**

- [ ] Con cuenta, guardar crea una fila en `scores` con su nombre y su `user_id`.
- [ ] Con cuenta, llamar a `submit_score` con otro `p_player_name` guarda igualmente el nombre de la cuenta.
- [ ] Un invitado, o una cuenta sin nombre, guarda con un nombre libre y `user_id` nulo.
- [ ] Un invitado que guarda como "PX_KAI" no crea ninguna fila, y el modal pide otro nombre.
- [ ] Tras elegir otro nombre, `av_scores` tiene una sola entrada de esa partida, con el nombre nuevo.
- [ ] Las puntuaciones anteriores a la cuenta siguen en el ranking sin cambios.

**Seguridad**

- [ ] Sin sesión, leer o escribir en `profiles` es rechazado.
- [ ] Con sesión, leer `profiles` devuelve solo la propia fila. Insertar una fila con otro `id`, actualizar o borrar es rechazado.
- [ ] Ningún secreto de Resend aparece en el repositorio ni en el JS del navegador.
- [ ] Las consolas del navegador y del servidor no muestran correos, contraseñas ni tokens.
- [ ] Los avisos de seguridad de Supabase no muestran nada nuevo, salvo las funciones `security definer` ejecutables que son intencionadas.

**Calidad**

- [ ] Sin las variables de Supabase, la app funciona como invitado y el formulario muestra "NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO".
- [ ] Todos los formularios se completan solo con teclado, y cada error lleva el foco a su campo.
- [ ] A 390 px y a 1440 px, ningún estado de `/acceso` ni de `/auth/confirm` tiene desbordamiento horizontal.
- [ ] En `npm run build`, las rutas existentes mantienen el mismo tipo de renderizado que antes, salvo `/acceso`.
- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.

---

## Decisiones

- **Sí:** solo correo y contraseña. **No:** Google ni GitHub, descartados por decisión del usuario. Se retiran sus botones para no mostrar opciones que no funcionan.
- **Sí:** confirmar el correo. **No:** entrar sin confirmar, porque se podrían crear cuentas con correos ajenos.
- **Sí:** dos fases. En local se prueba todo con `onboarding@resend.dev`, sin esperar al dominio. El código no cambia entre fases.
- **Sí:** dominio propio con Resend en producción. **No:** Gmail como SMTP, por sus límites y el riesgo de spam. **No:** el servicio de prueba, que no llega a usuarios reales.
- **Sí:** crear el perfil en el primer acceso. **No:** un trigger al registrarse: las cuentas sin confirmar bloquearían nombres.
- **Sí:** `insert` con RLS para crear el perfil. **No:** otra función `security definer`; la política y las restricciones de la tabla bastan.
- **Sí:** nombre único en `profiles`. **No:** usar solo `user_metadata`, que el usuario puede editar y no garantiza unicidad.
- **Sí:** los invitados siguen jugando y guardando, como decidió SPEC 06.
- **Sí:** la base de datos impone el nombre de la cuenta. Una comprobación solo en la interfaz se saltaría llamando a la función.
- **Sí:** permitir un nombre con puntuaciones de invitado, sin reclamarlas. No hay forma de demostrar de quién son.
- **Sí:** enlaces con `token_hash` y un botón CONTINUAR. El enlace por defecto no sirve para sesiones en cookies y lo pueden gastar los filtros de correo.
- **Sí:** el nombre de la barra abre la cuenta. Cambia el prototipo, pero evita cierres accidentales y funciona igual en móvil.
- **Sí:** quitar la flecha "▾" del nombre, porque sugiere un menú que no existe. **No:** un menú desplegable, que añadiría un componente nuevo para una sola acción.
- **Sí:** llamar a Auth desde el navegador. Supabase limita los intentos por IP; desde una Server Action, todos los usuarios compartirían la del servidor.
- **No:** `supabase config push` para configurar Auth. Subiría también otros valores locales de `config.toml`, como `site_url`.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `onboarding@resend.dev` no funciona como remitente del SMTP de Supabase (Resend indica un dominio verificado como requisito). | Se comprueba en el paso 1. Si falla, solo se bloquea el paso 6 hasta tener el dominio; el resto avanza. |
| Se publica la app sin completar la fase 2 y los usuarios no reciben correos. | La fase 2 queda en `CLAUDE.md` como requisito previo a publicar. |
| El límite de correos (30 por hora al configurar el SMTP) se queda corto. | Se puede subir en el panel. REENVIAR espera 60 s. |
| Registros automáticos que gastan correos y dañan la reputación del dominio. | Límites por IP de Supabase. Si ocurre, CAPTCHA en su propio spec. |
| Las URL de vista previa de despliegues no están permitidas y sus enlaces de correo no funcionan. | Se prueba en localhost y, en la fase 2, en producción. |
| `is_player_name_available` permite averiguar qué nombres existen. | Los nombres ya son públicos en el ranking. No devuelve nada más. |
| Las cookies de sesión son legibles desde JavaScript, como requiere el cliente de navegador. | No se inserta HTML de usuarios y no se añaden scripts de terceros. |
| Cambios simultáneos en `ArcadePlayer` desde otras ramas. | Partir de `main` actualizado y limitar los cambios al nombre y al guardado. |

---

## Lo que **no** está en este spec

- Login con Google, GitHub u otros proveedores, enlaces mágicos, passkeys y MFA.
- Edición o borrado de la cuenta.
- Página de perfil, avatares e historial.
- Reclamar puntuaciones de invitado.
- Rutas protegidas y CAPTCHA.
- Compra del dominio, despliegue y ejecución de la fase 2.

Cada uno, si llega, irá en su propio spec.
