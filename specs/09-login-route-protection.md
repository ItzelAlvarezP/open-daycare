# SPEC 09 — Login real y protección de rutas

> **Estado:** Implementado
> **Depende de:** SPEC 03, SPEC 07, SPEC 08
> **Fecha:** 2026-12-02
> **Objetivo:** Implementar login con email y contraseña contra Supabase Auth y proteger las rutas privadas de la app con verificación en proxy y en servidor.

## Scope

**In:**

- Login real en `/login` con `supabase.auth.signInWithPassword`, usando Server Action + `useActionState`.
- Formulario de `/login` funcional: EMAIL y CONTRASEÑA se envían; EMAIL inicia vacío (se elimina el `defaultValue` mockup de SPEC 03); el CTA pasa de `<a href="#">` a submit real.
- Validación/errores inline sobre el CTA: mensaje claro para credenciales inválidas o error de Supabase, y manejo de campos vacíos con validación nativa/inline simple. Estilo consistente con el sistema (`clay`/`clay-dark`).
- Redirección post-login a la ruta original segura recibida por `next` (ej. `/children/mateo-fernandez`); si no hay `next` válido, redirige a `/`.
- Protección de rutas con defensa en profundidad:
  - `proxy.ts` + cliente Supabase de proxy refrescan sesión con `getClaims()` y hacen redirect optimista: usuario no autenticado en ruta privada → `/login?next=...`; usuario autenticado en `/login` → `next` válido o `/`.
  - Verificación server-side en `app/(app)/layout.tsx` (o equivalente server) con Supabase server client: si no hay usuario autenticado, `redirect("/login")`.
- Rutas públicas: `/login` y `/activate-account`. Rutas privadas: todo `app/(app)/*`, incluyendo `/supabase-test`.
- Usuario real en el footer del sidebar: mostrar `public.users.full_name`, label legible de rol y `daycares.name`. Requiere leer el perfil del usuario autenticado en servidor.
- Ajustes necesarios en clientes Supabase existentes (`utils/supabase/*`, `proxy.ts`) para soportar el flujo real, manteniendo el patrón oficial `@supabase/ssr` de Next.js.

**Out of scope (para futuros specs):**

- Logout real / sign-out; el botón “Cerrar sesión” del sidebar se mantiene como `href="#"`.
- Activación de cuenta real (`/activate-account`), invitaciones, signup y consentimiento persistido.
- “¿Olvidaste tu contraseña?”, recuperación de password, verificación de email, MFA, OAuth.
- Bifurcación post-login por rol (staff/parent/admin) y vistas familia.
- Registro de usuarios desde UI; se asume que existen usuarios válidos en Supabase Auth.
- Eliminación de `/supabase-test` (queda protegida, no se rediseña).
- Hardening completo de autorización por rol/RLS en UI más allá de requerir sesión autenticada.

## Data model

Este spec no crea tablas ni migraciones. Reutiliza Supabase Auth y el esquema existente:

```ts
// Sesión/Auth (Supabase)
type AuthUser = {
  id: string;
  email?: string;
};

// Perfil de aplicación (public.users + daycares)
type CurrentUserProfile = {
  id: string;
  fullName: string;
  role: "staff" | "parent" | "admin";
  daycareName: string;
};

type LoginActionState = {
  error?: string;
};
```

Fuente de verdad: `auth.users` para credenciales/sesión; `public.users` para perfil/rol/guardería; `public.daycares` para nombre de guardería. El mapeo de rol a etiqueta UI: `staff → "Docente"`, `parent → "Familia"`, `admin → "Admin"`.

## Implementation plan

> Antes de escribir código: cargar la skill `supabase` y leer las guías de Next.js 16 en `node_modules/next/dist/docs/` relevantes a `proxy.ts`, Server Actions, autenticación y cache components. Usar Context7 para confirmar el patrón actual de Supabase SSR + Next.js 16 (`@supabase/ssr`, `getClaims()`, proxy, server client con cookies).

