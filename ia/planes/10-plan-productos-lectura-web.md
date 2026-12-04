# Plan de lectura de productos en el front — Next.js 16

> **Alcance:** listado y detalle de productos en el Front, ocultar acciones de escritura al rol manager. **No** incluye crear, editar ni eliminar.
> **Fecha:** 2026-12-03
> **Spec:** `ia/prompts/10-planificacion-productos-lectura-web.md`
> **Fuentes:** `ia/planes/09-plan-auth-web.md`, `ia/prompts/09b-planificacion-ui-forms-web.md`, `ia/planes/07-contrato-api.md`, `ia/planes/07-anexo-diferencias.md`, código actual de `web/`.
> **Prerrequisito verificado:** el plan 09b está ejecutado (shadcn/ui, Sonner, mapeo de tokens, `Toaster` en el layout raíz).
> **Contrato compartido con el plan 11:** el cliente de productos (`@/lib/api/products.ts`), el `ProductsProvider` (caché del listado + `refresh`), `<CanWrite>` / `useCanWrite` y el componente `ProductActions` (vacío en este plan).
> **No** se lee `api/`.

**Goal:** tabla con los 112 productos mostrados en columnas (UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación) y página de detalle con todos los campos. El manager ve ambos pero ninguna acción de escritura. La API sigue siendo la fuente de seguridad (403); ocultar es solo UX.

**Architecture:** todas las páginas protegidas son Client Components (el token vive en `localStorage`). Un `ProductsProvider` montado en `(protected)/layout.tsx` carga el listado una sola vez por montaje de la zona privada y expone `list`, `loading`, `error`, `refresh` y `getCachedList` para que el plan 11 reutilice la caché. El detalle es ruta propia (`/products/[id]`) con `useParams` y validación de id numérico en cliente antes de llamar a la API.

**Tech Stack:** Next.js 16.5.0 (App Router, `params: Promise` en server components, `useParams` en client), React 19, shadcn/ui (Tabla, Card, Button, Alert), Sonner, Tailwind 4 con tokens del plan 09, pnpm 12.26.0.

---

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. Verificar antes de continuar (`pnpm lint`, `pnpm build`, y verificación manual cuando aplique).
3. Mostrar archivos tocados y evidencia.
4. Preparar `git add` solo de los archivos del paso.
5. **No ejecutar `git commit`** hasta que el usuario lo pida; solo sugerir el mensaje en Conventional Commits.
6. Cada paso debe dejar el proyecto arrancando.

Verificación base de cada paso:

```bash
docker compose up -d --build web
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

---

## 1. Contexto verificado

- `web/` es Next.js **16.5.0**, React **19.3.1**, App Router, `src/`, Tailwind **4.3.3**, ESLint 10 y pnpm 12.26.0.
- `SessionProvider` (`web/src/components/session/session-provider.tsx`) expone `api`, `user` (`{ username, role: "admin" | "manager" }`), `token`, `loading`, `login`, `logout`. El cliente API (`web/src/lib/api/client.ts`) ya gestiona 401 global, errores de red, configuración y storage.
- `ProtectedGate` redirige a `/login` si no hay sesión; mientras tanto muestra `LoadingScreen`. La zona privada se renderiza con `AppHeader` (título, usuario, `RoleBadge`, logout) y `Container` (`max-w-[1180px]`).
- El plan 09b está ejecutado: existen los componentes `web/src/components/ui/table.tsx` (`Table`, `TableHeader`, `TableBody`, `TableHeader`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`), `card.tsx`, `alert.tsx`, `button.tsx`, y `Toaster` montado en `web/src/app/layout.tsx`. Tailwind tiene los tokens `--color-paper`, `--color-surface`, `--color-ink`, `--color-steel`, `--color-mist`, `--color-slate`, `--color-danger`, `--color-success` y las familias `font-sans` y `font-mono` del plan 09.
- El contrato 07 cubre todo: `GET /products` devuelve 112 productos, `GET /products/:id` devuelve el detalle, 404 con mensajes exactos, 400 sólo para `:id` no numérico, fechas `YYYY-MM-DDTHH:mm:ssZ`, `upcCode` como string de 12 dígitos (puede empezar por cero), `categoryCode` derivado de la subcategoría, nulos explícitos.
- No existe `web/src/app/(protected)/products/[id]/`. La página actual `(protected)/products/page.tsx` es la temporal del plan 09; se reemplaza.
- No hay tests automatizados en `web/`; la verificación es lint + build + pruebas manuales en el navegador con DevTools abierto.
- `.env` no define `JWT_SECRET` (anexo 07). En Docker Compose se inyecta por defecto; en local sin esa variable, `pnpm dev` deja `NEXT_PUBLIC_JWT_SECRET` sin valor y el cliente responde `ApiError kind: "config"`.

