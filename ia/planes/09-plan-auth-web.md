# Plan de autenticación del front web — Next.js 16

> **Alcance:** solo la autenticación del Front: cliente de API, sesión, login, protección de rutas, layout privado y logout. **No** incluye listado, detalle ni formulario de productos.
> **Fecha:** 2026-12-03
> **Spec:** `ia/prompts/09-planificacion-auth-web.md`
> **Fuente de API:** únicamente `ia/planes/07-contrato-api.md`. No se leyó ni modificó `api/`.
> **Base:** `ia/planes/08-plan-bootstrap-web.md` ya está construido. No se reabren sus decisiones de bootstrap, Docker ni variables.
> **Entregable de esta fase:** este documento. No se escribe código de implementación aquí.

---

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. Verificar antes de continuar; si falla, no avanzar.
3. Mostrar archivos tocados y evidencia.
4. Preparar `git add` solo de los archivos del paso.
5. **No ejecutar `git commit`** hasta que el usuario lo pida; solo sugerir el mensaje.
6. Cada paso debe dejar el proyecto arrancando.

Verificación base de cada paso:

```bash
cd web && pnpm lint && pnpm build
```

En Docker:

```bash
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

> El repo usa **pnpm** en `web/`. El equivalente con npm sería `npm run lint` y `npm run build`, pero los scripts reales se invocan con pnpm.

---

## 1. Contexto verificado

- `web/` es Next.js **16.5.0**, React **19.3.1**, App Router, `src/`, Tailwind **4.3.3**, ESLint 10 y pnpm 12.26.0.
- El Front corre en **3001**; la API en **3000**. El navegador llama a la API por `NEXT_PUBLIC_API_URL=http://localhost:3000`.
- `SessionProvider` irá en `web/src/app/layout.tsx`; el layout actual usa `LayoutProps<"/">`.
- `web/src/app/globals.css` aún conserva el modo oscuro del scaffold (`prefers-color-scheme: dark`); se elimina en este plan.
- No existe `web/src/app/health-check/`; el plan 08 ya retiró la página temporal. Si reapareciera, se elimina en el paso 9.
- El contrato 07 documenta login, 401, 403, 404, 409, errores de red y el objeto de error. Es la única fuente sobre la API.
- El token no expira; no hay refresh que construir.
- No hay framework de tests en `web/` (`package.json` solo tiene `dev`, `dev:webpack`, `build`, `start`, `lint`). La verificación es lint + build + pruebas manuales en navegador.

---

## 2. Decisiones y justificación breve

| Tema                          | Decisión                                                                                                   | Justificación                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Restauración de sesión        | Leer `localStorage`, decodificar el JWT localmente y pintar `user`/`role`. Sin `GET /auth/me` al arrancar. | Arranque instantáneo, sin parpadeo ni petición extra. Un token inválido se detecta en la primera petición protegida (401).                     |
| Sincronización entre pestañas | No implementarla.                                                                                          | Es sobreingeniería para esta fase; la pestaña activa corrige con el primer 401. Se documenta como supuesto.                                    |
| `localStorage`                | Solo `accessToken`, clave `upc.accessToken`.                                                               | Una sola fuente de verdad; el rol se deriva al leer. El rol decodificado es manipulable y solo sirve para la UI.                               |
| Protección de rutas           | Layout cliente `ProtectedGate`; sin `middleware`. `/` redirige según sesión.                               | El token vive en `localStorage` y el middleware no puede leerlo. La protección real la pone la API; el gate evita mostrar contenido sin token. |
| Login 401                     | Mostrar el mensaje exacto en el formulario, sin redirigir.                                                 | El login usa una ruta interna que no dispara el manejador global de 401.                                                                       |
| 401 en ruta protegida         | Limpiar sesión y `router.replace("/login")`.                                                               | El token ya no sirve; se evita un bucle porque `/login` es pública y no hace peticiones protegidas.                                            |
| 403                           | `ApiError` normalizado, sin logout.                                                                        | Un 403 es falta de permiso, no sesión inválida. Las acciones del manager se ocultan en planes 10/11.                                           |
| Errores de red                | `ApiError` con `kind: "network"`; no se limpia la sesión.                                                  | API caída ≠ token inválido.                                                                                                                    |
| Claims del JWT                | Decoder defensivo: `username`/`email`/`sub` y `role`; si falta `role`, no hay sesión. Sin verificar firma. | El contrato 07 no define los claims; el decoder tolera las variantes razonables.                                                               |
| Token en peticiones           | `auto`: GET → `Authorization: Bearer`; POST/PUT → `body.token`.                                            | Cumple el contrato; el borrado es GET y usa header.                                                                                            |
| Caché                         | `cache: "no-store"` en todas las peticiones.                                                               | El login y los datos no deben cachearse; la API ya envía `Cache-Control: no-store` en login.                                                   |
| Query del login               | `encodeURIComponent` en usuario y contraseña.                                                              | `@`, `!`, `&`, `+`, `#`, espacios y `=` romperían la query sin codificar.                                                                      |
| UI                            | Tailwind 4 + componentes propios pequeños; sin librerías de UI, sin fuentes externas, sin modo oscuro.     | Tiempo, control y accesibilidad; los límites del cliente mandan sobre la skill.                                                                |

