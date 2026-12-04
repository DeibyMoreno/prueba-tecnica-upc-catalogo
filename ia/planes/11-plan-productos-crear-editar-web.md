# Plan de crear y editar productos en el front — Next.js 16

> **Alcance:** crear y editar productos en el Front. Un único `ProductForm` reutilizado en `products/new` (crear) y `products/[id]/edit` (editar con datos precargados). Incluye categorías/subcategorías, validación con React Hook Form + Zod, UPC duplicado contra la caché, auditoría, errores del contrato y control por rol. **No** incluye eliminar (plan aparte).
> **Fecha:** 2026-12-04
> **Spec:** `ia/prompts/11-planificacion-productos-web.md`
> **Fuentes:** `ia/planes/07-contrato-api.md` (única fuente sobre la API; no se lee ni se modifica `api/`), `ia/planes/09-plan-auth-web.md`, `ia/planes/09b-plan-ui-forms-web.md`, `ia/planes/10-plan-productos-lectura-web.md`, código actual de `web/`.
> **Prerrequisito verificado:** planes 08, 09, 09b y 10 ejecutados (existen `ProductsProvider`, `<CanWrite>`, `useCanWrite`, `ProductActions`, `shadcn/ui`, `Sonner`, `RHF`, `Zod`, `client.ts` con `body.token` para POST/PUT).
> **Contrato compartido con el plan 10:** `useProducts()` (`list`, `refresh`, `getCachedList`), `<CanWrite>` / `useCanWrite()` y `ProductActions` se reutilizan sin cambiar sus firmas.

**Goal:** un formulario único y reutilizable para crear y editar productos, con validación de cliente, UPC duplicado contra la lista ya cargada, auditoría coherente, manejo de errores por campo/toast y acceso restringido a admin.

**Architecture:** ambas páginas son Client Components (el token vive en `localStorage`). `ProductForm` recibe `mode` (`create`/`edit`) y `initialValues`; resuelve categorías desde un `CategoriesProvider` montado en la zona privada (subcategorías on-demand y cacheadas por código), valida con `zodResolver(productFormSchema)`, revisa UPC duplicado contra `useProducts().getCachedList()` y envía con `api.request` (POST o PUT). El cliente de API inyecta `token` en el body. Al guardar: toast de éxito, `refresh()` del listado y `router.replace("/products")`.

**Tech Stack:** Next.js 16.5.0 (App Router, Client Components), React 19.3.1, shadcn/ui (Radix: `form`, `input`, `label`, `select`, `card`, `alert`, `button`), Sonner 2.0.8, React Hook Form 7.92.0, `@hookform/resolvers` 7.0.10, Zod 4.6.7, Tailwind 4.3.3, pnpm 12.26.0.

---

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. Verificar antes de continuar (`docker compose exec web pnpm lint`, `docker compose exec web pnpm build`, y verificación manual cuando aplique).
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

- `web/` es Next.js **16.5.0**, React **19.3.1**, App Router, `src/`, Tailwind **4.3.3**, ESLint 10, pnpm 12.26.0.
- `SessionProvider` expone `api`, `user` (`{ username, role: "admin" | "manager" }`), `token`, `loading`, `login`, `logout`. El cliente API (`web/src/lib/api/client.ts`) ya:
  - envía `X-Jwt-Secret` y `cache: "no-store"`;
  - resuelve `tokenPlacement` en `auto`: GET → `Authorization`, POST/PUT/PATCH → `body.token`;
  - normaliza errores 400/401/403/404/409/500 y red en `ApiError`;
  - dispara `onUnauthorized` en 401 (logout + redirect).