---

## 2. Decisiones tomadas

| Tema | Decisión | Justificación |
|---|---|---|
| Tabla | shadcn `Table` envuelto en `table-container` (ya trae scroll horizontal) | Cero CSS propio; el requisito "scroll horizontal sin desbordar la página en 360 px" se cumple con el wrapper. |
| Tipografía en UPC, fechas y rol | `font-mono` con `tracking-[0.08em]` | Coherente con la "línea de catálogo" del plan 09. |
| Detalle | Página `/products/[id]` | URL compartible, back/forward natural, más fácil probar 404 y medir el comportamiento del guard. |
| `:id` no numérico | Cliente: si `!/^\d+$/.test(id)` → render directo de `NotFoundProduct` sin llamar a la API | Cumple requisito; ahorra una 400 y deja un mensaje consistente con el 404 real. |
| Datos compartidos con plan 11 | `ProductsProvider` montado en `(protected)/layout.tsx` con `list`, `loading`, `error`, `refresh`, `getCachedList` | Reutiliza la caché para validar UPC duplicado en el plan 11 con coste O(1) tras la primera carga; `refresh()` invalida. |
| Caché | Solo en memoria, mientras la zona privada esté montada | El plan 11 la refresca al escribir; recarga de página = primer fetch. |
| Roles | Módulo `@/lib/auth/can-write.ts` + `useCanWrite()` + `<CanWrite>` | Una sola función sin trucos: `user?.role === "admin"`. El componente acepta `fallback` para mostrar `null` (no dejar hueco al manager). |
| Formato de fechas | `formatUpcAndDate` y `formatUpc`: funciones puras que devuelven `null` si el input no cumple `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$` o no es `string` de 12 dígitos | El mismo string que devuelve la API se muestra idéntico, sin conversión ni desfase. |
| UPC | Render literal de `product.upcCode` en `font-mono`; nunca `Number()` | Evita perder el cero inicial. |
| Nulos | `—` en tabla, "Sin valor" con tip discreto en detalle | Diferencia visual entre "ausente" y "existe pero vacío"; no se imprime `null`. |
| Filtro de texto | **No se incluye** | El enunciado no lo pide; 112 filas no lo requieren; el plan 11 valida duplicado al teclear UPC sobre el listado completo. |
| Orden | Por `id` ascendente | Determinista; coincide con el `orderBy: { id: "asc" }` del plan 05. |
| Reintento | Botón "Reintentar" en estado de error (red o 5xx) | `401` ya lo cubre el cliente; bastan errores recuperables (red, 5xx). |
| Página temporal `/products` | Se reemplaza por completo | El plan 09 ya verificó el flujo de auth; el resto es residuo. |

---

## 3. Estructura de carpetas

```text
web/src/
  app/
    (protected)/
      layout.tsx                          # monta <ProductsProvider>
      products/
        page.tsx                          # listado (Client Component)
        [id]/
          page.tsx                        # detalle (Client Component)
    (public)/...                          # intacto
  components/
    products/
      products-provider.tsx               # contexto + list/get/refresh/getCachedList
      products-table.tsx                  # tabla con <Link> por fila
      products-table-skeleton.tsx
      products-empty.tsx
      products-error.tsx                  # con botón Reintentar
      products-detail.tsx                 # card con todos los campos
      products-detail-skeleton.tsx
      not-found-product.tsx               # 404 real + id no numérico
      product-actions.tsx                 # punto de extensión (devuelve null)
  lib/
    api/
      products.ts                         # getProducts, getProduct
      types.ts                            # Product (extiende lo del plan 09)
    auth/
      can-write.ts                        # useCanWrite, <CanWrite>
    format/
      date.ts                             # formatUtcIso, isUtcIsoDateString
      upc.ts                              # isUpcString, formatUpc
```