1. **Preparar helpers de auth/server**. Revisar `utils/supabase/{client,server,middleware}.ts` y ajustar solo lo necesario al patrón oficial actual. Añadir helper server para obtener usuario autenticado y perfil (`public.users` join/select `daycares.name`) con tipos claros; no exponer secretos. Manual: `npx tsc --noEmit` pasa.
2. **Proteger rutas en `proxy.ts`**. Extender `proxy.ts`/`utils/supabase/middleware.ts` para: refrescar sesión con `getClaims()`, detectar rutas públicas (`/login`, `/activate-account`) y privadas, redirigir no autenticado a `/login?next=<ruta original>` y autenticado en `/login` a `next` seguro o `/`. Validar `next` como ruta interna segura (solo path relativo que empiece con `/` y no `//`). Manual: sin sesión, `/` redirige a `/login`; con sesión, `/login` redirige a `/`.
3. **Verificación server-side en app privada**. Actualizar `app/(app)/layout.tsx` para verificar usuario con Supabase server client; si no hay sesión, `redirect("/login")`. Cargar perfil real y pasarlo al sidebar. Mantener comportamiento compatible con `cacheComponents` (acceso a cookies/auth vuelve la ruta dinámica, esperado). Manual: navegación directa a `/children` sin sesión redirige a `/login`.
4. **Sidebar con usuario real**. Actualizar `app/_components/app-sidebar.tsx` para recibir props de usuario (`fullName`, rol legible, guardería) y renderizar el footer real en lugar de “Caro Giménez / Maestra · Soles”. El botón “Cerrar sesión” permanece `href="#"`. Manual: con usuario staff autenticado, el sidebar muestra nombre y rol/guardería reales.
5. **Login funcional con Server Action**. Convertir `/login` a UI funcional: extraer formulario client con `useActionState` (o composición server+client equivalente) y crear Server Action en `app/(auth)/login/actions.ts` que valide campos, llame `supabase.auth.signInWithPassword`, retorne error inline ante fallo y redirija a `next` seguro o `/` ante éxito. Conservar layout visual de SPEC 03 salvo cambios necesarios: EMAIL vacío, CTA submit, error inline sobre el CTA. Manual: credenciales inválidas muestran error; credenciales válidas entran a `/`.
6. **Verificación final**. Ejecutar `npm run lint`, `npx tsc --noEmit`, `npm run build`. Probar con Playwright MCP en `.playwright-mcp/`: redirect sin sesión, login inválido, login válido, redirect a `next`, usuario autenticado visitando `/login`, sidebar con usuario real. Usar credenciales de prueba de SPEC 08 (`staff.soles@opendaycare.test` / password documentada en SPEC 08).

## Acceptance criteria

- [x] Un usuario no autenticado que visita `/`, `/children` o `/children/[childId]` es redirigido a `/login` (incluye `next` con la ruta original cuando aplica).
  > Evidencia: `curl` sin cookies → `307` a `/login?next=%2F`, `?next=%2Fchildren` y `?next=%2Fchildren%2Fmateo-fernandez`; con query string conserva `?next=%2Fchildren%3Ffoo%3Dbar`. Lógica en `proxy.ts:26-30`.
- [x] Un usuario autenticado que visita `/login` es redirigido a `/` o al `next` interno seguro.
  > Evidencia: Playwright con sesión iniciada → `/login` termina en `/`; `/login?next=%2Fchildren` termina en `/children` (`proxy.ts:32-35`).
- [x] `/login` y `/activate-account` son accesibles sin sesión; `/supabase-test` requiere sesión.
  > Evidencia: sin sesión `curl` → `/login` `200`, `/activate-account` `200`, `/supabase-test` `307` a `/login?next=%2Fsupabase-test`; con sesión `/supabase-test` renderiza. Rutas públicas en `proxy.ts:5`.
- [x] El formulario de `/login` envía email y contraseña por Server Action y usa `supabase.auth.signInWithPassword` contra Supabase real.
  > Evidencia: form con `action={action}` y `useActionState(login, …)` en `app/(auth)/login/login-form.tsx:9-13`; `signInWithPassword({ email, password })` en `app/(auth)/login/actions.ts:28`.
- [x] Con credenciales inválidas, el login no navega y muestra un error inline sobre el CTA con estilo consistente (`clay`/`clay-dark`), sin romper el layout.
  > Evidencia: Playwright con password incorrecta permanece en `/login?next=…` y muestra `alert` “Email o contraseña incorrectos.” sobre el CTA; estilos `border-clay bg-clay-soft text-clay-dark` en `app/(auth)/login/login-form.tsx:48-52`. Captura: `.playwright-mcp/spec09-login-error.png`.
- [x] Con credenciales válidas (`staff.soles@opendaycare.test`, password de SPEC 08), el login crea sesión y redirige a `/` o al `next` seguro.
  > Evidencia: Playwright con `staff.soles@opendaycare.test` → redirección a `/children/mateo-fernandez` (el `next` recibido); sidebar muestra la sesión real. Captura: `.playwright-mcp/spec09-authenticated-child.png`.
- [x] El parámetro `next` solo permite rutas internas seguras (path relativo comenzando con `/`, sin `//` ni URLs externas); valores inválidos caen a `/`.
  > Evidencia: `getSafeRedirectPath` rechaza `//`, `\`, URLs externas y loops a `/login` (`lib/auth/redirect.ts:5-11`). Playwright autenticado: `next=//evil.com`, `next=https://evil.com` y `next=/\evil.com` terminan todos en `/`.