### 2.1 Brechas del contrato 07 y cómo se resuelven

- **Claims del JWT:** no están definidos; solo se dice que el rol viaja dentro del token. Se usa el decoder defensivo de arriba. No se verifica la firma.
- **Campo `field` en errores:** el contrato no lo trae. `ApiError.field` queda opcional y no se inventa; la UI muestra `message` exacto. En planes 10/11 se puede mapear por nombres de campo conocidos.
- **`GET /auth/me`:** existe, pero no se usa al arrancar. Se usa solo en el botón temporal “Verificar sesión” de la página de prueba.
- **`POST /load` y `PATCH`:** no existen; no los usa este plan.
- **No hay `DELETE /products/:id`:** el borrado es `GET /products/:id/delete`; se manejará en planes 10/11 con `fetch`, nunca con `<Link>`.

---

## 3. Plan de diseño (dirección fija para planes 10 y 11)

### 3.1 Dirección

**“Catálogo de archivo”**: una mesa administrativa sobria, con superficies blancas, texto tinta, acento acero y códigos en monoespaciada. La firma visual es la **línea de catálogo**: una regla fina de acero, un eyebrow monoespaciado `CATÁLOGO UPC` y chips de rol; la futura tabla se leerá como un libro de registro, no como un dashboard genérico. Sin animaciones decorativas.

### 3.2 Paleta

| Token     | Hex       | Uso                                   |
| --------- | --------- | ------------------------------------- |
| `paper`   | `#F7F8FA` | Fondo general                         |
| `surface` | `#FFFFFF` | Tarjetas, barra, formularios          |
| `ink`     | `#1B2430` | Texto principal                       |
| `steel`   | `#3E5C76` | Acento, botón primario, foco, enlaces |
| `mist`    | `#E3E8EF` | Bordes, separadores, fondos suaves    |
| `slate`   | `#667085` | Texto secundario, metadatos           |
| `danger`  | `#B42318` | Error                                 |
| `success` | `#067647` | Éxito                                 |

Son 6 colores base + rojo de error + verde de éxito.

### 3.3 Tipografía y roles

| Rol               | Stack                                                                              | Uso                                               |
| ----------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------- |
| Display / títulos | `system-ui, -apple-system, "Segoe UI", sans-serif`, 600, tracking `-0.02em`        | Título de pantalla, “Iniciar sesión”, “Productos” |
| Cuerpo            | mismo stack, 400/500                                                               | Labels, párrafos, botones                         |
| Utilidad / datos  | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, 500, tracking `0.08em` | Eyebrow, UPC, rol, fechas, usuario                |

Escala: `12 / 14 / 16 / 20 / 28 px`. Interlineado `1.2` en títulos y `1.5` en cuerpo. Sin fuentes externas.

