# Plan 12 — Eliminar productos en el front web

> **Alcance:** botón Eliminar (solo admin), confirmación con `AlertDialog` y llamada `GET /products/:id/delete` con actualización del listado. **No** toca crear, editar ni lectura.
> **Fecha:** 2026-12-04
> **Spec:** `ia/prompts/12-planificacion-productos-eliminar-web.md`
> **Fuentes:** `ia/planes/07-contrato-api.md` (única fuente de API; no se lee `api/`), `09`, `09b`, `10`, `11` y código actual de `web/`.
> **Prerrequisito verificado:** planes 08, 09, 09b, 10 y 11 ejecutados.

**Goal:** el admin elimina un producto con confirmación; desaparece del listado; 404 y 403 se manejan con el mensaje de la API; errores de red no cierran el diálogo.

**Architecture:** Client Components. Un `DeleteProductDialog` reutilizable (por fila y en el detalle) llama `deleteProduct(api, id)` (GET con token en `Authorization`), actualiza la caché con `removeFromCache(id)` y lanza toast. Sin `refresh()`.

---

## 1. Contexto verificado

- Plan 10/11 construidos: `ProductsProvider` (`list`, `loading`, `error`, `isStale`, `refresh`, `getCachedList`), `useCanWrite()`/`<CanWrite>`, `ProductActions` (botón Editar), `toastSuccess`/`toastApiError`, `Web/src/components/ui/*` (sin `alert-dialog`).
- `web/src/lib/api/products.ts` solo tiene `getProducts`/`getProduct`.
- `web/src/lib/api/types.ts` sin tipo de borrado.
- `HttpMethod` ya incluye `"GET"`; no se extiende.
- Contrato 07 §4.10: 200 `{ message, deletedId }`; 404 `Producto <id> no encontrado`; 403 `No tienes permiso para realizar esta acción`; 401 lo trata el cliente. **Contrato completo, sin huecos.**
- Sin tests automatizados; verificación = lint + build + manual.

## 2. Decisiones

| Tema | Decisión |
|---|---|
| Tipo | `DeleteProductResponse = { message: string; deletedId: number }` en `types.ts` (aditivo) |
| Cliente | `deleteProduct(api, id)` en `products.ts` → `api.request(..., { method: "GET" })`; `tokenPlacement` auto = `Authorization: Bearer` |
| Caché | Extender `ProductsProvider` con `removeFromCache(id)` (aditivo, sin fetch) |
| Diálogo | shadcn `AlertDialog`, componente `DeleteProductDialog`; **uno por fila** (admin) + opcional en `ProductActions` |
| Loading | `AlertDialogAction asChild` + `LoadingButton` (`isLoading`, `loadingText="Eliminando…"`); bloquea doble clic y cierre durante el envío |
| Éxito / 404 | Cerrar + toast + `removeFromCache(id)` + `onDeleted?()` (el detalle vuelve a `/products`) |
| 403 / red / 500 | Toast con el `message` de la API; **no** cerrar el diálogo (reintento) |
| Foco | Heredado de Radix: vuelve al trigger al cerrar |

## 3. Archivos

| Archivo | Acción |
|---|---|
| `ia/planes/12-plan-productos-eliminar-web.md` | NEW (este plan) |
| `web/src/lib/api/types.ts` | MOD (+`DeleteProductResponse`) |
| `web/src/lib/api/products.ts` | MOD (+`deleteProduct`) |
| `web/src/components/products/products-provider.tsx` | MOD (+`removeFromCache`) |
| `web/src/components/ui/alert-dialog.tsx` | NEW (shadcn add) |
| `web/src/components/products/delete-product-dialog.tsx` | NEW |
| `web/src/components/products/products-table.tsx` | MOD (+columna Eliminar) |
| `web/src/components/products/product-actions.tsx` | MOD (+botón Eliminar) |
| `web/src/app/(protected)/products/[id]/page.tsx` | MOD (pasa `onAfterDelete`) |
| `README.md` | MOD (Supuestos) |

## 4. Pasos (cada uno commiteable)

### Paso 0 — Registrar el plan
- **Archivos:** `ia/planes/12-plan-productos-eliminar-web.md`.
- **Verificación:** archivo existe; `git diff --check`.
- **Commit:** `docs(ia): agregar plan de eliminar productos del front web`

### Paso 1 — Tipo y método de borrado
- **Qué:** `DeleteProductResponse` en `types.ts`; `deleteProduct(api, id): Promise<DeleteProductResponse>` en `products.ts` con `method: "GET"`.
- **Verificación:** `docker compose exec web pnpm lint && docker compose exec web pnpm build`.
- **Commit:** `feat(web): agregar tipo y método de borrado en el cliente de API`

