# Plan de escritura de productos — Catálogo UPC (NestJS + Prisma)

> **Alcance:** `POST /products`, `PUT /products/:id`, `GET /products/:id/delete`, `RolesGuard`, `@Roles`, DTOs de escritura, manejo de errores y supuestos. No incluye Front, CRUD de categorías/subcategorías ni cambios al importador.
> **Fecha:** 2026-12-03
> **Depende de:** `ia/planes/enunciado.md`, `ia/planes/02-plan-modelo-datos.md`, `ia/planes/03-plan-carga-csv.md`, `ia/planes/04-plan-auth.md`, `ia/planes/05-plan-catalogo-lectura.md`
> **Spec:** `ia/prompts/06-planificacion-productos-escritura.md`

---

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. Verificar antes de continuar: `npm run build`, `npm run lint`, `npm test` y los `curl` del paso.
3. **No hacer commit** hasta que el usuario confirme tras probar.
4. Mostrar archivos tocados y comandos ejecutados.
5. Solo entonces hacer el commit del paso y continuar.
6. Cada paso deja el proyecto compilando y funcionando.

---

## 1. Prerrequisito bloqueante: plan 05

El plan 06 **asume** que ya existen:

- `api/src/products/products.module.ts`
- `api/src/products/products.controller.ts`
- `api/src/products/products.service.ts`
- `GET /products` y `GET /products/:id`
- `productSelect` reutilizable y `serializeProduct` del plan 05

**Estado real verificado:** `api/src/products/` **no existe**; solo está `catalog/` (categorías) y el serializador. El plan 05 está aprobado pero sus pasos 4–5 no se han ejecutado.

**Decisión:** antes del Paso 1 de este plan se debe completar el plan 05 (pasos 4 y 5). Este plan no duplica esos endpoints ni los reabre. Si no se completa, los pasos 3–5 de este plan no compilan.

**Paso 0 (checkpoint, sin commit):**

```bash
cd api
npm run build
# con la API arriba y token admin:
curl -s "$BASE/products" "${AUTH[@]}" | jq 'length'   # 112
curl -s "$BASE/products/1" "${AUTH[@]}" | jq          # objeto serializado
```

Si falla, detenerse y completar el plan 05.

---

## 2. Decisiones tomadas

### 2.1 Respuestas del usuario

| Tema | Decisión |
|---|---|
| Módulo de productos | El plan 05 es prerrequisito; no se duplica en el plan 06. |
| UPC duplicado | **409 Conflict** |
| Subcategoría que no pertenece a la categoría | **400 Bad Request** |
| Crear / editar / eliminar | **201 / 200 / 200** |
| Respuesta de eliminar | `200 { "message": "...", "deletedId": <id> }` |
| Verbo de edición | **Solo PUT**, semántica de reemplazo; los 3 códigos son obligatorios. |
| Cambiar `upcCode` al editar | **Sí**, validando unicidad; el propio UPC no cuenta como duplicado. |
| `upcDescription` | **Opcional/nullable**. Ausente, `null` o vacía se guarda `null`. |
| Auditoría al crear sin enviarla | Se guarda **`null`**; no se sintetiza `now()` ni el usuario del token. |
| Auditoría al editar sin enviarla | Se **conserva** el valor existente. Si llega `null`, se guarda `null`. |
| Fecha inválida/inexistente (`2026-02-30`) | **400**. |
| Recarga del CSV tras editar/borrar | Se **acepta** el comportamiento actual; se documenta como supuesto. |

### 2.2 Decisiones derivadas

- **`sourceId` no es escribible.** Se ignora si llega en el body; al crear queda `null` y al editar se conserva. Es trazabilidad del CSV, no un campo del formulario.
- **`id` solo viene por ruta.** Un `id` en el body se ignora por `whitelist`.
- **Códigos normalizados:** `categoryCode` y `subCategoryCode` → `trim().toUpperCase()`.
- **UPC normalizado:** `upcCode` → `trim()`; debe cumplir `^\d{12}$`. Se convierte a `BigInt` **solo en el service**. `4.24E+11`, `32871O122691`, `10433218194` (11 dígitos) y números JSON se rechazan con 400.
- **Auditoría “tal cual”**: no se usa `@updatedAt`, `@default(now())` ni se sobrescribe con `req.user`. Esto ajusta, solo para el CRUD, el fallback del plan 02 §6; el importador no cambia y se anota como decisión explícita.
- **Sin transacción** en crear/editar/eliminar: cada request hace como máximo una escritura. La unicidad se garantiza con el índice único y la captura de `P2002`; una transacción no eliminaría la carrera sin aislamiento serializable, que no se justifica.
- **`P2002` → 409**, **`P2025` → 404**. Cualquier otro error se relanza y lo formatea `AllExceptionsFilter` (500 con mensaje técnico y `details`).
- **Borrado por GET:** es un requisito del enunciado. El token va en `Authorization: Bearer`; `RolesGuard` lo protege con `@Roles('admin')`, no por “método GET”.