### 3.4 Tokens de layout

| Token              | Valor                                           |
| ------------------ | ----------------------------------------------- |
| Ancho de contenido | `max-w-[1180px]`                                |
| Ancho de login     | `max-w-[420px]`                                 |
| Padding horizontal | `16px` móvil, `24px` escritorio                 |
| Espaciado          | `4 / 8 / 12 / 16 / 24 / 32 px`                  |
| Radio              | `6px` controles, `8px` tarjetas                 |
| Borde              | `1px solid mist`                                |
| Foco               | `outline: 2px solid steel; outline-offset: 2px` |
| Sombra             | Ninguna o `shadow-sm` muy sutil; preferir borde |

### 3.5 Wireframes

**Login**

```text
┌──────────────────────────────────────────────┐
│ fondo paper                                  │
│                                              │
│        ┌──────────────────────────┐          │
│        │ CATÁLOGO UPC             │          │
│        │ Iniciar sesión           │          │
│        │ Accede con tu cuenta...  │          │
│        │                          │          │
│        │ Usuario                  │          │
│        │ [ admin@prueba.local   ] │          │
│        │ Contraseña               │          │
│        │ [ ••••••••••••••••••   ] │          │
│        │                          │          │
│        │ [ Iniciar sesión       ] │          │
│        │                          │          │
│        │ ⚠ El usuario no existe   │          │
│        └──────────────────────────┘          │
│                                              │
└──────────────────────────────────────────────┘
```

**Zona privada / products temporal (escritorio)**

```text
┌──────────────────────────────────────────────────────────────┐
│ Catálogo UPC          admin@prueba.local  [ADMIN]  [Salir]  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Productos                                                   │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ Sesión activa                                          │  │
│  │ Usuario: admin@prueba.local                            │  │
│  │ Rol: [ADMIN]                                           │  │
│  │ [Verificar sesión]  [Cerrar sesión]                    │  │
│  │                                                        │  │
│  │ El listado de productos se implementará en el plan 10. │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

**Móvil 360 px**

```text
┌──────────────────────────────┐
│ Catálogo UPC                 │
│ admin@prueba.local [ADMIN]   │
│ [Cerrar sesión]              │
├──────────────────────────────┤
│ Productos                    │
│ ┌──────────────────────────┐ │
│ │ Sesión activa            │ │
│ │ ...                      │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```

### 3.6 Estados y principios

- **Cargando:** texto “Cargando…” con `aria-live="polite"`; nunca redirigir mientras `loading`.
- **Vacío:** tarjeta con explicación y siguiente acción; en products temporal, “El listado llega en el plan 10”.
- **Error:** `Alert` con el mensaje exacto de la API o el mensaje claro de red/configuración.
- **Éxito:** `Alert` verde solo cuando aporta confirmación (ej. “Sesión válida”).
- Una acción primaria por pantalla; labels visibles; foco visible; teclado completo; 360 px primero; sin modo oscuro; sin animaciones decorativas; la futura tabla tendrá `overflow-x-auto` propio y no desbordará la página.

### 3.7 Componentes base

`Button`, `TextField`, `Alert`, `RoleBadge`, `Container`, `AppHeader`, `ProtectedGate`, `SessionProvider`, `LoginForm`. La tabla y el modal de confirmación se difieren a planes 10/11.

---

## 4. Estructura de carpetas

```text
web/src/
├── app/
│   ├── layout.tsx                     # root layout + SessionProvider
│   ├── globals.css                    # tokens @theme, sin dark mode
│   ├── (public)/
│   │   ├── page.tsx                   # "/" redirige según sesión
│   │   └── login/page.tsx             # página de login (server + metadata)
│   └── (protected)/
│       ├── layout.tsx                 # renderiza ProtectedGate
│       └── products/page.tsx          # página temporal de verificación
├── components/
│   ├── auth/
│   │   └── login-form.tsx             # cliente: formulario y submit
│   ├── layout/
│   │   ├── app-header.tsx             # cliente: usuario, rol, logout
│   │   └── container.tsx              # contenedor centrado
│   ├── session/
│   │   ├── protected-gate.tsx         # cliente: loading/redirect/shell
│   │   └── session-provider.tsx       # cliente: contexto y API client
│   └── ui/
│       ├── alert.tsx
│       ├── button.tsx
│       ├── role-badge.tsx
│       └── text-field.tsx
└── lib/
    ├── api/
    │   ├── client.ts                  # createApiClient + ApiError
    │   └── types.ts                   # contrato compartido
    └── auth/
        ├── jwt.ts                     # base64url + UTF-8 + decoder defensivo
        └── storage.ts                 # upc.accessToken con try/catch