### Paso 2 — `removeFromCache` en el provider
- **Qué:** añadir `removeFromCache(id)` a `ProductsContextValue` y al `value`: `setList(prev => prev ? prev.filter(p => p.id !== id) : prev)`, `setIsStale(false)`. No-op si `list === null`.
- **Verificación:** lint + build; listado sigue cargando 112.
- **Commit:** `feat(web): extender provider de productos con removeFromCache`

### Paso 3 — Instalar `alert-dialog`
- **Comando:** `docker compose exec web pnpm dlx shadcn@4.24.0 add alert-dialog -y` y `docker compose up -d --build web` (sin `-o`).
- **Verificación:** `test -f web/src/components/ui/alert-dialog.tsx`; lint + build.
- **Commit:** `feat(web): agregar alert-dialog de shadcn`

### Paso 4 — `DeleteProductDialog`
- **Qué:** componente cliente reutilizable. Props `product`, `trigger?`, `onDeleted?`, `size?`. Contenido: título "Eliminar producto", descripción con `upcDescription` y `UPC <code>` en mono, botones Cancelar + Eliminar (destructive con loading). `handleOpenChange` bloquea cierre mientras `submitting`.
- **Flujo:** `deleteProduct` → `removeFromCache` → toast éxito → cerrar → `onDeleted?()`. 404: igual (ya no existe). Otros errores: `toastApiError`, sin cerrar.
- **Archivos:** `web/src/components/products/delete-product-dialog.tsx`.
- **Verificación:** lint + build.
- **Commit:** `feat(web): agregar DeleteProductDialog reutilizable`

### Paso 5 — Botón por fila (admin)
- **Qué:** última columna en `ProductsTable`; `<CanWrite><DeleteProductDialog product={p} size="sm" /></CanWrite>` en `TableCell text-right`. Header visible; celda vacía para manager.
- **Archivos:** `web/src/components/products/products-table.tsx`.
- **Verificación:** admin ve botón y borra; contador -1; manager sin botón; 360 px sin desbordes.
- **Commit:** `feat(web): agregar botón eliminar por fila para admin`

### Paso 6 — Botón en el detalle (admin)
- **Qué:** `ProductActions` con prop opcional `onAfterDelete`; render botón Eliminar + Editar en flex. `[id]/page.tsx` pasa `onAfterDelete={() => router.replace("/products")}`.
- **Archivos:** `product-actions.tsx`, `[id]/page.tsx`.
- **Verificación:** admin borra desde el detalle y vuelve a `/products`; manager sin botones.
- **Commit:** `feat(web): agregar botón eliminar en el detalle del producto`

### Paso 7 — README y verificación final
- **Qué:** Supuestos en `README.md`; verificación end-to-end.
- **Verificación:**
  ```bash
  docker compose up -d --build db api web
  docker compose ps
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  ```
  Manual: crear producto con el formulario del plan 11 (no del CSV); admin: Cancelar, éxito, 404 reintento; manager sin botón; Network con `Authorization` y `X-Jwt-Secret`; sin doble envío.
- **Commit:** `docs: documentar supuestos de eliminar productos del front`

## 5. Riesgos y trampas

1. Borrado por `GET`: nunca `<a>`/`<Link>`; solo `fetch` del cliente de API.
2. `AlertDialogAction` no trae `isLoading`: usar `LoadingButton` (`asChild`) o habrá doble clic.
3. Errores recuperables no cierran el diálogo (solo éxito y 404).
4. `removeFromCache` debe ser no-op si `list === null`.
5. `shadcn add` puede arrastrar `lucide-react`; quitarlo si no se usa.
6. Reconstruir `web` tras `shadcn add`.
7. `ProductActions` necesita prop opcional para no acoplar al router.
8. `removeFromCache` no pide a la API; el detalle de otra pestaña verá 404 al recargar (aceptado).

## 6. Defensa

- ¿Por qué GET? Requisito del enunciado; el Front evita prefetch.
- ¿Por qué `removeFromCache` y no `refresh()`? Ahorra petición y respeta la caché del plan 10.
- ¿Por qué diálogo por fila? Estado local, foco automático al trigger, uno abierto a la vez.
- ¿Por qué no cerrar en errores? Permite reintentar.
- ¿Por qué `Authorization` y no `body.token`? La operación no tiene body (requisito intencional).

## 7. Supuestos para el README

- Borrado por `GET /products/:id/delete` con `Authorization: Bearer` y `X-Jwt-Secret`; requisito del enunciado, por eso no se usa `<a>`/`<Link>`.
- Token en `Authorization` por no haber body.
- Solo admin ve el botón; la columna existe siempre y la celda del manager queda vacía.
- Tras éxito o 404 se usa `removeFromCache(id)` sin re-fetch.
- Errores de red/inesperados no cierran el diálogo.

## 8. Fuera de alcance

- Borrado múltiple, undo, papelera, atajos globales.
- Cambios a `api/`, cliente de API, contrato 07, sesión o `useCanWrite`.
- Tests automatizados, filtros, modo oscuro.