---

## 3. Contrato compartido con el Front

> Este contrato es el mismo que el del plan 05 para los campos de producto: `id`, `upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy`, `sourceId`.

### 3.1 Headers comunes

```http
X-Jwt-Secret: <JWT_SECRET del Front>
Content-Type: application/json
```

- `POST /products` y `PUT /products/:id`: token en `body.token` (el `JwtAuthGuard` también acepta `Authorization`, pero el contrato del Front usa body).
- `GET /products/:id/delete`: token en `Authorization: Bearer <token>`.
- Sin `X-Jwt-Secret` → 401 `"Falta el header X-Jwt-Secret"`.

### 3.2 `POST /products` — crear

**Request**

```json
{
  "token": "<jwt admin>",
  "upcCode": "999999999991",
  "upcDescription": "Producto de prueba",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-12-03T10:00:00Z",
  "updatedDate": "2026-12-03T10:00:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local"
}
```

**201 Created**

```json
{
  "id": 113,
  "upcCode": "999999999991",
  "upcDescription": "Producto de prueba",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-12-03T10:00:00Z",
  "updatedDate": "2026-12-03T10:00:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local",
  "sourceId": null
}
```

- El `token` nunca aparece en la respuesta.
- Producto nuevo: `sourceId = null`.

**Errores**

- 400: falta `upcCode`, `categoryCode` o `subCategoryCode`; UPC con formato inválido; fecha inválida; categoría/subcategoría inexistente o incoherente.
- 401: token ausente/inválido; secreto ausente.
- 403: manager.
- 409: UPC ya existe.

### 3.3 `PUT /products/:id` — editar

Mismo body y misma respuesta que crear, con `200 OK`. `id` sale de la ruta (no del body).

- Si el `id` no existe → **404** `"Producto <id> no encontrado"`.
- Si el `upcCode` pertenece a **otro** producto → **409**.
- Si el `upcCode` es el mismo del producto → se permite.
- Los 3 códigos son obligatorios también al editar (el DTO es el mismo).
- Auditoría omitida se conserva; `sourceId` se conserva.

### 3.4 `GET /products/:id/delete` — eliminar

**Request**

```bash
curl -i -s "$BASE/products/113/delete" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

**200 OK**

```json
{
  "message": "Producto 113 eliminado",
  "deletedId": 113
}
```

- `csv_import_rows.product_id` pasa a `NULL` automáticamente (`ON DELETE SET NULL`); la fila de staging permanece.
- Segunda llamada con el mismo `id` → **404** `"Producto 113 no encontrado"`.
- Manager → **403**.
- `:id` no entero → **400** (`ParseIntPipe`) después de los guards.

### 3.5 Forma de error

La produce `AllExceptionsFilter`:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "El upcCode 778100434956 ya existe",
  "timestamp": "2026-12-03T22:30:00.000Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "El upcCode 778100434956 ya existe",
    "error": "Conflict",
    "statusCode": 409
  }
}
```