```

**Cliente vs servidor:**

- `SessionProvider`, `ProtectedGate`, `AppHeader`, `LoginForm`, `(public)/page.tsx`, `(protected)/products/page.tsx`: cliente, porque usan `localStorage`, `useEffect`, estado, eventos o `next/navigation`.
- `(public)/login/page.tsx`, `(protected)/layout.tsx`, `Container`, `RoleBadge`, `Button`, `Alert`: servidor o compartidos; no acceden a `localStorage`.
- `TextField` usa `useId`, así que es cliente.
- La zona privada **no hace fetch de datos en el servidor**; los datos se pedirán desde el cliente con el token (planes 10/11). Así el servidor no necesita el token ni envía datos privados en el payload RSC.

**Por qué `middleware` no protege este esquema:** el middleware corre antes del render, en el servidor/edge, y no puede leer `localStorage`. Además, la autorización real la aplica la API con el token y el `X-Jwt-Secret`. El gate cliente es solo UX y evita mostrar contenido sin sesión.

---

## 5. Interfaz pública del cliente de API — contrato compartido con planes 10 y 11

> **No cambiar estas firmas sin actualizar los planes 10 y 11.**

```ts
// web/src/lib/api/types.ts
export type Role = "admin" | "manager";

export interface AuthUser {
  username: string;
  role: Role;
}