- `ProductsProvider` (plan 10) está montado en `(protected)/layout.tsx` y expone `list`, `loading`, `error`, `isStale`, `refresh`, `getCachedList`. La caché vive en memoria mientras la zona privada esté montada.
- `useCanWrite()` devuelve `user?.role === "admin"`; `<CanWrite>` renderiza `children` o `fallback` (por defecto `null`).
- `ProductActions` existe en `web/src/components/products/product-actions.tsx`, devuelve `<CanWrite />` (vacío). Es el punto de extensión previsto por el plan 10 para los botones de escritura.
- El detalle es `(protected)/products/[id]/page.tsx` (Client Component con `useParams`). Se añadirá `(protected)/products/[id]/edit/page.tsx`; ambas rutas conviven bajo el mismo segmento `[id]`.
- No existe `(protected)/products/new/`.
- `shadcn` tiene `form`, `input`, `label`, `card`, `alert`, `button`; **falta `select`** (el plan 09b lo difirió a planes 10/11; el 10 no lo necesitó).
- `web/src/lib/schemas/` solo tiene `auth.ts`; `web/src/lib/format/` tiene `date.ts` (con `isUtcIsoDateString` y `formatUtcIso`) y `upc.ts` (con `isUpcString` y `formatUpc`).
- `web/src/lib/api/feedback.ts` tiene `apiErrorMessage`, `toastSuccess` y `toastApiError`; **no** tiene `applyApiFieldError` (el plan 09b lo describió como pauta para el 11).
- El contrato 07 fija:
  - `POST /products` y `PUT /products/:id`: `upcCode` (12 dígitos string, obligatorio), `categoryCode` y `subCategoryCode` (obligatorios), resto opcionales; `token` en el body; `id` y `sourceId` no escribibles.
  - UPC duplicado → **409** `El upcCode <code> ya existe`; conservar el propio UPC en PUT → **200**.
  - Categoría/subcategoría inexistente o no perteneciente → **400** (mensajes exactos).
  - Fechas: `YYYY-MM-DDTHH:mm:ssZ`, UTC, sin milisegundos; con milisegundos u otro formato → **400**.
  - Manager → **403** `No tienes permiso para realizar esta acción`.
  - `GET /categories` y `GET /categories/:code/subcategories` devuelven `{ code, name }[]`, con `name === code`.
- No hay tests automatizados en `web/`; la verificación es lint + build + pruebas manuales en el navegador con DevTools abierto.

---

## 2. Decisiones en pocas líneas

| Tema | Decisión | Justificación |
|---|---|---|
| Formulario único | `ProductForm` con `mode: "create" \| "edit"` e `initialValues` | Reutiliza validaciones, errores y UX; las páginas solo preparan valores y manejan navegación |
| Campos | `upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`, `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy` | Nombres y formatos del POST/PUT del contrato 07 (sección 7) |
| Selección | `Select` de shadcn (Radix) para categoría y subcategoría | Diferido por 09b al plan 11; evita `<select>` nativo y mantiene la dirección visual |
| Categorías | `CategoriesProvider` en `(protected)/layout.tsx`, patrón de `ProductsProvider` | Una carga por montaje de la zona privada; disponible para crear y editar |
| Subcategorías | `loadSubcategories(code)` on-demand + `getCachedSubcategories(code)` síncrono; caché por código | El POST/PUT exige pertenencia sub→cat; recargar al cambiar categoría |
| Cambio de categoría | `useEffect` observa `categoryCode` → carga subcategorías, `form.setValue("subCategoryCode", "")` y `form.clearErrors("subCategoryCode")` | Garantiza que la subcategoría siempre pertenece a la categoría |
| UPC duplicado (cliente) | `getCachedList().some(p => p.upcCode === value && p.id !== currentProductId)` | Reusa la caché del plan 10; en editar excluye el propio producto |
| Errores 400/409 con campo | `applyApiFieldError(form, error)` mapea por prefijo del `message` a `upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy` | Mensaje exacto en el campo; si no hay match, toast |
| Errores sin campo (403, 404, 409 sin match, 500, red) | `toastApiError(error, fallback)` | Política de toasts del plan 09b (sección 6.2) |
| Auditoría al crear | `dateAdded = updatedDate = nowUtcIso()`; `addedBy = modifiedBy = user.username` | Valores iniciales simples según el prompt |
| Auditoría al editar | `dateAdded`/`addedBy` del producto; `updatedDate = nowUtcIso()` y `modifiedBy = user.username` al enviar | `updatedDate`/`modifiedBy` "actualizados" según el prompt |
| Visualización de auditoría | `Input readOnly` con `bg-mist text-slate cursor-default`; RHF los trackea y los envía | "Muestra y envía" sin permitir edición |
| Token | `body.token` automático con `client.request(path, { method, body })` (`tokenPlacement: "auto"`) | Ya lo resuelve el plan 09; no se duplica en el formulario |
| Manager en `new`/`edit` | `useEffect` → `router.replace("/products")` si `!useCanWrite()` | Ocultar no es seguridad; la API sigue devolviendo 403 |
| Botón "Nuevo producto" | Encabezado de `(protected)/products/page.tsx` dentro de `<CanWrite>` | Acción sobre el listado, no sobre un producto |
| Botón "Editar" | Dentro de `ProductActions` (hoy vacío) | Acción sobre un producto concreto |
| `id`/`sourceId`/`categoryId`/`subCategoryId` | No se modelan en el formulario | El contrato los descarta en POST/PUT |
| `alert-dialog`/`badge` | **No** se añaden | Eliminar es plan aparte; el rol se sigue mostrando con `RoleBadge` |

### 2.1 Valores iniciales (resumen)