Error de validación (400):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "upcCode es obligatorio, upcCode debe tener exactamente 12 dígitos",
  "details": {
    "message": [
      "upcCode es obligatorio",
      "upcCode debe tener exactamente 12 dígitos"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Error inesperado (500): `message` es el mensaje técnico y `details` incluye `{ name, message, stack }`. Es intencional; se documenta en el README.

---

## 4. Body de crear/editar, campo por campo

Todos los campos se validan con `class-validator` en un DTO base reutilizado por `CreateProductDto` y `UpdateProductDto`.

| Campo | Tipo | Obligatorio | Validación / transformación | Ejemplo |
|---|---|---|---|---|
| `token` | `string` | No | `@IsOptional() @IsString()`. Se declara y **nunca se mapea a Prisma ni se devuelve**. | `"eyJ..."` |
| `upcCode` | `string` | **Sí** | `@IsString()`, `@Transform(trim)`, `@Matches(/^\d{12}$/)` con mensaje `upcCode debe tener exactamente 12 dígitos`. Se convierte a `BigInt` en el service. | `"999999999991"` |
| `upcDescription` | `string \| null` | No | `@IsOptional() @IsString()`; `trim`; vacío → `null`; si falta al crear → `null`; si falta al editar → se conserva. | `"Leche Entera 1L"` |
| `categoryCode` | `string` | **Sí** | `@IsString()`, `@Transform(trim + upper)`, `@IsNotEmpty()` con mensaje `categoryCode es obligatorio`. | `"LAC"` |
| `subCategoryCode` | `string` | **Sí** | `@IsString()`, `@Transform(trim + upper)`, `@IsNotEmpty()` con mensaje `subCategoryCode es obligatorio`. | `"LAC-LEC"` |
| `dateAdded` | `string \| null` | No | `@IsOptional()`, `@Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)`, `@IsISO8601({ strict: true, strictSeparator: true })`. | `"2026-12-03T10:00:00Z"` |
| `updatedDate` | `string \| null` | No | Igual que `dateAdded`. | `"2026-12-03T10:00:00Z"` |
| `addedBy` | `string \| null` | No | `@IsOptional() @IsString()`; vacío → `null`; si falta al crear → `null`; al editar → se conserva. | `"admin@prueba.local"` |
| `modifiedBy` | `string \| null` | No | Igual que `addedBy`. | `"admin@prueba.local"` |

**No se aceptan** `sourceId`, `subCategoryId`, `categoryId`, `id` ni `importRow`. Con `whitelist: true` se descartan silenciosamente (o se ignoran explícitamente en el mapper).

### 4.1 Validación de fechas

`@IsISO8601()` por defecto **no** rechaza fechas inexistentes: en `validator@13.15.22`, `strict` es `false` por defecto y solo con `strict: true` se ejecuta `isValidDate` (verificado en `node_modules/validator/lib/isISO8601.js`, líneas 42–47). Por eso se usa `{ strict: true, strictSeparator: true }` **y** el `@Matches` exacto:

- `2026-02-30T10:00:00Z` → 400.
- `2026-02-28T10:00:00Z` → válido.
- `2026-02-28T10:00:00.000Z` → 400 (no admite milisegundos).
- `2026-02-28T10:00:00+00:00` → 400 (exige `Z`).
- `15/03/2026 10:00` → 400.

En el service: `new Date(dto.dateAdded)` solo después de la validación; `DateTime?` con `@db.Timestamptz(6)`.

### 4.2 Política de auditoría

| Caso | Crear | Editar |
|---|---|---|
| Campo ausente | `null` | Se conserva el valor actual |
| Campo `null` | `null` | `null` |
| Campo con valor | Se guarda tal cual | Se guarda tal cual |
| `sourceId` | `null` | Se conserva |
| `token` | Se ignora | Se ignora |

No se usa `@updatedAt`, `@default(now())` ni el usuario del token.

---

## 5. `RolesGuard` y orden de evaluación

### 5.1 Decorador

`api/src/common/decorators/roles.decorator.ts`

```ts
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

### 5.2 Guard

`api/src/common/guards/roles.guard.ts`

```ts
const required = reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
  context.getHandler(),
  context.getClass(),
]);