export interface LoginParams {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH";
export type TokenPlacement = "auto" | "header" | "body";

export interface ApiRequestOptions {
  method?: HttpMethod; // default: "GET"
  body?: unknown; // se serializa a JSON si existe
  token?: string | null; // override; default: getToken() del cliente
  tokenPlacement?: TokenPlacement; // default: "auto"
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export type ApiErrorKind = "http" | "network" | "config" | "storage";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null; // null en network/config/storage
  readonly code: string; // error de la API o código interno
  readonly details?: unknown; // details del contrato, si existe
  readonly body?: unknown; // cuerpo completo del error
  readonly field?: string; // opcional; no inventado
}

export interface ApiClientOptions {
  baseUrl?: string;
  getToken?: () => string | null;
  onUnauthorized?: () => void;
}

export interface ApiClient {
  login(params: LoginParams): Promise<LoginResponse>;
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export function createApiClient(options?: ApiClientOptions): ApiClient;
export function isApiError(error: unknown): error is ApiError;
```

### 5.1 Comportamiento exacto

- `login` llama a `GET /auth/login?username=<encodeURIComponent>&password=<encodeURIComponent>`, envía `X-Jwt-Secret`, `cache: "no-store"` y **no** dispara `onUnauthorized` en 401.
- `request` envía siempre `X-Jwt-Secret` y `cache: "no-store"`.
- `tokenPlacement: "auto"`: `GET` → `Authorization: Bearer <token>`; `POST`/`PUT`/`PATCH` → `body.token` (merge en el objeto JSON).
- 401 en `request` → ejecuta `onUnauthorized` (limpiar sesión + redirigir) y lanza `ApiError`.
- 403 → lanza `ApiError`, **no** limpia sesión.
- Error HTTP → `ApiError.kind = "http"`, `status = statusCode`, `code = body.error`, `message = body.message` exacto, `details = body.details`, `body = body`.
- Red caída → `ApiError.kind = "network"`, `status = null`, mensaje “No se pudo conectar con la API. Verifica que esté en marcha.”
- Falta `NEXT_PUBLIC_API_URL` o `NEXT_PUBLIC_JWT_SECRET` → `ApiError.kind = "config"` antes de hacer `fetch`.
- `localStorage` no disponible/lleno → `ApiError.kind = "storage"` al intentar guardar; la UI lo muestra.
- `body` con `tokenPlacement: "body"` debe ser un objeto plano; si no, `ApiError.kind = "config"`.

### 5.2 Mapeo de errores del contrato

| Situación                | `status` | `code`                  | `message` exacto                                                 |
| ------------------------ | -------: | ----------------------- | ---------------------------------------------------------------- |
| Usuario inexistente      |      401 | `Unauthorized`          | `El usuario no existe`                                           |
| Contraseña incorrecta    |      401 | `Unauthorized`          | `La contraseña es incorrecta`                                    |
| Falta `X-Jwt-Secret`     |      401 | `Unauthorized`          | `Falta el header X-Jwt-Secret`                                   |
| Ruta protegida sin token |      401 | `Unauthorized`          | `Token no proporcionado`                                         |
| Token mal formado        |      401 | `Unauthorized`          | `Token mal formado`                                              |
| Token inválido           |      401 | `Unauthorized`          | `Token inválido`                                                 |
| Manager escribe          |      403 | `Forbidden`             | `No tienes permiso para realizar esta acción`                    |
| Validación               |      400 | `Bad Request`           | `message` compuesto por la API                                   |
| No encontrado            |      404 | `Not Found`             | `Producto <id> no encontrado` / `Categoría <code> no encontrada` |
| Duplicado                |      409 | `Conflict`              | `El upcCode <code> ya existe`                                    |
| Inesperado               |      500 | `Internal Server Error` | Mensaje técnico de la API                                        |

---

## 6. Flujos en texto

### 6.1 Login

```text
/login
  → si loading: mostrar “Cargando…”
  → si ya hay token+user: router.replace("/products")
  → submit
      → validación mínima: usuario y contraseña no vacíos
      → login({ username, password })
          → GET /auth/login?username=...&password=... + X-Jwt-Secret + no-store
          → 200 { accessToken }
              → writeToken(accessToken)
              → decodificar payload → user { username, role }
              → guardar en contexto
              → router.replace("/products")
          → 401 usuario inexistente / contraseña incorrecta
              → Alert con el mensaje exacto; sin redirección
          → red / config / storage
              → Alert con mensaje claro; sin redirección
```

### 6.2 Carga con sesión guardada

```text
render inicial (servidor y primer render cliente)
  → SessionProvider: loading=true, token=null, user=null
  → useEffect
      → readToken() en try/catch
      → si hay token: decodeJwtPayload()
          → válido (role admin|manager y username): set token+user
          → inválido: clearToken(); sesión nula
      → loading=false
  → "/" → token+user ? router.replace("/products") : router.replace("/login")
  → (protected) → loading ? “Cargando…” : token+user ? shell+children : router.replace("/login")
```

### 6.3 Petición con 401

```text
request("/products", { method: "GET" })
  → X-Jwt-Secret + Authorization: Bearer <token> + no-store
  → 401
      → parsear ApiError
      → onUnauthorized()  // logout()
          → clearToken()
          → token=null, user=null
          → router.replace("/login")
      → throw ApiError
  → la UI de la ruta protegida ya no se muestra; el gate redirige
  → sin bucle: /login es pública y no hace peticiones protegidas
```

### 6.4 Logout

```text
click “Cerrar sesión”
  → clearToken() (try/catch)
  → token=null, user=null
  → router.replace("/login")
  → el botón “atrás” vuelve a una entrada anterior; si intenta /products,
    ProtectedGate ve token=null y redirige a /login sin mostrar contenido
```

---

## 7. Tabla de errores del Front

| Situación                                  | Qué se muestra                                                    | Qué pasa con la sesión     |
| ------------------------------------------ | ----------------------------------------------------------------- | -------------------------- |
| Login 401: usuario inexistente             | Alert “No se pudo iniciar sesión” + `El usuario no existe` exacto | No hay sesión; no redirige |
| Login 401: contraseña incorrecta           | Alert + `La contraseña es incorrecta` exacto                      | No hay sesión; no redirige |
| Login 400: faltan campos                   | Alert con el `message` exacto de la API o validación local        | Sin cambios                |
| Login 401: falta `X-Jwt-Secret`            | Alert + `Falta el header X-Jwt-Secret`                            | Sin cambios                |
| Login: API caída                           | Alert “No se pudo conectar” + mensaje claro                       | Sin cambios                |
| Login: falta configuración `NEXT_PUBLIC_*` | Alert “Configuración incompleta”                                  | Sin cambios                |
| Login: no se puede escribir `localStorage` | Alert “No se pudo guardar la sesión en este navegador”            | Sin sesión persistida      |
| Ruta privada sin token                     | Redirección a `/login`; no se muestra contenido                   | Sin sesión                 |
| Ruta privada con token inválido/editado    | Redirección a `/login`; no se muestra contenido                   | Token borrado              |
| Petición protegida 401                     | Redirección a `/login`; sin contenido privado                     | Token borrado              |
| Petición protegida 403                     | Alert con `No tienes permiso para realizar esta acción`           | Se mantiene                |
| Petición protegida: API caída              | Alert “No se pudo conectar con la API…”                           | Se mantiene                |
| Petición protegida 400/404/409/500         | Alert con el `message` exacto de la API                           | Se mantiene                |
| `/login` con sesión activa                 | Redirección a `/products`                                         | Se mantiene                |
| `/` con sesión                             | Redirección a `/products`                                         | Se mantiene                |
| `/` sin sesión                             | Redirección a `/login`                                            | Sin sesión                 |

**Mensajes internos propuestos:**

- Red: `No se pudo conectar con la API. Verifica que esté en marcha.`
- Config: `Falta configuración del Front: NEXT_PUBLIC_API_URL.` / `... NEXT_PUBLIC_JWT_SECRET.`
- Storage: `No se pudo guardar la sesión en este navegador.`
- Token mal formado: se trata como “sin sesión”; no se muestra un error técnico.

---

## 8. Pasos numerados (cada uno commiteable por separado)

### Paso 0 — Registrar el plan

- **Qué:** guardar este documento en `ia/planes/09-plan-auth-web.md`.
- **Archivos:** `ia/planes/09-plan-auth-web.md`.
- **Verificación:** el archivo existe, incluye el plan de diseño y el contrato del cliente; `git diff --check`.
- **Commit:** `docs(ia): agregar plan de autenticación del front web`

### Paso 1 — Utilidades JWT y almacenamiento

- **Qué:** `decodeJwtPayload`, `userFromToken`, `readToken`, `writeToken`, `clearToken`, clave `upc.accessToken`; `try/catch` y guardia SSR.
- **Archivos:** `web/src/lib/auth/jwt.ts`, `web/src/lib/auth/storage.ts`.
- **Detalles:**
  - Base64url: `-` → `+`, `_` → `/`, padding `=`.
  - `atob` + `TextDecoder` para UTF-8.
  - Payload debe ser objeto; `role` solo `admin|manager`; username desde `username|email|sub`.
  - Token mal formado → `null`; no lanzar.
  - `writeToken` devuelve `boolean`; `readToken` devuelve `string | null`; `clearToken` no lanza.
- **Verificación:** `pnpm lint`, `pnpm build`; prueba manual en consola del navegador con un token real y uno corrupto.
- **Commit:** `feat(web): agregar utilidades de JWT y almacenamiento de sesión`

### Paso 2 — Cliente de API

- **Qué:** `createApiClient`, `ApiError`, `isApiError`, `login` y `request` con headers, token por método, `no-store`, normalización de errores y `onUnauthorized`.
- **Archivos:** `web/src/lib/api/types.ts`, `web/src/lib/api/client.ts`.
- **Detalles:**
  - `login` usa una ruta interna sin `onUnauthorized`.
  - `request` maneja 401, 403, HTTP, red, config y storage.
  - `encodeURIComponent` en `login`.
  - `X-Jwt-Secret` en toda petición.
- **Verificación:** `pnpm lint`, `pnpm build`; prueba manual con `curl`/consola para login correcto, 401 y red caída.
- **Commit:** `feat(web): agregar cliente de API con errores normalizados`

### Paso 3 — Contexto de sesión

- **Qué:** `SessionProvider` con `token`, `user`, `loading`, `login()`, `logout()`, `api`; `useSession()`; montaje en `app/layout.tsx`.
- **Archivos:** `web/src/components/session/session-provider.tsx`, `web/src/app/layout.tsx`.
- **Detalles:**
  - Estado inicial `loading=true`; lectura en `useEffect`.
  - `tokenRef` para que el cliente siempre lea el token actual.
  - `onUnauthorized={() => logout()}`.
  - `logout` con `router.replace("/login")`.
  - `login` devuelve `AuthUser`; no redirige (lo hace el formulario).
- **Verificación:** `pnpm lint`, `pnpm build`; la app sigue renderizando; recarga sin errores de hidratación.
- **Commit:** `feat(web): agregar contexto de sesión con token en localStorage`

### Paso 4 — Tokens de diseño y componentes base

- **Qué:** reemplazar `globals.css` por tokens `@theme`, eliminar modo oscuro y `dark:`; crear `Button`, `TextField`, `Alert`, `RoleBadge`, `Container`.
- **Archivos:** `web/src/app/globals.css`, `web/src/components/ui/*`, `web/src/components/layout/container.tsx`.
- **Detalles:**
  - `TextField` con label visible, `aria-invalid`, `aria-describedby`, `useId`.
  - `Alert` con `role="alert"`/`aria-live`.
  - `Button` con variantes y `isLoading`.
  - `RoleBadge` admin acero / manager mist.
- **Verificación:** `pnpm lint`, `pnpm build`; revisión visual temporal de los componentes.
- **Commit:** `feat(web): agregar tokens de diseño y componentes base`

### Paso 5 — Login y redirección de `/`

- **Qué:** `(public)/login/page.tsx` con metadata; `LoginForm` con validación mínima, `type="password"`, estado de carga, `aria-live`, `encodeURIComponent`, mensajes exactos; `(public)/page.tsx` para `/` según sesión.
- **Archivos:** `web/src/app/(public)/login/page.tsx`, `web/src/components/auth/login-form.tsx`, `web/src/app/(public)/page.tsx`.
- **Detalles:**
  - No guardar ni registrar usuario/contraseña.
  - `autoComplete="username"` y `autoComplete="current-password"`.
  - Si ya hay sesión, redirigir a `/products`.
- **Verificación:** login admin y manager → `/products`; usuario inexistente y contraseña incorrecta → mensajes distintos sin redirigir; recarga de `/` con sesión → `/products`; sin sesión → `/login`; `pnpm lint`, `pnpm build`.
- **Commit:** `feat(web): implementar login y redirección inicial`

### Paso 6 — Protección de la zona privada

- **Qué:** `(protected)/layout.tsx` + `ProtectedGate`; `(protected)/products/page.tsx` mínima con título; sin contenido ni peticiones sin token; `loading` evita el parpadeo.
- **Archivos:** `web/src/app/(protected)/layout.tsx`, `web/src/components/session/protected-gate.tsx`, `web/src/app/(protected)/products/page.tsx`.
- **Detalles:**
  - Si `loading`: “Cargando…”; no redirigir.
  - Si no hay token/user: `router.replace("/login")` y render de “Redirigiendo…” sin children.
  - Si hay sesión: `AppHeader` + `main` + `Container` + children.
- **Verificación:** sin token, `/products` → `/login` sin contenido; con token, recarga → mantiene sesión sin flash de login; token de rol inválido → sesión nula; `pnpm lint`, `pnpm build`.
- **Commit:** `feat(web): proteger la zona privada con layout de cliente`

### Paso 7 — Barra de sesión y logout

- **Qué:** `AppHeader` con título, usuario, `RoleBadge` y botón “Cerrar sesión”; lo renderiza `ProtectedGate` solo autenticado.
- **Archivos:** `web/src/components/layout/app-header.tsx`, `web/src/components/session/protected-gate.tsx`.
- **Detalles:**
  - Usuario en monoespaciada, truncado en móvil.
  - Admin: fondo `steel`/texto blanco; manager: fondo `mist`/texto `ink` con borde.
  - Logout con `logout()`.
- **Verificación:** login admin/manager → rol visible con color distinto; logout → `/login`; botón “atrás” no muestra contenido privado; `pnpm lint`, `pnpm build`.
- **Commit:** `feat(web): agregar barra de sesión y logout`

### Paso 8 — Página temporal de products

- **Qué:** página de verificación con título, usuario, rol, logout y botón “Verificar sesión” que llama `GET /auth/me`; estados loading/éxito/error; nota de que el listado llega en el plan 10.
- **Archivos:** `web/src/app/(protected)/products/page.tsx`.
- **Detalles:**
  - El botón solo se muestra con sesión.
  - `GET /auth/me` es solo verificación; no se usa al arrancar.
  - Mostrar `Alert` de éxito con `username`/`role` o el error exacto.
- **Verificación:** token editado a mano → 401 → sesión limpia y `/login` sin bucle; API caída → mensaje claro; network tab: `X-Jwt-Secret`, `Authorization`, credenciales codificadas, sin caché; `pnpm lint`, `pnpm build`.
- **Commit:** `feat(web): agregar página temporal de productos`

### Paso 9 — Limpieza, README y verificación final

- **Qué:** confirmar que no queda `health-check` del plan 08 (hoy no existe; si apareciera, se borra aquí); retirar cualquier resto temporal; agregar sección **Supuestos** al README; verificación completa.
- **Archivos:** `README.md`, y limpieza de `web/src/app/health-check/` si existiera.
- **Verificación final:**

  ```bash
  docker compose up -d --build db api web
  docker compose ps
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```

  - Login admin y manager, redirección, token guardado, rol visible.
  - Usuario inexistente vs contraseña incorrecta.
  - Recarga con sesión sin parpadeo.
  - `/products` sin token.
  - Token editado a mano → 401 y sesión limpia.
  - Logout y botón “atrás”.
  - Network tab: `X-Jwt-Secret`, credenciales codificadas, `no-store`.
  - API caída → mensaje claro.
  - Revisión visual a 360 px y escritorio.

- **Commit:** `docs: documentar los supuestos de autenticación del front`

---

## 9. Fuera de alcance

- Listado, detalle, formulario, tabla, modal de confirmación, categorías/subcategorías y CRUD de productos (planes 10 y 11).
- Ocultar acciones del manager (planes 10/11); aquí solo se define el tratamiento del 403.
- Cambios en `api/`, `docker-compose.yml`, `web/Dockerfile`, `next.config.ts` o las decisiones del plan 08.
- Renovación/expiración de token, cookies, refresh tokens, OAuth, multi-tab sync y tests automatizados.

---

## 10. Referencias

- `ia/planes/enunciado.md`
- `AGENTS.md`
- `ia/planes/07-contrato-api.md`
- `ia/planes/07-anexo-diferencias.md`
- `ia/planes/08-plan-bootstrap-web.md`
- `docker-compose.yml`, `.env.example`, estructura actual de `web/`
- Documentación de opencode para skills: `~/.agents/skills` es una ruta de compatibilidad global; `frontend-design` está disponible en `/home/deiby/.agents/skills/frontend-design/SKILL.md` y no se versiona en este repo.
- Documentación vigente de Next.js: `useRouter` se importa de `next/navigation` y se usa en Client Components; `redirect()` se usa en Server Components/acciones y en el render de Client Components, no en manejadores de eventos. Por eso este plan usa `router.replace` en `useEffect` y eventos.