- **Crear:** `upcCode: ""`, `upcDescription: ""`, `categoryCode: ""`, `subCategoryCode: ""`, `dateAdded: nowUtcIso()`, `addedBy: user.username`, `updatedDate: nowUtcIso()`, `modifiedBy: user.username`.
- **Editar:** `upcCode: product.upcCode`, `upcDescription: product.upcDescription ?? ""`, `categoryCode: product.categoryCode`, `subCategoryCode: product.subCategoryCode`, `dateAdded: product.dateAdded ?? nowUtcIso()`, `addedBy: product.addedBy ?? ""`, `updatedDate: nowUtcIso()`, `modifiedBy: user.username`; así lo mostrado es lo que se envía.

---

## 3. Estructura de archivos

```text
web/src/
  app/
    (protected)/
      layout.tsx                              # MOD: monta <CategoriesProvider>
      products/
        page.tsx                              # MOD: botón "Nuevo producto" (<CanWrite>)
        new/
          page.tsx                            # NEW: crear (guard admin)
        [id]/
          page.tsx                            # sin cambios (detalle)
          edit/
            page.tsx                          # NEW: editar (carga producto + guard admin)
  components/
    products/
      categories-provider.tsx                 # NEW: contexto de categorías/subcategorías
      product-form.tsx                        # NEW: formulario reutilizable
      product-edit-skeleton.tsx               # NEW: skeleton mientras llega el producto
      product-actions.tsx                     # MOD: botón "Editar" (<CanWrite>)
  lib/
    api/
      categories.ts                           # NEW: getCategories, getSubcategories
      types.ts                                # MOD: +Category, +Subcategory (aditivo)
      feedback.ts                             # MOD: +applyApiFieldError
    schemas/
      product.ts                              # NEW: productFormSchema, ProductFormValues
    format/
      date.ts                                 # MOD: +isRealUtcIsoDate
      audit.ts                                # NEW: nowUtcIso, buildCreateDefaults, buildEditDefaults
```

**Cliente vs servidor:** `ProductForm`, `CategoriesProvider`, las páginas `new`/`edit`, `ProductActions` y `product-edit-skeleton` son cliente (`"use client"`), porque usan `localStorage` (vía sesión), estado, `next/navigation` o `useParams`. `CategoriesProvider` se monta en el layout de cliente existente.

---

## 4. Contrato de tipos y helpers

```ts
// web/src/lib/api/types.ts  (añadir, no modificar lo existente)
export interface Category {
  code: string;
  name: string;
}

export type Subcategory = Category;

// web/src/lib/api/categories.ts
export function getCategories(api: ApiClient): Promise<Category[]>;
export function getSubcategories(api: ApiClient, categoryCode: string): Promise<Subcategory[]>;

// web/src/components/products/categories-provider.tsx
export interface CategoriesContextValue {
  categories: Category[] | null;
  loading: boolean;
  error: ApiError | null;
  refresh: () => Promise<void>;
  loadSubcategories: (categoryCode: string) => Promise<Subcategory[]>;
  getCachedSubcategories: (categoryCode: string | null) => Subcategory[] | undefined;
}
export function useCategories(): CategoriesContextValue;

// web/src/lib/format/audit.ts
export function nowUtcIso(): string;
export function buildCreateDefaults(user: { username: string }): ProductFormValues;
export function buildEditDefaults(product: Product, user: { username: string }): Partial<ProductFormValues>;

// web/src/lib/api/feedback.ts  (añadir)
import type { UseFormReturn, FieldValues, Path } from "react-hook-form";
export function applyApiFieldError<T extends FieldValues>(
  form: UseFormReturn<T>,
  error: unknown,
  fields: readonly Path<T>[],
): boolean; // true si asignó el error a un campo
```

`applyApiFieldError` recibe la lista de campos conocidos y hace lo siguiente:

1. Si `error` no es `ApiError` `http` con `status` 400/409, devuelve `false`.
2. Recorre `fields`; si el `message` **empieza por** el nombre del campo (`upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy`), hace `form.setError(field, { type: "server", message: error.message })` y devuelve `true`.
3. Para mensajes sin prefijo de campo (`La categoría <code> no existe`, `La subcategoría <code> no existe`, `La subcategoría <code> no pertenece a la categoría <code>`), mapea:
   - `La categoría …` → `categoryCode`;
   - `La subcategoría … no pertenece …` → `subCategoryCode`;
   - `La subcategoría … no existe` → `subCategoryCode`;
   - `El upcCode … ya existe` → `upcCode`.
4. Si ninguno coincide, devuelve `false` (el llamador decide toast).

---

## 5. Esquema Zod y valores iniciales

`web/src/lib/schemas/product.ts`:

```ts
import { z } from "zod";

import { isRealUtcIsoDate } from "@/lib/format/date";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const UPC_RE = /^\d{12}$/;
const MAX_TEXT = 255;

const utcIsoDate = z
  .string()
  .regex(ISO_DATE_RE, "Debe tener el formato YYYY-MM-DDTHH:mm:ssZ.")
  .refine(isRealUtcIsoDate, "Debe ser una fecha válida.");

const nullableText = z
  .string()
  .trim()
  .max(MAX_TEXT, `Máximo ${MAX_TEXT} caracteres.`)
  .transform((value) => (value.length === 0 ? null : value));

export const productFormSchema = z.object({
  upcCode: z
    .string()
    .trim()
    .regex(UPC_RE, "El UPC debe tener exactamente 12 dígitos."),
  upcDescription: nullableText.optional(),
  categoryCode: z.string().trim().min(1, "Selecciona una categoría."),
  subCategoryCode: z.string().trim().min(1, "Selecciona una subcategoría."),
  dateAdded: utcIsoDate,
  addedBy: nullableText.optional(),
  updatedDate: utcIsoDate,
  modifiedBy: nullableText.optional(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
```

- `upcCode` jamás `z.coerce.number()` ni `Number()`: se perderían los ceros iniciales.
- Las fechas se validan con `regex` + `isRealUtcIsoDate` (rechaza `2026-02-30`); no se usa `z.coerce.date()`.
- Los textos opcionales se normalizan a `null` cuando están vacíos (el contrato hace lo mismo).

`web/src/lib/format/date.ts` (añadir, sin tocar `isUtcIsoDateString`/`formatUtcIso`):

```ts
export function isRealUtcIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  // Round-trip sin milisegundos: rechaza 2026-02-30, 25:00, etc.
  const roundTrip = date.toISOString().replace(/\.\d{3}Z$/, "Z");
  return roundTrip === value;
}
```

`web/src/lib/format/audit.ts`:

```ts
import type { Product } from "@/lib/api/types";
import type { ProductFormValues } from "@/lib/schemas/product";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function nowUtcIso(): string {
  const now = new Date();
  return (
    `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}` +
    `T${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}Z`
  );
}

export function buildCreateDefaults(user: { username: string }): ProductFormValues {
  const now = nowUtcIso();
  return {
    upcCode: "",
    upcDescription: "",
    categoryCode: "",
    subCategoryCode: "",
    dateAdded: now,
    addedBy: user.username,
    updatedDate: now,
    modifiedBy: user.username,
  };
}

export function buildEditDefaults(
  product: Product,
  user: { username: string },
): Partial<ProductFormValues> {
  const now = nowUtcIso();
  return {
    upcCode: product.upcCode,
    upcDescription: product.upcDescription ?? "",
    categoryCode: product.categoryCode,
    subCategoryCode: product.subCategoryCode,
    dateAdded: product.dateAdded ?? now,
    addedBy: product.addedBy ?? "",
    updatedDate: now,
    modifiedBy: user.username,
  };
}
```

> `nowUtcIso` se construye a mano porque `Date.prototype.toISOString()` incluye milisegundos (`.000Z`) y el contrato los rechaza. Esta función produce el mismo formato que `formatUtcIso`.

---

## 6. Wireframes

**Crear / Editar (escritorio)**

```text
┌──────────────────────────────────────────────────────────────┐
│ Catálogo UPC          admin@prueba.local  [ADMIN]  [Salir]   │
├──────────────────────────────────────────────────────────────┤
│  Productos › Nuevo producto                                  │
│  NUEVO PRODUCTO                                              │
│   Crear producto                                             │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ UPC *                    [ 000000000000            ]   │  │
│  │ Nombre                   [ Leche Entera 1L          ]   │  │
│  │ Categoría *              [ LAC                    v ]   │  │
│  │ Subcategoría *           [ LAC-LEC                v ]   │  │
│  │ ── Auditoría ──────────────────────────────────────    │  │
│  │ Fecha de alta            [ 2026-12-04T10:00:00Z ] (ro) │  │
│  │ Alta por                 [ admin@prueba.local   ] (ro) │  │
│  │ Última modificación      [ 2026-12-04T10:00:00Z ] (ro) │  │
│  │ Modificado por           [ admin@prueba.local   ] (ro) │  │
│  │                                                        │  │
│  │ [ Guardar producto ]   [ Volver al listado ]           │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

**Móvil 360 px:** una columna; los `Select` y `Input` ocupan el ancho; labels visibles; errores bajo cada campo con `aria-live`; botones apilados si no caben.

**404 en editar (`/products/abc/edit`)** → `NotFoundProduct` sin fetch, igual que en el detalle.

---

## 7. Pasos numerados (cada uno commiteable por separado)

> Cada paso deja `pnpm lint` y `pnpm build` en verde y la app arrancando.

### Paso 0 — Registrar el plan

- **Qué:** guardar este documento.
- **Archivos:** `ia/planes/11-plan-productos-crear-editar-web.md`.
- **Verificación:** el archivo existe; `git diff --check`.
- **Commit:** `docs(ia): agregar plan de crear y editar productos en el front web`

### Paso 1 — Tipos y cliente de categorías

- **Qué:** añadir `Category` y `Subcategory` a `@/lib/api/types.ts` (solo añadir). Crear `@/lib/api/categories.ts` con `getCategories` y `getSubcategories`. Errores se propagan como `ApiError` sin transformar.
- **Archivos:** `web/src/lib/api/types.ts` (aditivo), `web/src/lib/api/categories.ts`.
- **Detalles:**
  - `getCategories(api)` → `api.request<Category[]>("/categories", { method: "GET" })`.
  - `getSubcategories(api, categoryCode)` → `api.request<Subcategory[]>` con `encodeURIComponent(categoryCode)` en la ruta.
  - La comparación de `categoryCode` no distingue mayúsculas (lo garantiza la API).
- **Verificación:**
  ```bash
  docker compose up -d --build web
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
- **Commit:** `feat(web): agregar tipos y cliente de categorías`