if (!required?.length) return true;          // sin @Roles: cualquier autenticado
const user = request.user;
if (!user) throw new UnauthorizedException('Token no proporcionado');
if (!required.includes(user.role)) {
  throw new ForbiddenException('No tienes permiso para realizar esta acción');
}
return true;
```

- Lee el rol de `req.user.role`, que puso `JwtAuthGuard`.
- **Sin `@Roles()` deja pasar** a cualquier usuario autenticado: así los GET de lectura siguen disponibles para admin y manager.
- No consulta la BD.
- 403 con mensaje propio (no el `"Forbidden resource"` por defecto).

### 5.3 Registro y orden

En `api/src/auth/auth.module.ts`, dentro de `providers`, **después** del guard JWT existente:

```ts
{ provide: APP_GUARD, useClass: JwtAuthGuard },
{ provide: APP_GUARD, useClass: RolesGuard },
```

Verificado en Nest 12 instalado:

- `ApplicationConfig.addGlobalGuard` hace `push` en orden (`application-config.js`, líneas 70–75).
- `Scanner` registra cada `APP_GUARD` en orden de providers (`scanner.js`, línea 465).
- `ContextCreator.createContext` concatena **globales → clase → método** (`context-creator.js`, líneas 5–15).
- `RouterExecutionContext` ejecuta `fnCanActivate` **antes** de `fnApplyPipes` (`router-execution-context.js`, líneas 94–97).

Por eso: `JwtAuthGuard` primero (valida y setea `req.user`), `RolesGuard` segundo (decide por rol), y ambos antes del `ValidationPipe`.

> No registrar `RolesGuard` en otro módulo: el orden entre módulos no es una garantía de diseño. Mantener ambos en `AuthModule` en ese orden.

### 5.4 Flujo de evaluación

```text
POST/PUT/GET-delete
  │
  ├─ CORS
  ├─ Body parser (JSON malformado → 400 antes de guards; excepción aceptada)
  │
  ├─ JwtAuthGuard (APP_GUARD #1)
  │    ├─ ¿@Public()? → sí: continuar
  │    ├─ X-Jwt-Secret ausente → 401
  │    ├─ token: Authorization Bearer o body.token → si no → 401
  │    ├─ verifica HS256 y payload → si no → 401
  │    └─ req.user = { id, username, role }
  │
  ├─ RolesGuard (APP_GUARD #2)
  │    ├─ ¿@Roles()? → no: continuar
  │    ├─ req.user.role ∈ roles → continuar
  │    └─ si no → 403 "No tienes permiso para realizar esta acción"
  │
  ├─ ValidationPipe
  │    ├─ campos obligatorios/formato → 400
  │    └─ whitelist: elimina campos no declarados; token declarado se conserva pero se ignora
  │
  ├─ Controller → Service
  │    ├─ crear: resolver categoría/subcategoría → 400; UPC duplicado → 409; create → P2002 → 409
  │    ├─ editar: producto inexistente → 404; resolver → 400; UPC de otro → 409; P2025 → 404
  │    └─ eliminar: delete → P2025 → 404
  │
  └─ Serializador → 201/200
```

### 5.5 Por qué 403 gana a 400 y 404

- Un manager con body inválido: `JwtAuthGuard` autentica, `RolesGuard` ve `manager` y lanza 403 **antes** del `ValidationPipe`; nunca se valida el body.
- Un manager con `id` inexistente: el 403 ocurre antes de que el service consulte la BD; nunca se llega al 404.
- Un manager borrando por GET: `@Roles('admin')` en el handler produce 403 aunque el método sea GET.
- **Matiz:** un JSON sintácticamente malformado lo rechaza el body parser (400) antes de los guards. La garantía “403 antes que 400” aplica a errores de validación del DTO, no a JSON inválido. Se documenta.

---

## 6. Servicio de productos

Se amplía `ProductsService` del plan 05. Se reutilizan `productSelect` y `serializeProduct`. Si `productSelect` es privado, se exporta para usarlo en `create`/`update` con `select`.

### 6.1 Crear

1. Normalizar `categoryCode` y `subCategoryCode` (`trim().toUpperCase()`).
2. `category.findUnique({ where: { code } })`; si no existe → 400 `La categoría <code> no existe`.
3. `subCategory.findUnique({ where: { code }, include: { category: true } })`; si no existe → 400 `La subcategoría <code> no existe`.
4. Si `sub.category.code !== categoryCode` → 400 `La subcategoría <code> no pertenece a la categoría <code>`.
5. `const upcCode = BigInt(dto.upcCode.trim())`.
6. `product.findUnique({ where: { upcCode } })`; si existe → 409 `El upcCode <code> ya existe`.
7. `product.create({ data: { upcCode, upcDescription, subCategoryId: sub.id, dateAdded, updatedDate, addedBy, modifiedBy }, select: productSelect })`.
8. Capturar `P2002` → 409 (concurrencia).
9. `serializeProduct(created)`.

`sourceId` no se incluye → `null`.

### 6.2 Editar

1. `product.findUnique({ where: { id } })`; si no existe → 404 `Producto <id> no encontrado`.
2. Normalizar y resolver categoría/subcategoría igual que en crear.
3. `const upcCode = BigInt(dto.upcCode.trim())`.
4. Si `upcCode !== existing.upcCode`, `product.findUnique({ where: { upcCode } })`; si existe → 409.
5. `product.update({ where: { id }, data: { upcCode, ...camposPresentes }, select: productSelect })`.
6. Capturar `P2025` → 404; `P2002` → 409 (concurrencia).
7. `serializeProduct(updated)`.

`data` se construye explícitamente: `upcCode`, `subCategoryId`, y solo los campos de auditoría/descripción que llegaron (`!== undefined`). `sourceId` nunca se toca.

### 6.3 Eliminar

1. `product.delete({ where: { id }, select: { id: true } })`.
2. Capturar `P2025` → 404 `Producto <id> no encontrado`.
3. Devolver `{ message: \`Producto ${id} eliminado\`, deletedId: id }`.

El `SetNull` de `csv_import_rows.product_id` lo aplica PostgreSQL en la misma sentencia; no hace falta actualizar staging manualmente.

### 6.4 Transacciones

No se usan. Cada operación es una sola escritura; las pre-consultas son asesoramiento para mensajes claros. La integridad la garantizan:

- `products.upc_code` único (`P2002`).
- FK `products.sub_category_id` (`Restrict`).
- `csv_import_rows.product_id` (`SetNull`).

### 6.5 Mapeo de errores Prisma

Verificado con Prisma 7.10.1 instalado:

- `Prisma.PrismaClientKnownRequestError` está re-exportado en `api/src/generated/prisma/internal/prismaNamespace.ts` (líneas 32–33) y `Prisma` se exporta en `client.ts` (línea 42).
- `P2002` = violación de unicidad; `P2025` = registro requerido no encontrado (runtime de Prisma).
- `ProductCreateInput.upcCode` y `ProductUpdateInput.upcCode` aceptan `bigint`.

Helper corto:

```ts
private mapKnownError(error: unknown, ctx: { upcCode?: string; id?: number }): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') throw new ConflictException(`El upcCode ${ctx.upcCode} ya existe`);
    if (error.code === 'P2025') throw new NotFoundException(`Producto ${ctx.id} no encontrado`);
  }
  throw error;
}
```

Cualquier otro error se relanza; el filtro global devuelve 500 con el mensaje técnico completo.

### 6.6 Serialización

- Única frontera de salida: `serializeProduct` del plan 05.
- Nunca se devuelve la entidad Prisma ni un `bigint`.
- El `token` no forma parte de `ProductResponse`; no puede filtrarse.
- `upcCode` se reconstruye con `padStart(12, '0')`.
- Fechas con `toISOString()` sin milisegundos.

---

## 7. Tabla de casos de error

| Situación | Código | Mensaje |
|---|---:|---|
| Falta `upcCode` | 400 | `upcCode es obligatorio` |
| `upcCode` no tiene 12 dígitos / letras / notación científica / número JSON | 400 | `upcCode debe tener exactamente 12 dígitos` |
| Falta `categoryCode` | 400 | `categoryCode es obligatorio` |
| Falta `subCategoryCode` | 400 | `subCategoryCode es obligatorio` |
| Categoría inexistente | 400 | `La categoría <code> no existe` |
| Subcategoría inexistente | 400 | `La subcategoría <code> no existe` |
| Subcategoría de otra categoría | 400 | `La subcategoría <code> no pertenece a la categoría <code>` |
| `upcCode` duplicado (pre-chequeo o P2002) | 409 | `El upcCode <code> ya existe` |
| Producto inexistente al editar/eliminar (P2025) | 404 | `Producto <id> no encontrado` |
| `:id` no entero | 400 | `Validation failed (numeric string is expected)` |
| Fecha inválida / inexistente / formato distinto | 400 | `dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ y ser una fecha válida` |
| Falta `X-Jwt-Secret` | 401 | `Falta el header X-Jwt-Secret` |
| Sin token | 401 | `Token no proporcionado` |
| Token mal formado | 401 | `Token mal formado` |
| Token inválido / firma / alg | 401 | `Token inválido` |
| Manager intenta crear/editar/eliminar | 403 | `No tienes permiso para realizar esta acción` |
| Manager con body inválido o id inexistente | 403 | Igual (el guard corre antes) |
| Error inesperado (BD caída, etc.) | 500 | Mensaje técnico + `details` con `name`, `message`, `stack` |

---

## 8. Pasos (cada uno es un commit independiente)

### Paso 0 — Verificar prerrequisito del plan 05 (sin commit)

- **Qué:** confirmar que existen `ProductsModule`, `ProductsController`, `ProductsService`, `GET /products` y `GET /products/:id`, y que `productSelect`/`serializeProduct` están disponibles.
- **Archivos:** ninguno de este plan.
- **Verificación:** `npm run build`; `curl` del punto 1.
- **Si falta:** detenerse y ejecutar el plan 05 (pasos 4–5). No continuar.

---

### Paso 1 — `RolesGuard` y `@Roles`

- **Qué:** crear el decorador y el guard; registrarlo como segundo `APP_GUARD` después de `JwtAuthGuard`.
- **Archivos:**
  - `api/src/common/decorators/roles.decorator.ts`
  - `api/src/common/guards/roles.guard.ts`
  - `api/src/auth/auth.module.ts`
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

Con la API arriba, comprobar que los GET de lectura siguen funcionando para admin y manager (sin `@Roles`, el guard deja pasar):

```bash
curl -s "$BASE/products" "${AUTH_ADMIN[@]}" | jq 'length'    # 112
curl -s "$BASE/products" "${AUTH_MANAGER[@]}" | jq 'length'  # 112
```

> El 403 se prueba de verdad en los pasos 3–5, cuando existan las rutas de escritura. Este paso no debe romper ningún GET.

- **Commit:** `feat(auth): agregar RolesGuard y decorador @Roles`

---

### Paso 2 — DTOs de escritura

- **Qué:** crear el DTO base y los DTOs de crear/editar con todas las validaciones, transformaciones y mensajes en español.
- **Archivos:**
  - `api/src/products/dto/product-write.dto.ts`
  - `api/src/products/dto/create-product.dto.ts`
  - `api/src/products/dto/update-product.dto.ts`
- **Diseño:** `CreateProductDto extends ProductWriteDto {}` y `UpdateProductDto extends ProductWriteDto {}`. No se usa `PartialType`, porque `PUT` exige los mismos campos obligatorios. `token` se declara opcional y se ignora.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

- **Commit:** `feat(products): agregar DTOs de escritura con validación`

---

### Paso 3 — `POST /products`

- **Qué:** añadir la ruta con `@Post()`, `@Roles('admin')`, `@Body() CreateProductDto`; implementar `ProductsService.create` con resolución de categoría/subcategoría, conversión a `BigInt`, pre-chequeo de unicidad, `create`, `P2002` → 409 y serialización.
- **Archivos:**
  - `api/src/products/products.controller.ts`
  - `api/src/products/products.service.ts`
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

```bash
# crear correcto (201)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999991",upcDescription:"Producto de prueba",categoryCode:"LAC",subCategoryCode:"LAC-LEC",dateAdded:"2026-12-03T10:00:00Z",updatedDate:"2026-12-03T10:00:00Z",addedBy:"admin@prueba.local",modifiedBy:"admin@prueba.local"}')"

# falta categoryCode (400)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999992",subCategoryCode:"LAC-LEC"}')"

# UPC duplicado (409)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999991",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# subcategoría incoherente (400)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999993",categoryCode:"BEB",subCategoryCode:"LAC-LEC"}')"

# UPC inválido (400)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"4.24E+11",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# fecha inexistente (400)
curl -i -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999994",categoryCode:"LAC",subCategoryCode:"LAC-LEC",dateAdded:"2026-02-30T10:00:00Z"}')"

# sin token (401)
curl -i -s -X POST "$BASE/products" -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d '{"upcCode":"999999999995","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}'

# manager intenta crear (403)
curl -i -s -X POST "$BASE/products" -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$MANAGER_TOKEN" '{token:$t,upcCode:"999999999996",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# manager con body inválido (403, no 400)
curl -i -s -X POST "$BASE/products" -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$MANAGER_TOKEN" '{token:$t,upcCode:"1"}')"
```

- **Commit:** `feat(products): crear producto con UPC único`

---

### Paso 4 — `PUT /products/:id`

- **Qué:** añadir `@Put(':id')`, `@Roles('admin')`, `ParseIntPipe`, `@Body() UpdateProductDto`; implementar `update` con 404, resolución de categoría/subcategoría, unicidad excluyendo el propio id, `P2002`/`P2025` y serialización.
- **Archivos:**
  - `api/src/products/products.controller.ts`
  - `api/src/products/products.service.ts`
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

```bash
# editar correcto (200)
curl -i -s -X PUT "$BASE/products/113" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999991",upcDescription:"Editado",categoryCode:"LAC",subCategoryCode:"LAC-QUE"}')"

# id inexistente (404)
curl -i -s -X PUT "$BASE/products/999999" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999997",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# conservar el propio UPC (200)
curl -i -s -X PUT "$BASE/products/113" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999991",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# UPC de otro producto (409): usar un UPC existente del CSV
curl -i -s -X PUT "$BASE/products/113" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"778100434956",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# manager edita (403)
curl -i -s -X PUT "$BASE/products/113" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$MANAGER_TOKEN" '{token:$t,upcCode:"999999999991",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"

# manager con id inexistente (403, no 404)
curl -i -s -X PUT "$BASE/products/999999" \
  -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$MANAGER_TOKEN" '{token:$t,upcCode:"999999999991",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')"
```

- **Commit:** `feat(products): actualizar producto y validar unicidad`

---

### Paso 5 — `GET /products/:id/delete`

- **Qué:** añadir `@Get(':id/delete')` **antes** de `@Get(':id')`, con `@Roles('admin')`, `ParseIntPipe` y `ProductsService.remove` con `P2025` → 404 y respuesta `{ message, deletedId }`.
- **Archivos:**
  - `api/src/products/products.controller.ts`
  - `api/src/products/products.service.ts`
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

```bash
# eliminar correcto (200)
curl -i -s "$BASE/products/113/delete" \
  -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $ADMIN_TOKEN"

# segunda vez (404)
curl -i -s "$BASE/products/113/delete" \
  -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $ADMIN_TOKEN"

# manager borra por GET (403)
curl -i -s "$BASE/products/1/delete" \
  -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $MANAGER_TOKEN"

# :id no entero (400)
curl -i -s "$BASE/products/abc/delete" \
  -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $ADMIN_TOKEN"

# efecto SetNull en staging (si se borra un producto del CSV)
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -c \
  "select row_number, source_id, product_id from csv_import_rows where source_id = 1;"
# product_id debe ser NULL; luego npm run load:csv lo restaura
```

- **Commit:** `feat(products): eliminar producto por GET con rol admin`

---

### Paso 6 — README y verificación final

- **Qué:** documentar los 3 endpoints, el contrato, el orden de guards, los supuestos y la verificación de error inesperado. Actualizar “Estado actual”.
- **Archivos:** `README.md` (y, si hacía falta, exportar `productSelect` en `products.service.ts`, que pertenece al plan 05).
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test
```

```bash
# conteos antes/después
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc "select count(*) from products;"   # 112
# crear uno desechable, verificar 113, borrarlo, verificar 112

# token no aparece en la respuesta ni en la BD
curl -s -X POST "$BASE/products" -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$ADMIN_TOKEN" '{token:$t,upcCode:"999999999998",categoryCode:"LAC",subCategoryCode:"LAC-LEC"}')" \
  | jq 'has("token")'   # false
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -c "\d products"  # no hay columna token

# error inesperado: 500 con mensaje técnico y details
docker compose stop db
curl -i -s "$BASE/products" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $ADMIN_TOKEN"
docker compose start db
```

- **Commit:** `docs: documentar escritura de productos y supuestos`

---

## 9. Verificación completa con curl

Requisitos: `docker compose up -d db`, `npm run prisma:deploy`, `npm run load:csv`, `npm run dev`.

```bash
BASE=http://localhost:3000
SECRET='cambia-este-secreto'

ADMIN_TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)

MANAGER_TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=manager@prueba.local' \
  --data-urlencode 'password=Manager123!' \
  -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)

AUTH_ADMIN=(-H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $ADMIN_TOKEN")
AUTH_MANAGER=(-H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $MANAGER_TOKEN")
```

Checklist:

| # | Caso | Resultado esperado |
|---|---|---|
| 1 | Crear con admin | 201 y producto serializado |
| 2 | Faltan campos obligatorios | 400 indicando el campo |
| 3 | UPC duplicado | 409 |
| 4 | Subcategoría de otra categoría | 400 |
| 5 | UPC con formato inválido | 400 |
| 6 | Token faltante/inválido en body | 401 |
| 7 | Manager crea | 403 |
| 8 | Manager edita | 403 |
| 9 | Manager elimina por GET | 403 |
| 10 | Manager con body inválido | 403 (no 400) |
| 11 | Manager con id inexistente | 403 (no 404) |
| 12 | Editar correcto | 200 |
| 13 | Editar id inexistente | 404 |
| 14 | Editar conservando el propio UPC | 200 |
| 15 | Editar con UPC de otro | 409 |
| 16 | Eliminar correcto | 200 `{ message, deletedId }` |
| 17 | Eliminar dos veces | 404 |
| 18 | `token` ausente de respuesta y BD | `has("token") == false`; sin columna |
| 19 | Conteos antes/después | 112 → 113 → 112 |
| 20 | Error inesperado | 500 con `message` técnico y `details` |

---

## 10. Supuestos para copiar al README

- `UpcCode` se recibe como string de 12 dígitos y se guarda como `BigInt`; se devuelve con ceros a la izquierda. Un número JSON se rechaza para no perder precisión/ceros.
- `upcCode`, `categoryCode` y `subCategoryCode` son obligatorios al crear **y** al editar. La edición es `PUT` con reemplazo de los campos de negocio.
- Se permite cambiar el `upcCode`; se valida que no exista en otro producto.
- El UPC duplicado devuelve **409**; una subcategoría que no pertenece a la categoría devuelve **400**.
- Crear devuelve **201**; editar **200**; eliminar **200** con `{ message, deletedId }`.
- El borrado es `GET /products/:id/delete` (requisito del enunciado); el token va en `Authorization: Bearer`. Es un GET con efecto secundario: el Front debe usar un botón/fetch con confirmación, no un `<Link>` que pueda prefetchearse.
- `upcDescription` es opcional/nullable.
- Los campos de auditoría se guardan tal como llegan; **no** se usa `now()` ni el usuario del token. Si faltan al crear se guardan `null`; si faltan al editar se conserva el valor existente. Esto ajusta el fallback del plan 02 §6 solo para el CRUD; el importador no cambia.
- Las fechas deben ser UTC ISO 8601 exactas `YYYY-MM-DDTHH:mm:ssZ`; una fecha inexistente como `2026-02-30` devuelve 400.
- `sourceId` no es escribible: al crear es `null`; al editar se conserva. Es trazabilidad del CSV.
- `id` solo se toma de la ruta; un `id` en el body se ignora.
- `token` se declara opcional en el DTO para que `whitelist` no lo elimine, pero **nunca** se mapea a Prisma ni se devuelve.
- El `RolesGuard` se registra como segundo `APP_GUARD`, después de `JwtAuthGuard`; así el 403 por rol ocurre antes del 400 de validación y del 404 de recurso.
- Sin `@Roles()`, cualquier usuario autenticado pasa: los GET de lectura siguen disponibles para admin y manager.
- `GET /products/:id/delete` lleva `@Roles('admin')` aunque sea GET.
- Un JSON sintácticamente malformado devuelve 400 del body parser antes de los guards; la garantía 403-antes-que-400 aplica a body válido con campos inválidos.
- Errores inesperados devuelven 500 con el mensaje técnico completo y `details` (incluido `stack`). Es un requisito intencional del cliente y un riesgo de seguridad consciente.
- La carga del CSV identifica productos por `upcCode`: una recarga **sobrescribe** ediciones manuales y **recrea** productos borrados. Se acepta y se documenta; preservar cambios manuales requeriría cambiar el plan 03.
- Al borrar un producto del CSV, `csv_import_rows.product_id` queda `NULL` por `ON DELETE SET NULL`; la fila de staging se conserva.
- No se implementa borrado lógico, papelera ni restauración.
- El CRUD de categorías/subcategorías sigue fuera de alcance.

---

## 11. Riesgos y trampas

1. **Orden de guards:** si `RolesGuard` se registra antes que `JwtAuthGuard`, `req.user` no existe. Mantener ambos en `AuthModule`, JWT primero.
2. **Global vs. ruta:** ambos son `APP_GUARD` globales; se ejecutan antes de los guards de controlador y del `ValidationPipe`.
3. **`GET /:id/delete`:** declararlo antes de `GET /:id`. Aunque no chocan por número de segmentos, deja la intención explícita.
4. **`token`:** declararlo en el DTO no lo persiste; el mapper explícito es la garantía. Nunca hacer `data: { ...dto }`.
5. **BigInt:** convertir solo en el service; nunca devolver la entidad Prisma. El serializador es la única salida.
6. **Fechas:** `@IsISO8601()` por defecto no valida calendario; usar `{ strict: true, strictSeparator: true }` + regex exacta.
7. **PUT y auditoría:** omitir auditoría al editar la conserva; es una excepción deliberada a la semántica PUT estricta para no borrar datos que el Front puede no reenviar.
8. **Unicidad:** pre-chequeo para mensaje claro + `P2002` para concurrencia. En editar, excluir el propio `id`.
9. **`P2025`:** `update`/`delete` de un id inexistente. Mapear a 404.
10. **SetNull:** el borrado de un producto del CSV deja staging sin `product_id`; no borrar la fila de staging.
11. **Recarga:** sobrescribe/recrea; documentado.
12. **JSON malformado:** 400 antes de guards; documentado.
13. **`sourceId`:** ignorarlo en el body; no permitir que el Front lo falsifique.
14. **`upcDescription` vacía:** normalizar a `null` para no mezclar `""` y `NULL`.
15. **`:id` negativo:** `ParseIntPipe` lo acepta y termina en 404; no es un problema de contrato.

---

## 12. Fuera de alcance

- Front Next.js y pantallas de crear/editar/eliminar.
- CRUD de categorías/subcategorías.
- Cambios al importador del CSV o al modelo Prisma.
- Borrado lógico, restauración o auditoría de cambios.
- Paginación, filtros o búsqueda.
- Pruebas HU-E1 (solo se deja el diseño testeable).
- `POST /load`.

---

## 13. Verificación de documentación (versiones instaladas)

La red/Context7 no estuvo disponible; se verificó contra los paquetes instalados, que son la fuente exacta para estas versiones:

- **Nest 12:** `application-config.js` (70–75) `addGlobalGuard` usa `push`; `scanner.js` (465) registra `APP_GUARD`; `context-creator.js` (5–15) concatena global → clase → método; `router-execution-context.js` (94–97) ejecuta guards antes de pipes.
- **Prisma 7.10.1:** `client.ts` (21, 42) exporta `Prisma`; `internal/prismaNamespace.ts` (32–33) re-exporta `PrismaClientKnownRequestError`; `@prisma/client-runtime-utils` declara `code`, `meta`, `clientVersion`; el runtime mapea `P2002` y `P2025`; `ProductCreateInput.upcCode` acepta `bigint | number`.
- **class-validator 0.15.1 / validator 13.15.22:** `IsISO8601` delega en `validator/lib/isISO8601`; `strict` es `false` por defecto y solo con `strict: true` valida fechas reales; `strictSeparator` exige `T`.
- **Filtro global:** `all-exceptions.filter.ts` ya devuelve `details` con `name`, `message` y `stack` para errores no HTTP; no requiere cambios.