`ProductActions` queda como componente vacío que devuelve `null`. El plan 11 lo reemplaza por `<CanWrite><Button>Crear</Button>...</CanWrite>` sin mover la ubicación.

---

## 4. Contrato compartido con el plan 11

```ts
// web/src/lib/api/types.ts  (extiende)
export interface Product {
  id: number;
  upcCode: string;            // 12 dígitos, puede empezar por cero
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string | null;   // YYYY-MM-DDTHH:mm:ssZ
  updatedDate: string | null;
  addedBy: string | null;
  modifiedBy: string | null;
  sourceId: number | null;
}

// web/src/lib/api/products.ts
export function getProducts(api: ApiClient): Promise<Product[]>;
export function getProduct(api: ApiClient, id: number): Promise<Product>;

// web/src/components/products/products-provider.tsx
export interface ProductsContextValue {
  list: Product[] | null;
  loading: boolean;
  error: ApiError | null;
  isStale: boolean;            // true cuando list existe y la última petición falló
  refresh: () => Promise<void>;
  getCachedList: () => Product[];  // síncrono para validar UPC en el plan 11
}
export function useProducts(): ProductsContextValue;

// web/src/lib/auth/can-write.ts
export interface CanWriteProps {
  children: ReactNode;
  fallback?: ReactNode;
}
export function CanWrite(props: CanWriteProps): JSX.Element;
export function useCanWrite(): boolean;
```

Invariantes para el plan 11:

- `useProducts().refresh()` se llama tras crear/editar/borrar.
- `useProducts().getCachedList()` se usa para validar UPC duplicado antes de enviar el formulario.
- `useCanWrite()` y `<CanWrite>` solo ocultan UI; el 403 sigue siendo la verdad de la API.
- `ProductActions` es el único punto donde el plan 11 introduce botones Crear/Editar/Eliminar.

---

## 5. Wireframes