### Paso 2 — Provider de categorías

- **Qué:** `CategoriesProvider` con `categories`, `loading`, `error`, `refresh`, `loadSubcategories`, `getCachedSubcategories`; `useCategories()`; montaje en `(protected)/layout.tsx` envolviendo también a `ProtectedGate` (o dentro, junto a `ProductsProvider`).
- **Archivos:** `web/src/components/products/categories-provider.tsx`, `web/src/app/(protected)/layout.tsx`.
- **Detalles:**
  - `categories`: carga una sola vez por montaje (bandera `useRef`) cuando hay `token` y `user`.
  - Subcategorías: `Map<string, Subcategory[]>` en un `useRef`; `loadSubcategories(code)` devuelve la caché si existe o pide a la API y guarda; `getCachedSubcategories(code)` devuelve `undefined` si no se ha cargado.
  - `error` guarda el `ApiError` de la carga de categorías; un 401 ya lo maneja el cliente.
  - No borrar `ProductsProvider`; ambos conviven en el mismo layout.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual: entrar como admin a `/products`; en la pestaña Network aparece una sola `GET /categories`; cambiar a `/products/new` no repite la petición.
- **Commit:** `feat(web): agregar provider de categorías y subcategorías`

### Paso 3 — Esquema Zod y utilidades

- **Qué:** `productFormSchema` y `ProductFormValues`; `nowUtcIso`, `buildCreateDefaults`, `buildEditDefaults`; `isRealUtcIsoDate`; `applyApiFieldError` en `feedback.ts`.
- **Archivos:** `web/src/lib/schemas/product.ts`, `web/src/lib/format/audit.ts`, `web/src/lib/format/date.ts`, `web/src/lib/api/feedback.ts`.
- **Detalles:** ver secciones 4 y 5. `applyApiFieldError` devuelve `boolean`; no lanza.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Prueba rápida en consola/Node de `nowUtcIso()` (coincide con `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/`) y de `isRealUtcIsoDate("2026-02-30T10:00:00Z") === false`.
- **Commit:** `feat(web): agregar esquema de producto, auditoría y mapeo de errores`

### Paso 4 — Instalar `select` de shadcn

- **Qué:** añadir el componente `select` (Radix) y ajustar altura táctil.
- **Archivos:** `web/src/components/ui/select.tsx`, `web/package.json`, `web/pnpm-lock.yaml` (si el componente arrastra dependencias).
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 add select -y
  docker compose up -d --build web
  ```
- **Detalles:** tras generarlo, en `select.tsx` aplicar `min-h-10` al `SelectTrigger` (igual que `input.tsx`, 40 px táctil). No usar `-o` para no pisar otros componentes.
- **Verificación:**
  ```bash
  test -f web/src/components/ui/select.tsx
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
- **Commit:** `feat(web): agregar select de shadcn para categorías y subcategorías`

### Paso 5 — `ProductForm` reutilizable