- [x] `proxy.ts` refresca sesión con `getClaims()` y aplica redirects optimistas; `app/(app)/layout.tsx` realiza verificación server-side antes de renderizar el shell privado.
  > Evidencia: `getClaims()` en `utils/supabase/middleware.ts:35`; redirects en `proxy.ts:26-35`; `getCurrentUser()` + `redirect("/login")` en `app/(app)/layout.tsx:28-29`.
- [x] El sidebar muestra el usuario real autenticado: `full_name`, rol legible (`staff→Docente`, `parent→Familia`, `admin→Admin`) y `daycares.name`; el botón “Cerrar sesión” sigue siendo `href="#"`.
  > Evidencia: perfil vía `public.users` + `daycares(name)` (`lib/auth/current-user.ts:41`) y `ROLE_LABELS` (`:6-10`); Playwright muestra “Docente Soles” / “Docente · Guardería Sala Soles” (`app/_components/app-sidebar.tsx:166-170`); “Cerrar sesión” conserva `href="#"` (`:174-177`).
- [x] El campo EMAIL de `/login` inicia vacío; “¿Olvidaste tu contraseña?”, “Activá tu cuenta” y `/activate-account` permanecen sin wiring real.
  > Evidencia: input EMAIL sin `defaultValue` y vacío en Playwright (`app/(auth)/login/login-form.tsx:17-24`); “¿Olvidaste tu contraseña?” (`:41`) y “Activá tu cuenta” (`app/(auth)/login/page.tsx:50`) con `href="#"`; `/activate-account` responde `200` como página estática.
- [x] No se agregan tablas/migraciones nuevas; se reutiliza `auth.users`, `public.users` y `public.daycares`.
  > Evidencia: `git status` no muestra cambios en `supabase/`; solo existen `20261112201811_create_daycares_table.sql` y `20261112205420_create_users_table.sql` (SPEC 07/08).
- [x] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan sin errores.
  > Evidencia: lint exit 0; `tsc --noEmit` exit 0; `next build` compiló y generó las 17 rutas sin errores.

## Decisions

- **Sí:** alcance limitado a login real + protección de rutas. Decisión del usuario: “únicamente la parte de login”.
- **Sí:** Server Action + `useActionState` para login. Decisión del usuario; encaja con App Router y manejo de errores server-side.
- **Sí:** error inline sobre el CTA. Decisión del usuario; el mockup no define estado de error.
- **Sí:** redirect post-login a ruta original vía `next` seguro, fallback `/`. Decisión del usuario.
- **Sí:** defensa en profundidad: proxy optimista + verificación server-side. Decisión del usuario, alineada con Context7/Supabase/Next.js 16.
- **Sí:** rutas `(app)` privadas; `/login` y `/activate-account` públicas. Decisión del usuario.
- **Sí:** sidebar con usuario real (`full_name`, rol legible, `daycares.name`). Decisión del usuario; requiere lectura de perfil en servidor.
- **Sí:** “Cerrar sesión”, “¿Olvidaste tu contraseña?” y activar cuenta permanecen estáticos. Decisión del usuario por alcance.
- **Sí:** EMAIL vacío por defecto. Decisión del usuario; ajusta el prefill mockup de SPEC 03 a auth real.
- **Sí:** usar el usuario de prueba existente de SPEC 08 (`staff.soles@opendaycare.test`) y su password documentada en ese spec para verificación manual/E2E.
- **Sí:** validar `next` como ruta interna segura para evitar open redirect.
- **No:** logout real, signup/activar cuenta real, recuperación de contraseña, OAuth/MFA.
- **No:** bifurcación por rol post-login; se difiere hasta tener vistas familia.
- **No:** nuevas tablas o migraciones.

## Risks

| Risk | Mitigation |
| --- | --- |
| `cacheComponents` hace dinámico cualquier acceso a cookies/sesión | Limitar lectura de auth/cookies a server boundaries necesarios (`proxy`, layout/páginas privadas) y seguir guías Next.js 16 de auth con cache components |
| Open redirect vía parámetro `next` | Aceptar solo paths internos que comiencen con `/` y no con `//`; fallback a `/` |
| Proxy no es suficiente como única defensa | Mantener verificación server-side en `app/(app)/layout.tsx` antes de renderizar datos privados |
| Perfil en `public.users` ausente o inconsistente con Auth | Manejar caso nulo con fallback seguro (redirigir a `/login` o mostrar estado controlado) y documentar dependencia de SPEC 08 |
| El sidebar real depende de datos de `daycares`/`users` | Query server-side acotada al usuario actual; evitar exponer datos de otros usuarios |

## What is **not** in this spec

- Cerrar sesión real desde el sidebar.
- Activar cuenta, recuperación de contraseña, signup o invitaciones reales.
- Redirección por rol a vistas familia.
- Nuevas tablas, migraciones o cambios de RLS.
- Eliminación o rediseño de `/supabase-test`.

Cada uno de esos puntos, si se implementa, va en su propio spec.