**Listado (escritorio)**

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Catálogo UPC          admin@prueba.local  [ADMIN]  [Salir]          │
├─────────────────────────────────────────────────────────────────────┤
│  Productos                                                           │
│  Tabla con 112 productos · primera carga                            │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │ UPC         Nombre        Cat  SubCat  Alta       Modif         ││
│  │ 778100434956 Leche Entera  LAC  LAC-LEC 2026-01-1… 2026-01-3…   ││
│  │ 010433218194 Agua Mineral  BEB  BEB-AGU 2026-03-1… 2026-04-0…   ││
│  │ ...                                                              ││
│  └─────────────────────────────────────────────────────────────────┘│
│  Tip: usa Cmd/Ctrl-F para buscar (la API devuelve 112; sin filtro) │
└─────────────────────────────────────────────────────────────────────┘
```

**Listado (móvil 360 px)** — scroll horizontal propio del contenedor `table-container` de shadcn; UPC y fechas en `whitespace-nowrap`; el `Container` del plan 09 no se desborda.

**Detalle**

```text
┌────────────────────────────────────────────────────────────────────┐
│  Productos › Detalle                                               │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Nombre         Leche Entera 1L                                 ││
│  │ UPC            778100434956                                    ││
│  │ Categoría      LAC › LAC-LEC                                   ││
│  │ Alta           2026-01-19T13:52:50Z                            ││
│  │ Modificación   2026-01-31T14:36:50Z                            ││
│  │ Alta por       mrivera                                         ││
│  │ Modificado por kmartinez                                       ││
│  │ Id origen      2                                               ││
│  └────────────────────────────────────────────────────────────────┘│
│              [Volver al listado]                                   │
│  (sin botones de acción — placeholder vacío del plan 11)           │
└────────────────────────────────────────────────────────────────────┘
```

**404 / id inválido**

```text
┌────────────────────────────────────────────────────────────────────┐
│  Productos › Detalle                                                │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ ⚠ Producto no encontrado                                       ││
│  │ Producto 999999 no encontrado.                                  ││
│  │ [Volver al listado]                                             ││
│  └────────────────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────┘
```

---

## 6. Pasos numerados (cada uno commiteable por separado)

> Cada paso deja `pnpm lint` y `pnpm build` en verde y la app arrancando.

### Paso 0 — Verificar artefactos de 09b y registrar el plan

- **Qué:** confirmar que existen los archivos del plan 09b (`web/src/components/ui/table.tsx`, `web/src/components/ui/card.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/ui/alert.tsx`, `components.json`, `Toaster` en `web/src/app/layout.tsx`). Guardar este plan en `ia/planes/10-plan-productos-lectura-web.md`.
- **Archivos:** `ia/planes/10-plan-productos-lectura-web.md`.
- **Verificación:**

```bash
test -f web/src/components/ui/table.tsx && \
test -f web/src/components/ui/card.tsx && \
test -f web/src/components/ui/alert.tsx && \
test -f components.json && \
grep -q "Toaster" web/src/app/layout.tsx
```

Si falta algo, anotarlo y detenerse; el plan 09b no terminó.

- **Mensaje de commit:** `docs(ia): registrar plan 10 de lectura de productos en el front`

### Paso 1 — Tipos de producto y cliente de API

- **Qué:** declarar `Product` en `@/lib/api/types.ts` (extiende, sin tocar lo existente) e implementar `getProducts` y `getProduct` en `web/src/lib/api/products.ts`. Errores se propagan como `ApiError` sin transformar.
- **Archivos:** `web/src/lib/api/products.ts`, `web/src/lib/api/types.ts` (solo añadir, no eliminar).
- **Detalles:**
  - `getProducts(api)` llama a `api.request<Product[]>(path = "/products", { method: "GET", tokenPlacement: "auto" })`.
  - `getProduct(api, id)` concatena `/products/<id>` como string; `tokenPlacement` queda `"auto"` (header en GET).
  - JSDoc: el `id` debe ser entero validado por el caller; el cliente no aplica lógica de validación porque el caller ya filtró el caso no numérico.
- **Verificación:**

```bash
docker compose up -d --build web
docker compose exec web pnpm typecheck 2>/dev/null || docker compose exec web pnpm build
docker compose exec web pnpm lint
```

Smoke test manual desde el navegador una vez montado el provider (paso 2):

```bash
TOKEN=$(curl -s -G http://localhost:3000/auth/login \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: cambia-este-secreto" | jq -r .accessToken)
curl -s -H "X-Jwt-Secret: cambia-este-secreto" \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/products | jq 'length'   # 112
```

- **Mensaje de commit:** `feat(web): agregar tipos y cliente de productos`

### Paso 2 — Provider de productos, formato y control por rol

- **Qué:** `ProductsProvider` montado en `(protected)/layout.tsx`; funciones puras `formatUtcIso`, `isUtcIsoDateString`, `formatUpc`, `isUpcString`; hook y componente de `CanWrite`.
- **Archivos:** `web/src/components/products/products-provider.tsx`, `web/src/lib/format/date.ts`, `web/src/lib/format/upc.ts`, `web/src/lib/auth/can-write.ts`, `web/src/app/(protected)/layout.tsx`.
- **Detalles del provider:**
  - Inicial: `list = null`, `loading = true`, `error = null`, `isStale = false`.
  - En `useEffect`: si `ref.current === false`, marcar `true` y disparar la primera carga.
  - `refresh()` siempre vuelve a pedir, incluso si no es la primera vez. Si la petición falla con `list !== null`, conserva `list` y marca `isStale: true` + `error`. Si la petición falla con `list === null`, limpia `error` y `loading`.
  - `getCachedList()` devuelve `list ?? []`.
  - Errores 401 ya los trata `ApiClient` (cierra sesión y redirige); el provider no hace nada extra.
- **Detalles de `formatUtcIso`:**
  ```ts
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
  export function isUtcIsoDateString(value: unknown): value is string { ... }
  export function formatUtcIso(value: string | null | undefined): string | null {
    if (value == null) return null;
    return ISO_DATE_RE.test(value) ? value : null;
  }
  ```
  Sin `new Date(...)`, sin `Intl`, sin milisegundos.
- **Detalles de `formatUpc`:**
  ```ts
  const UPC_RE = /^\d{12}$/;
  export function isUpcString(value: unknown): value is string { ... }
  export function formatUpc(value: string | null | undefined): string | null {
    if (value == null) return null;
    return UPC_RE.test(value) ? value : null;
  }
  ```
- **Detalles de `useCanWrite`:** lee `useSession().user?.role` y devuelve `role === "admin"`. `<CanWrite>` renderiza `children` si `useCanWrite()`, si no `fallback ?? null`. `ProductActions` (paso siguiente) lo usa.
- **Verificación:**

```bash
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

Manual: login admin; navegar a `/products` → la pestaña Network muestra una sola petición `GET /products` con `Authorization: Bearer …`. Doble render en dev no dispara doble fetch. Login manager; `<CanWrite>` no renderiza children en `ProductActions`.

- **Mensaje de commit:** `feat(web): agregar provider de productos, formato y control por rol`

### Paso 3 — Listado: reemplazar `(protected)/products/page.tsx`

- **Qué:** reemplazar la página temporal por el listado. Componentes: `ProductsTable`, `ProductsTableSkeleton`, `ProductsEmpty`, `ProductsError`, todos reutilizando los tokens de Tailwind y, donde aplique, `Table*` de shadcn.
- **Archivos:** `web/src/components/products/products-table.tsx`, `products-table-skeleton.tsx`, `products-empty.tsx`, `products-error.tsx`, `web/src/app/(protected)/products/page.tsx`.
- **Detalles de la tabla:**
  - Columnas: `UPC`, `Nombre`, `Categoría`, `SubCategoría`, `Alta`, `Modificación`.
  - UPC y fechas en `font-mono`.
  - UPC y Nombre como `<Link href={\`/products/${p.id}\`}>` (link nativo, el guard ya protege `ProtectedGate`).
  - `TableCaption`: `\`${list.length} productos\`` (leído de la caché, no del `length` de la API).
  - Sin columna "Acciones".
  - Cabecera de tabla con `text-left`; celdas largas con `whitespace-nowrap`.
  - Estado `loading && list === null` → `ProductsTableSkeleton` (5 filas, tipografía monoespaciada para simular UPCs).
  - Estado `error && list === null` → `ProductsError`: `Alert variant="error"` con el `message` de la API (o el de red) y un `Button variant="secondary" onClick={refresh}>Reintentar</Button>`.
  - Estado `list && list.length === 0` → `ProductsEmpty` con "No hay productos" (no debería pasar).
- **Verificación:**

```bash
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

Manual con admin:

- `/products` → 112 filas; UPC `778100434956` y `010433218194` con ceros y longitud correctos.
- Producto con `upcDescription: null` → `—`.
- Producto con `dateAdded: null` → `—`.
- Pestaña Network: una sola petición `GET /products` con `Authorization` y `X-Jwt-Secret`.
- 360 px: scroll horizontal del `table-container`, el resto de la página no se mueve.

- **Mensaje de commit:** `feat(web): agregar listado de productos en tabla shadcn`

### Paso 4 — Detalle: `(protected)/products/[id]/page.tsx` y componentes

- **Qué:** nueva ruta y componentes del detalle.
- **Archivos:** `web/src/components/products/products-detail.tsx`, `products-detail-skeleton.tsx`, `not-found-product.tsx`, `product-actions.tsx`, `web/src/app/(protected)/products/[id]/page.tsx`.
- **Detalles de la página:**
  - `"use client"`.
  - `const params = useParams<{ id: string }>(); const id = params?.id ?? ""; const numericId = /^\d+$/.test(id) ? Number.parseInt(id, 10) : null;`.
  - Si `numericId === null` o `!user` → render directo de `NotFoundProduct` con el título "Producto no encontrado" y el cuerpo "No hay un producto con ese identificador."; botón "Volver al listado".
  - `useEffect` dispara la carga solo si `numericId !== null && user`. En StrictMode, `ref` evita el doble fetch.
  - Estados:
    - `loading && product === null` → `ProductsDetailSkeleton` (líneas monoespaciadas).
    - `error && product === null`:
      - Si `isApiError(error) && error.status === 404` → `NotFoundProduct` con el `message` exacto (`Producto <id> no encontrado`).
      - Otro → `ProductsError` con botón Reintentar (que setea el número y vuelve a pedir).
    - Éxito → `ProductsDetail`.
- **Detalles de `ProductsDetail`:**
  - `Card` de shadcn envolviendo una lista `description list`-like (no requiere la API de Descriptions, basta con grid Tailwind).
  - Campos en este orden: Nombre, UPC, Categoría, SubCategoría, Alta, Modificación, Alta por, Modificado por, Id origen (con tooltip "Identificador del CSV de origen").
  - Categoría y SubCategoría van en una sola línea: `${category} › ${subCategory}`, ambas en `font-mono`.
  - `<ProductActions product={product} />` debajo — placeholder vacío por ahora.
  - Botón **Volver al listado** al pie (`<Link href="/products" variant="link">`).
- **Detalles de `ProductActions`:**
  ```tsx
  import type { Product } from "@/lib/api/types";
  import { CanWrite } from "@/lib/auth/can-write";

  export function ProductActions({ product }: { product: Product }) {
    return (
      <CanWrite>
        {/* El plan 11 añade aquí los botones Crear/Editar/Eliminar y su modal. */}
      </CanWrite>
    );
  }
  ```
  Devuelve `null` para el manager como exige el requisito ("no debe aparecer ni dejar un hueco vacío").
- **Verificación:**

```bash
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

Manual con admin:

- `/products/4` → card con los nueve campos; UPC y fechas en mono; volver al listado.
- `/products/999999` → `NotFoundProduct` con `Producto 999999 no encontrado`.
- `/products/abc` → `NotFoundProduct` sin fetch a la API.
- `ProductActions` no muestra nada (admin también, hasta que plan 11 los añada).

Manual con manager:

- Mismos casos que admin; `RoleBadge` muestra `MANAGER`; `ProductActions` devuelve `null` (la zona queda vacía bajo los campos).

360 px: la `Card` ocupa el ancho, UPC y fechas con `whitespace-nowrap`.

- **Mensaje de commit:** `feat(web): agregar detalle de producto`

### Paso 5 — Limpieza, README y verificación final

- **Qué:** confirmar que la página temporal del plan 09 (botón "Verificar sesión", sección "Listado pendiente") está eliminada; borrar si quedara algo residual. Añadir al `README.md` la sección **Supuestos** con los puntos del plan.
- **Archivos:** `README.md`, y limpieza de `web/src/app/(protected)/products/page.tsx` (ya reemplazado en el paso 3), `web/src/app/health-check/` (si reapareciera).
- **Verificación:**

```bash
docker compose up -d --build db api web
docker compose ps
docker compose exec web pnpm lint
docker compose exec web pnpm build

curl -s http://localhost:3000/ | jq -r .status
curl -s -G http://localhost:3000/auth/login \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: cambia-este-secreto" | jq -r .accessToken   # no se imprime
```

Manual con admin y manager: 112 filas; UPC correctos; nulos en `—`; detalle completo; 404 con mensaje; id no numérico sin fetch; manager sin acciones; `pnpm lint` y `pnpm build` en verde; 360 px y escritorio revisados.

- **Mensaje de commit:** `docs: documentar supuestos del listado y detalle`

---

## 7. Riesgos y trampas

1. **09b verificado en el paso 0, no asumido.** Si falta `web/src/components/ui/table.tsx` o `Toaster`, los pasos 3 y 4 no compilan. La regla del paso 0 es parar y anotar.
2. **Todas las páginas protegidas son Client Components.** El token vive en `localStorage`. Una Server Component recibiría `user = null` y el `ProtectedGate` redirigiría a `/login` en bucle.
3. **`useParams<{ id: string }>()` devuelve el parámetro como `string`.** Tratarlo como `number` sin validar rompe el `useEffect`.
4. **JSON `null` vs `undefined`.** El contrato garantiza `null` explícito para opcionales. Cualquier `if (!value)` que asuma `undefined` introduce bugs al comparar con `null`.
5. **`formatUtcIso` no usa `Intl`.** Mantiene el string original; cualquier intento de "humanizar" introduce desfases con la zona local y un error en el reenvío del plan 11.
6. **`upcCode` jamás como número.** `Number("010433218194")` devuelve `10433218194`. Validar siempre `string` de 12 dígitos.
7. **Doble fetch en StrictMode.** El provider usa `useRef` para que `useEffect` solo pida si `ref.current === false`.
8. **Caché del provider tras error parcial.** Si la primera carga falla, `list` queda `null` y `refresh()` es el único camino; si una recarga posterior falla pero `list` existe, el provider conserva los datos y marca `isStale` mientras expone el error.
9. **`RoleBadge` ya está en `AppHeader`.** No repetirlo en tabla o detalle.
10. **Scroll horizontal de la página.** Confiar en el `table-container` de shadcn; no añadir `overflow-x-auto` propio al `Container` del plan 09.
11. **`.env` sin `JWT_SECRET`.** En local sin esa variable, `next.config.ts` no puede derivar `NEXT_PUBLIC_JWT_SECRET` y el cliente responde `ApiError kind: "config"`. Documentado en README y en Supuestos.
12. **Next 16 `params: Promise`.** Si alguien migra accidentalmente la página a Server Component, debe `await params`. Este plan mantiene Client + `useParams` para evitarlo.
13. **`ProductActions` debe devolver `null`, no `<></>`.** Un fragmento vacío ocupa espacio; `null` evita el "hueco" del manager.
14. **Reactivación del `Editor` al cambiar de id.** El `useEffect` del detalle depende de `numericId`; al navegar entre productos, la pantalla debe recargar. Lo confirma la verificación.
15. **CSV rude rows no llegan al Front.** El Front muestra solo lo que la API devuelve. Si la API filtra 8 filas, no se ven en la tabla; el total esperado es 112.

---

## 8. Puntos para la defensa técnica

- ¿Por qué `ProductsProvider` en `(protected)/layout.tsx` y no en `app/layout.tsx`? Para que el login y la página de health-check no disparen `GET /products`, y para que `/products/[id]` comparta la caché con `/products` sin un fetch extra.
- ¿Por qué `formatUtcIso` no usa `Intl` ni `new Date(...).toLocaleString`? Locale-independence; mismo string que la API; cero desfase entre mostrar y enviar en el plan 11.
- ¿Cómo se comparte la caché con el plan 11? `useProducts().getCachedList()` hace la búsqueda O(n) de UPC duplicado al teclear; `useProducts().refresh()` invalida tras crear/editar/borrar.
- ¿Por qué el detalle es página y no panel/modal? URL compartible, back/forward natural, prueba de 404 estable. Los paneles obligan a fragmentar la tabla y dificultan el enlace directo.
- ¿Cómo se diferencia `:id` no numérico de id inexistente? Validación cliente con regex antes de llamar a la API; mismo UI (`NotFoundProduct`) sin fetch. La API daría 400 en cualquier caso; el Front lo evita y mantiene la experiencia consistente.
- ¿Por qué no hay columna "Acciones" con campos vacíos para el manager? El requisito dice "no debe aparecer ni dejar un hueco vacío". `ProductActions` devuelve `null` para el manager y se renderiza dentro del detalle, debajo de los campos.
- ¿Cómo se evita el doble fetch en StrictMode? `useRef` con bandera; el `useEffect` solo pide si `ref.current === false`; el segundo render no vuelve a llamar a la API.
- ¿Por qué el orden es por `id` asc? Determinista; coincide con `orderBy: { id: "asc" }` del plan 05.
- ¿Qué se difiere al plan 11? `ProductActions` con los botones reales, validación en cliente con Zod, formulario, llamada a `POST`/`PUT`/`GET /:id/delete`.
- ¿Por qué el filtro de texto no entra? El enunciado no lo pide; 112 filas no lo exigen; el plan 11 valida duplicados al teclear UPC; mejor no inflar el alcance.

---

## 9. Fuera de alcance

- Crear, editar y eliminar productos (plan 11).
- Filtros, búsqueda, orden por columna, paginación.
- Cambios al cliente de API, `SessionProvider` o al plan 09.
- Instalación de shadcn/ui, Sonner, React Hook Form, Zod (plan 09b, ya ejecutado).
- Servidor de la API, Dockerfile, docker-compose.
- Pruebas automatizadas del Front.
- Mostrar `CsvImportRow` o duplicados internos.
- `web/src/app/health-check/` (no existe; si reapareciera, se elimina en el paso 5).
- Internacionalización; el idioma es español.

---

## 10. Supuestos para el README

- El plan 09b está ejecutado: `web/src/components/ui/table.tsx`, `card.tsx`, `alert.tsx`, `button.tsx`, `Toaster` en el layout raíz, `components.json`. Si falta alguno, pararse y completar 09b antes.
- `useProducts()` cachea el listado **en memoria** mientras la zona privada esté montada; se vacía al recargar.
- `GET /products` no pagina: 112 filas para que el Front valide UPCs duplicados después.
- `upcCode` se muestra literal como string de 12 dígitos; el Front nunca lo convierte a número.
- Las fechas se muestran idénticas a las devuelve la API (`YYYY-MM-DDTHH:mm:ssZ` UTC, sin milisegundos).
- El detalle es página `/products/[id]`. Un id no numérico se trata como 404 en cliente, sin fetch.
- El rol se lee de `useSession().user.role`; el manager ve el mismo listado y detalle que el admin, pero sin acciones de escritura. Las acciones las introduce el plan 11 con `<CanWrite>` + `<ProductActions>`.
- `.env` no define `JWT_SECRET`; en Docker Compose se inyecta por defecto. En local sin esa variable, `pnpm dev` fallará con `ApiError config` hasta definirla.

---

## 11. Verificación final única

```bash
docker compose up -d --build db api web
docker compose ps
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

Manual end-to-end:

- admin: `/products` muestra 112 filas; UPC `778100434956` y `010433218194` se ven tal cual; nulos como `—`.
- admin: `/products/4` muestra los nueve campos en orden; el botón "Volver al listado" funciona.
- admin: `/products/999999` muestra `Alert variant="error"` con título "Producto no encontrado" y `Producto 999999 no encontrado`.
- admin: `/products/abc` muestra `NotFoundProduct` sin fetch a la API.
- manager: mismo listado y detalle; `RoleBadge` muestra `MANAGER`; `ProductActions` queda vacío (sin hueco).
- admin: API caída (`docker compose stop api`) → tabla muestra `Alert` con "No se pudo conectar con la API. Verifica que esté en marcha." y botón **Reintentar**.
- 360 px y escritorio: la tabla hace scroll horizontal propio; la `Card` del detalle no se desborda.

---

## 12. Mensajes de commit (Conventional Commits) sugeridos

1. `docs(ia): registrar plan 10 de lectura de productos en el front`
2. `feat(web): agregar tipos y cliente de productos`
3. `feat(web): agregar provider de productos, formato y control por rol`
4. `feat(web): agregar listado de productos en tabla shadcn`
5. `feat(web): agregar detalle de producto`
6. `docs: documentar supuestos del listado y detalle`

---

## 13. Resumen de pasos

6 commits verificables; cada uno deja la app arrancando y los chequeos en verde. El plan 11 comienza sobre esta base: añade `<CanWrite>`, `ProductActions` con botones reales, modal de confirmación, formulario Zod e invalidación con `refresh()`.