- **Qué:** el formulario completo (campos, selects dependientes, auditoría read-only, UPC duplicado, submit, errores, éxito).
- **Archivos:** `web/src/components/products/product-form.tsx`.
- **Props:** `{ mode: "create" | "edit"; initialValues: ProductFormValues | Partial<ProductFormValues>; currentProductId?: number; submitLabel: string }`.
- **Detalles:**
  - `useForm<ProductFormValues>({ resolver: zodResolver(productFormSchema), defaultValues, mode: "onSubmit" })`; `defaultValues` completos (rellenar con `buildCreateDefaults` si faltan).
  - `const { categories } = useCategories()`; si `categories === null` (cargando), deshabilitar el `Select` de categoría y mostrar texto "Cargando categorías…".
  - `useEffect` sobre `categoryCode` (`form.watch`): al cambiar, `loadSubcategories(code)`; guardar `subcategories` en estado local; `form.setValue("subCategoryCode", "")`; `form.clearErrors("subCategoryCode")`. Evitar el reset en el primer render de edición (comparar con un `ref` de la categoría inicial) para no borrar la subcategoría precargada.
  - Select de subcategoría: opciones de `subcategories`; deshabilitado si no hay categoría o mientras carga.
  - Botón submit: `LoadingButton` con `isLoading={form.formState.isSubmitting}`, `loadingText="Guardando…"`, `className="min-h-10"`.
  - `onSubmit`:
    1. Verificar UPC duplicado: `getCachedList().some((p) => p.upcCode === values.upcCode && p.id !== currentProductId)`.
       - Si coincide, `form.setError("upcCode", { type: "duplicate", message: "El UPC ya existe en el catálogo." })` y `return`.
    2. Construir el payload de escritura con los valores del formulario tal cual (`upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`, `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`); los opcionales vacíos se normalizan a `null`.
    3. `await api.request<Product>("/products", { method: "POST", body: payload })` o `await api.request<Product>(`/products/${currentProductId}`, { method: "PUT", body: payload })`. No añadir `token` a mano: el cliente lo inyecta en el body.
    4. Éxito: `toastSuccess(mode === "create" ? "Producto creado" : "Producto actualizado")`, `await refresh()` (de `useProducts`) y `router.replace("/products")`.
    5. Error: `if (applyApiFieldError(form, error, FIELDS)) return;` y, si no, `toastApiError(error, "No se pudo guardar el producto.")`. Un 401 ya lo maneja el cliente.
  - `FIELDS = ["upcCode","upcDescription","categoryCode","subCategoryCode","dateAdded","addedBy","updatedDate","modifiedBy"] as const`.
  - Inputs de auditoría: `FormField` con `Input readOnly` y `className="bg-mist text-slate cursor-default"`; deshabilitar la edición (sin onChange que persista, pero con `{...field}` para que siga trackeado). `aria-readonly`.
  - Todos los labels visibles; `FormControl` ya pone `aria-invalid`/`aria-describedby`; `FormMessage` ya tiene `aria-live`.
  - `noValidate` en el `<form>`.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual (cuando exista la página del paso 6): campos vacíos muestran errores inline; UPC de 11 dígitos o con letras → error local sin enviar.
- **Commit:** `feat(web): agregar ProductForm reutilizable para crear y editar`

### Paso 6 — Página de creación `/products/new`

- **Qué:** página cliente con guard admin y `ProductForm` en modo crear.
- **Archivos:** `web/src/app/(protected)/products/new/page.tsx`.
- **Detalles:**
  - `"use client"`; `useCanWrite()`, `useSession()` y `useRouter()`.
  - `useEffect`: `if (!canWrite) router.replace("/products")` (evitar bucle; depende de `canWrite` y `router`). Mientras redirige, devolver `LoadingScreen` o `null` (no renderizar el form).
  - Si `!user` (no debería por `ProtectedGate`), `null`.
  - Render: breadcrumb "Productos › Nuevo producto", eyebrow "NUEVO PRODUCTO", título "Crear producto", `<Card>` con `<ProductForm mode="create" initialValues={buildCreateDefaults(user)} submitLabel="Crear producto" />`.
  - No calcular `buildCreateDefaults` en cada render: usar `useState(() => buildCreateDefaults(user))` o `useMemo` para que los timestamps no cambien al re-renderizar.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual admin: `/products/new` muestra el form; `POST` con datos válidos crea y vuelve al listado con toast; el listado se refresca. Manual manager: `/products/new` redirige a `/products`.
- **Commit:** `feat(web): agregar página de creación de productos`

### Paso 7 — Página de edición `/products/[id]/edit`

- **Qué:** página cliente que valida el id, carga el producto con `getProduct`, aplica guard admin y renderiza `ProductForm` en modo editar con los datos precargados.
- **Archivos:** `web/src/app/(protected)/products/[id]/edit/page.tsx`, `web/src/components/products/product-edit-skeleton.tsx`.
- **Detalles:**
  - `"use client"`; `useParams<{ id: string }>()`; `const numericId = /^\d+$/.test(id) ? Number.parseInt(id, 10) : null`.
  - `useCanWrite()`; `useEffect` → `router.replace("/products")` si es manager (mientras tanto `LoadingScreen`/`null`).
  - Si `numericId === null` → `NotFoundProduct`.
  - `useEffect` carga `getProduct(api, numericId)` (con bandera `active` para evitar setState tras desmontar). Estados: `product`, `error`.
  - `loading && !product && !error` → `ProductEditSkeleton`.
  - `error?.status === 404` → `NotFoundProduct` con el `message` exacto.
  - Otro error → `ProductsError` con reintentar (volver a pedir).
  - Éxito → `<ProductForm mode="edit" initialValues={buildEditDefaults(product, user)} currentProductId={product.id} submitLabel="Guardar cambios" />` dentro de `<Card>`, con breadcrumb "Productos › Detalle › Editar". Memoizar `initialValues`.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual admin: `/products/4/edit` precarga los 8 campos con la subcategoría correcta; guardar sin cambiar el UPC devuelve 200; guardar con el UPC de otro producto muestra el error en `upcCode` (409). Manual manager: redirige a `/products`. `/products/abc/edit` → `NotFoundProduct` sin fetch.
- **Commit:** `feat(web): agregar página de edición de productos`

### Paso 8 — Botones por rol

- **Qué:** "Nuevo producto" en el listado y "Editar" en el detalle, ambos solo admin.
- **Archivos:** `web/src/app/(protected)/products/page.tsx`, `web/src/components/products/product-actions.tsx`.
- **Detalles:**
  - `products/page.tsx`: cabecera en `flex` entre `h1` y `<CanWrite><Button asChild size="lg" className="min-h-10"><Link href="/products/new">Nuevo producto</Link></Button></CanWrite>` (`CanWrite` sin fallback deja `null`: sin hueco para el manager).
  - `product-actions.tsx`: reemplazar el placeholder por `<CanWrite><Button asChild variant="secondary" className="min-h-10"><Link href={`/products/${product.id}/edit`}>Editar</Link></Button></CanWrite>`. Mantener el `product` en las props.
- **Verificación:**
  ```bash
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual admin: ve ambos botones y navegan a las páginas. Manager: no ve ninguno y no queda hueco.
- **Commit:** `feat(web): mostrar botones Nuevo y Editar solo al rol admin`

### Paso 9 — Limpieza, README y verificación final

- **Qué:** confirmar que `components.json` persiste tras reconstruir (montado en Compose desde el plan 09b); verificar que no quedan restos temporales. Añadir al `README.md` la sección **Supuestos** del plan 11.
- **Archivos:** `README.md`.
- **Supuestos a documentar:**
  - `ProductForm` se reutiliza para crear y editar; los valores iniciales los generan `buildCreateDefaults`/`buildEditDefaults`.
  - El token viaja en `body.token` automáticamente para POST/PUT (no se añade en el formulario).
  - El UPC duplicado se detecta en cliente con `useProducts().getCachedList()`; la API sigue siendo la verdad (409) y su mensaje se muestra en `upcCode`.
  - Al cambiar la categoría se recargan las subcategorías y se limpia la selección.
  - Auditoría: `nowUtcIso()` + `user.username`; al editar, `updatedDate`/`modifiedBy` se refrescan al guardar.
  - Las fechas se envían con el formato exacto `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos).
  - `select` de shadcn se añade en este plan (el 09b lo había diferido).
  - El manager no ve los botones y, si entra por URL a `/products/new` o `/products/[id]/edit`, se le redirige a `/products`; la API además responde 403 si lo intentara.
- **Verificación final:**
  ```bash
  docker compose up -d --build db api web
  docker compose ps
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  docker compose exec web test -f /app/components.json
  ```
  Manual end-to-end (admin y manager) — ver sección 8.
- **Commit:** `docs: documentar supuestos de crear y editar productos`

---

## 8. Matriz de verificación manual

| Escenario | Rol | Resultado esperado |
|---|---|---|
| Crear con datos válidos (UPC de 12 dígitos no usado) | admin | Toast de éxito, `refresh()` del listado, vuelta a `/products` |
| Enviar sin `upcCode`/`categoryCode`/`subCategoryCode` | admin | Errores inline en cada campo; no hay petición |
| UPC de 11 dígitos, con letras o con cero inicial perdido | admin | Error local "El UPC debe tener exactamente 12 dígitos." |
| UPC duplicado (aviso cliente) | admin | `setError("upcCode")` antes de enviar |
| UPC duplicado forzando la API (p. ej. deshabilitando el check local) | admin | 409 `El upcCode … ya existe` en `upcCode` |
| Cambiar categoría | admin | Se recargan solo sus subcategorías y se limpia la subcategoría previa |
| Editar conservando el UPC propio | admin | 200, toast de éxito; vuelve al listado |
| Editar con el UPC de otro producto | admin | 409 en `upcCode` |
| Editar producto inexistente (`/products/999999/edit`) | admin | `NotFoundProduct` con `Producto 999999 no encontrado` |
| `/products/abc/edit` | admin | `NotFoundProduct` sin fetch a la API |
| `/products/new` y `/products/[id]/edit` por URL | manager | Redirige a `/products`; sin contenido del form |
| Botón "Nuevo producto" y "Editar" | manager | No aparecen, sin hueco |
| Fecha con milisegundos forzada | admin | 400 `… debe tener el formato YYYY-MM-DDTHH:mm:ssZ` (toast o campo) |
| API caída al guardar | admin | Toast "No se pudo conectar…" |
| 360 px y escritorio | ambos | Formulario de una columna en móvil; sin desbordes; labels visibles; foco visible |

---

## 9. Riesgos y trampas

1. **`upcCode` como número.** Nunca `Number()` ni `z.coerce.number()`; se pierden los ceros iniciales. Zod valida string de 12 dígitos.
2. **Fechas con milisegundos.** `new Date().toISOString()` trae `.000Z`; usar `nowUtcIso()` (construcción a mano). El round-trip de `isRealUtcIsoDate` también elimina milisegundos antes de comparar.
3. **Reset de subcategoría en el primer render de edición.** El `useEffect` que limpia `subCategoryCode` al cambiar `categoryCode` no debe dispararse en el montaje inicial con la categoría ya precargada; comparar contra un `ref` de la categoría inicial.
4. **Subcategoría que no pertenece a la categoría.** Se evita limpiando al cambiar categoría y recargando la lista; la API devuelve 400 `La subcategoría … no pertenece …` que se mapea a `subCategoryCode`.
5. **Doble fetch en StrictMode.** `CategoriesProvider` usa bandera `useRef` para la carga inicial; `ProductForm` no duplica `loadSubcategories` si ya está en caché.
6. **Manager por URL.** El guard a nivel de página (`useEffect` + `router.replace`) debe correr antes de renderizar el form; no basta ocultar botones. La API sigue devolviendo 403 si se forzara.
7. **Token.** No añadirlo a mano en el body: el cliente ya lo inyecta con `tokenPlacement: "auto"` para POST/PUT. Un `Authorization` mal formado rompería la resolución del token en la API (contrato 07, sección 1).
8. **`select` de shadcn.** Es Radix y controlado; integrarlo con `FormField` (`value`/`onValueChange`) y no usar `-o` al añadirlo para no pisar otros componentes.
9. **Memoizar valores iniciales.** `buildCreateDefaults`/`buildEditDefaults` generan timestamps; calcularlos una sola vez (`useState`/`useMemo`) para que no cambien al re-renderizar.
10. **Caché de productos tras editar.** `refresh()` tras el PUT mantiene el listado sincronizado. Si la recarga falla, el provider conserva la lista y marca `isStale` (comportamiento del plan 10).
11. **`applyApiFieldError` por prefijo.** Si el mensaje es compuesto (`a, b, c`), el campo se asigna con el mensaje completo; es aceptable mientras la API no devuelva `field`. Los mensajes sin prefijo de campo caen a la tabla de la sección 4.
12. **`products/abc/edit`.** Validar el id con `/^\d+$/` antes de llamar a la API, igual que el detalle; muestra `NotFoundProduct` sin fetch.
13. **Next 16 y `params`.** Ambas páginas son Client Components con `useParams`; no migrar a Server Component (recibiría `user = null` y el gate redirigiría en bucle).
14. **README.** El paso 9 documenta los supuestos; no repetirlos en la sección de base de datos para no romper el flujo verificado del README.

---

## 10. Fuera de alcance

- Eliminar productos (plan aparte, con `alert-dialog`/`confirm`).
- Filtros, búsqueda, orden por columna y paginación.
- Cambios en `api/`, `docker-compose.yml`, `next.config.ts`, las decisiones del plan 08/09/09b/10 o las firmas de `ProductsProvider`/`CanWrite`/`ProductActions`.
- Modo oscuro, temas alternativos, fuentes externas.
- Tests automatizados (el proyecto sigue sin framework de tests en `web/`).
- Cambios al contrato 07.

---

## 11. Supuestos para el README (resumen)

- `ProductForm` único para crear y editar; valores iniciales vía `buildCreateDefaults`/`buildEditDefaults`.
- Token en `body.token` automático para POST/PUT.
- UPC duplicado: chequeo cliente contra la caché + manejo del 409 de la API en `upcCode`.
- Subcategorías on-demand y cacheadas; cambio de categoría limpia la subcategoría.
- Auditoría con `nowUtcIso()` (UTC ISO sin milisegundos) y `user.username`; `updatedDate`/`modifiedBy` se refrescan al editar.
- `select` de shadcn se añade en este plan.
- Manager sin botones y redirigido si entra por URL a `new`/`edit`; la API responde 403 como última barrera.
