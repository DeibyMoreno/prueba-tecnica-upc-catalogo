# Plan de endpoints de lectura — Catálogo UPC (NestJS + Prisma)

> **Alcance:** solo lectura de categorías, subcategorías y productos (`GET /categories`, `GET /categories/:categoryCode/subcategories`, `GET /products`, `GET /products/:id`). No incluye crear, editar ni eliminar, ni el control de roles.
> **Fecha:** 2026-12-03
> **Depende de:** `ia/planes/02-plan-modelo-datos.md`, `ia/planes/03-plan-carga-csv.md`, `ia/planes/04-plan-auth.md`
> **Spec:** `ia/planes/enunciado.md`, `ia/prompts/05-plan-catalogo-lectura.md`

**Goal:** exponer los cuatro endpoints de consulta con un contrato estable para el Front, protegidos por el guard global JWT existente, sin paginación y sin filtrar campos internos.

**Architecture:** módulos por funcionalidad `catalog/` (categorías y subcategorías) y `products/` (solo lectura en este plan), con flujo `Controller → Service → Prisma`. Un mapper puro en `common/serializers/` es la única frontera de salida del producto y se reutiliza en el plan 06.

**Tech Stack:** NestJS 12 ESM, Prisma 7.10.1, PostgreSQL 16, Vitest.

---

## 0. Regla de ejecución

1. Implementar **un solo paso** del plan.
2. **No hacer commit** hasta que el usuario confirme después de sus pruebas.
3. Mostrar archivos tocados y comandos de verificación.
4. Solo entonces ejecutar el commit de ese paso y continuar con el siguiente.
5. Cada paso debe dejar `npm run build`, `npm run lint` y `npm test` en verde.

---

## 1. Contexto verificado

- `api/src/main.ts` configura CORS abierto con `Authorization` y `X-Jwt-Secret`, y `ValidationPipe` con `whitelist: true`, `transform: true`, `forbidNonWhitelisted: false`.
- `api/src/common/filters/all-exceptions.filter.ts` devuelve `{ statusCode, error, message, timestamp, path, method, details }` y usa `request.path` (sin query string).
- `api/src/common/guards/jwt-auth.guard.ts` es un `APP_GUARD` global: exige `X-Jwt-Secret`, resuelve el token (`Authorization: Bearer` primero, `body.token` después) y valida HS256. No consulta la BD.
- `GET /auth/login` y `GET /` son `@Public()`; el resto queda protegido por defecto.
- `PrismaService` es global. El cliente generado está en `api/src/generated/prisma/`.
- Modelo existente: `Product` solo guarda `subCategoryId`; la categoría se deriva de `subCategory.category`. `Product.sourceId` es `Int?` **sin `@unique`** (el Id 50 se repite con UPC distinto).
- Tras la carga: **112 productos**, **5 categorías**, **17 subcategorías** y **120 filas** en `csv_import_rows` (8 rechazadas, no son productos).
- El proyecto usa Vitest (`npm test`), no Jest. Las pruebas unitarias viven junto al código como `*.spec.ts`.
- Nest 12 `ParseIntPipe` valida con la expresión `^-?\d+$`: rechaza `abc` y `1.5` con 400, y acepta negativos (que terminan en 404 por no existir).

---

## 2. Decisiones tomadas

| Tema | Decisión | Justificación |
|---|---|---|
| `id` público | `Product.id` (PK autoincremental) | `sourceId` no es único (Id 50) y no sirve como identificador de ruta para el CRUD del plan 06. |
| `sourceId` | Se expone como dato de solo lectura | Trazabilidad con el CSV; nunca se usa para rutas ni como clave. |
| `CsvImportRow` | No se expone | Es auditoría interna; el Front no la necesita. |
| `GET /categories` | `[{ code, name }]`, `name = code` | El CSV no trae nombre; `name` deja el contrato listo para un nombre real futuro. |
| Subcategorías | `[{ code, name }]`, `name = code`, orden por `code` | Misma forma que categorías; la categoría ya viene en la ruta. |
| Producto | Campos planos y mismos nombres que el formulario del plan 06 | Lectura y escritura comparten contrato: `categoryCode`, `subCategoryCode`, `upcDescription`. |
| Nulos | Se devuelve `null` explícito | Contrato estable: el Front siempre ve la misma forma. |
| `:id` no entero | `400` | Es un parámetro mal formado, no un recurso inexistente. |
| `:categoryCode` inexistente | `404` | El recurso de la ruta no existe. Comparación sin distinguir mayúsculas. |
| Orden | Productos por `id` asc; categorías/subcategorías por `code` asc | Determinista y estable para el Front. |
| Serialización | Mapper explícito puro en `common/` | Más claro y testeable que un interceptor; reutilizable por el plan 06. |
| Paginación | No se implementa | 112 productos y el Front necesita la lista completa para validar UPC duplicado. |
| Controladores | Uno por módulo | `CatalogController` (2 rutas), `ProductsController` (solo lectura ahora). |
| `@Public()` | Ninguna ruta nueva | Todas requieren token y secreto; el guard global ya las protege. |

---

## 3. Estructura de módulos

```text
api/src/
  catalog/
    catalog.module.ts
    catalog.controller.ts
    catalog.service.ts
    catalog.types.ts          # CategoryResponse, SubCategoryResponse
  products/
    products.module.ts
    products.controller.ts
    products.service.ts
  common/
    serializers/
      product.serializer.ts   # mapper + toUpcString + toIsoUtc
      product.serializer.spec.ts
```

- **Se crea ahora:** todo lo anterior y se importan `CatalogModule` y `ProductsModule` en `AppModule`.
- **Se difiere al plan 06:** escritura (`POST`, `PUT/PATCH`, `GET /:id/delete`), `RolesGuard`, `@Roles()` y DTOs de escritura. `ProductsModule` ya queda listo para añadirlos.

---

## 4. Contrato de endpoints

### Headers comunes

Todos los endpoints requieren:

```http
X-Jwt-Secret: <JWT_SECRET del Front>
Authorization: Bearer <accessToken>
```

Sin `X-Jwt-Secret`: `401 "Falta el header X-Jwt-Secret"`. Sin token: `401 "Token no proporcionado"`.
No hay control de rol en este plan: admin y manager pueden consultar.

### 4.1 `GET /categories`

**Request**

```bash
curl -s "$BASE/categories" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $TOKEN"
```

**200**

```json
[
  { "code": "BEB", "name": "BEB" },
  { "code": "LAC", "name": "LAC" },
  { "code": "LIM", "name": "LIM" },
  { "code": "PAN", "name": "PAN" },
  { "code": "SNK", "name": "SNK" }
]
```

**401** (sin token o secreto) con la forma del filtro global.

### 4.2 `GET /categories/:categoryCode/subcategories`

**Request**

```bash
curl -s "$BASE/categories/LAC/subcategories" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $TOKEN"
```

**200**

```json
[
  { "code": "LAC-LEC", "name": "LAC-LEC" },
  { "code": "LAC-QUE", "name": "LAC-QUE" },
  { "code": "LAC-YOG", "name": "LAC-YOG" }
]
```

- `lac`, `Lac` y ` LAC ` se normalizan y devuelven lo mismo.
- Código inexistente (`XXX`): **404**.

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Categoría XXX no encontrada",
  "timestamp": "2026-12-03T22:30:00.000Z",
  "path": "/categories/XXX/subcategories",
  "method": "GET",
  "details": {
    "message": "Categoría XXX no encontrada",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

> Nota: el `timestamp` del filtro global usa `toISOString()` con milisegundos. El requisito de “sin milisegundos” aplica a las fechas del catálogo, no al sobre de errores.

### 4.3 `GET /products`

**Request**

```bash
curl -s "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $TOKEN"
```

**200:** arreglo con **112 productos**, sin paginación ni envoltura. Ejemplo de un elemento:

```json
[
  {
    "id": 1,
    "upcCode": "778100434956",
    "upcDescription": "Leche Entera 1L",
    "categoryCode": "LAC",
    "subCategoryCode": "LAC-LEC",
    "dateAdded": "2026-01-15T14:30:00Z",
    "updatedDate": "2026-01-20T09:15:00Z",
    "addedBy": "acastro",
    "modifiedBy": "dhernandez",
    "sourceId": 1
  }
]
```

Los valores del ejemplo son ilustrativos; el contrato es la forma y los tipos.

### 4.4 `GET /products/:id`

**Request**

```bash
curl -s "$BASE/products/1" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $TOKEN"
```

**200:** un objeto con la misma forma que un elemento del listado.

**404** si el id no existe:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 999999 no encontrado",
  "timestamp": "2026-12-03T22:30:00.000Z",
  "path": "/products/999999",
  "method": "GET",
  "details": {
    "message": "Producto 999999 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

**400** si `:id` no es entero (`abc`, `1.5`):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed (numeric string is expected)",
  "timestamp": "2026-12-03T22:30:00.000Z",
  "path": "/products/abc",
  "method": "GET",
  "details": {
    "message": "Validation failed (numeric string is expected)",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

> El guard corre antes que el pipe: `/products/abc` sin token devuelve **401**, no 400.

---

## 5. Contrato del JSON de producto

Contrato compartido con el Front y con el plan 06 (crear/editar deben reutilizar el mismo mapper y los mismos nombres).

| Campo | Tipo | Ejemplo | Origen / regla |
|---|---|---|---|
| `id` | `number` | `1` | `Product.id` (PK). |
| `upcCode` | `string` | `"010433218194"` | `BigInt` → string de 12 dígitos con `padStart`. |
| `upcDescription` | `string \| null` | `"Leche Entera 1L"` | `Product.upcDescription`. |
| `categoryCode` | `string` | `"LAC"` | Derivado de `subCategory.category.code`. |
| `subCategoryCode` | `string` | `"LAC-LEC"` | `subCategory.code`. |
| `dateAdded` | `string \| null` | `"2026-01-15T14:30:00Z"` | UTC ISO 8601 sin milisegundos. |
| `updatedDate` | `string \| null` | `"2026-01-20T09:15:00Z"` | Ídem. |
| `addedBy` | `string \| null` | `"acastro"` | `Product.addedBy`. |
| `modifiedBy` | `string \| null` | `"dhernandez"` | `Product.modifiedBy`. |
| `sourceId` | `number \| null` | `1` | Id del CSV; **no único**, solo lectura. |

No se exponen `subCategoryId`, `category_id`, `importRow` ni columnas internas.

---

## 6. Diseño del serializador

Archivo: `api/src/common/serializers/product.serializer.ts`. Funciones puras, sin Nest ni Prisma en runtime; solo tipos estructurales.

```ts
toUpcString(value: bigint): string
// value.toString().padStart(12, '0')

toIsoUtc(value: Date | null): string | null
// null → null; Date → value.toISOString().replace(/\.\d{3}Z$/, 'Z')

serializeProduct(record: ProductRecord): ProductResponse
```

`ProductRecord` es una interfaz estructural con `subCategory: { code, category: { code } }`. `ProductResponse` es el contrato de la sección 5.

Reglas:

- **BigInt:** la única salida es `toUpcString`. El mapper nunca devuelve `bigint`. `010433218194` se guarda como `10433218194n` y se reconstruye con `padStart(12, '0')`.
- **Fechas:** `toISOString()` siempre es UTC; el regex elimina `.000` (o cualquier fracción de milisegundos). `timestamptz(6)` puede traer microsegundos, pero JS `Date` solo conserva milisegundos y el contrato exige segundos.
- **Nulos:** `upcDescription`, fechas y auditoría devuelven `null`; nunca se omite la clave.
- **`categoryCode`:** se deriva de `record.subCategory.category.code`, no de un campo inexistente en `Product`.
- **Por qué mapper explícito y no interceptor:** el interceptor serializa “lo que haya” y puede dejar escapar un `bigint` si alguien devuelve la entidad Prisma; el mapper obliga a construir un tipo de salida seguro y es testeable sin BD.
- **Garantía contra `Do not know how to serialize a BigInt`:** el mapper es el único límite de serialización, los controllers declaran retorno `ProductResponse`/`ProductResponse[]` y los services nunca devuelven entidades Prisma. No se parchea `BigInt.prototype.toJSON` como solución principal porque devolvería el número sin padding y ocultaría errores. Como verificación, un test hace `JSON.stringify(serializeProduct(...))` y comprueba que no lanza.
- **Testabilidad (HU-E1, sin planificar la suite):** al ser funciones puras con un objeto estructural, se pueden probar con Vitest (el repo ya usa Vitest) o Jest sin base de datos ni Nest. Este plan solo incluye un spec mínimo del serializador como verificación del paso.

---

## 7. Consultas Prisma

- **Listado de productos:** una consulta con `select` anidado, sin `include` de la entidad completa y sin N+1 manual:

```ts
const productSelect = {
  id: true,
  upcCode: true,
  upcDescription: true,
  sourceId: true,
  dateAdded: true,
  updatedDate: true,
  addedBy: true,
  modifiedBy: true,
  subCategory: {
    select: { code: true, category: { select: { code: true } } },
  },
} satisfies Prisma.ProductSelect;

prisma.product.findMany({ select: productSelect, orderBy: { id: 'asc' } });
```

- **Detalle:** `prisma.product.findUnique({ where: { id }, select: productSelect })`. Si devuelve `null`, `NotFoundException('Producto <id> no encontrado')`.
- **Categorías:** `prisma.category.findMany({ select: { code: true }, orderBy: { code: 'asc' } })`.
- **Subcategorías:** una sola consulta con `findFirst` y `mode: 'insensitive'`:

```ts
prisma.category.findFirst({
  where: { code: { equals: categoryCode.trim(), mode: 'insensitive' } },
  select: {
    subCategories: {
      select: { code: true },
      orderBy: { code: 'asc' },
    },
  },
});
```

Si devuelve `null`, `NotFoundException('Categoría <code> no encontrada')`. Con 5 categorías, `findFirst` es suficiente y no depende de que el loader haya normalizado mayúsculas.

- Se usa `select`, no `include`, para no traer `subCategoryId`, `importRow` ni columnas internas.
- No se filtra ningún campo interno en memoria; se excluye en la consulta.

---

## 8. Validación de parámetros

- `:id`: `@Param('id', ParseIntPipe) id: number`. El `ParseIntPipe` actual de Nest valida con `^-?\d+$`; rechaza `abc` y `1.5` con 400, y acepta negativos (que terminan en 404 por no existir). No hace falta un pipe propio.
- `:categoryCode`: llega como string; se hace `trim()` y la comparación es `mode: 'insensitive'`. Si no existe, 404. No se valida contra una lista en memoria.
- No hay query params en este plan.

---

## 9. Rendimiento

- 112 productos, 5 categorías y 17 subcategorías: no se necesita paginación.
- `GET /products` devuelve el arreglo completo porque el Front valida UPC duplicado antes de enviar el formulario.
- No se añaden parámetros de paginación ahora. Si el catálogo creciera, se añadiría `?page&limit` con una envoltura versionada o un endpoint nuevo; cambiar la forma del arreglo actual rompería el contrato del Front.
- Índices existentes suficientes: `products.pk`, `products.upc_code` único, `products.sub_category_id`, `categories.code` único, `subcategories.code` único y `subcategories.category_id`.

---

## 10. Guard global y roles

- Ninguna ruta de este plan lleva `@Public()`.
- El `JwtAuthGuard` global exige `X-Jwt-Secret` y token; admin y manager pasan porque aún no hay `RolesGuard`.
- En el plan 06, `RolesGuard`/`@Roles('admin')` se aplicará solo a escritura; los GET deben seguir permitidos para ambos roles.
- `GET /` sigue público, sin cambios.

---

## 11. Orden de rutas

En `ProductsController`:

```text
GET /products        → listado
GET /products/:id    → detalle (ParseIntPipe)
```

Cuando el plan 06 añada `GET /products/:id/delete`, declararlo **antes** de `GET /products/:id` por convención. Técnicamente no chocan porque tienen distinto número de segmentos, pero el orden deja la intención explícita.

---

## 12. Verificación con curl

Requisitos: `docker compose up -d db`, `npm run prisma:deploy`, `npm run load:csv`, `npm run dev`.

```bash
BASE=http://localhost:3000
SECRET='cambia-este-secreto'

TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)

AUTH=(-H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN")

# Categorías: 5
curl -s "$BASE/categories" "${AUTH[@]}" | jq 'length'

# Subcategorías LAC: 3
curl -s "$BASE/categories/LAC/subcategories" "${AUTH[@]}" | jq

# Código inexistente: 404
curl -i -s "$BASE/categories/XXX/subcategories" "${AUTH[@]}"

# Minúsculas: mismas 3 subcategorías
curl -s "$BASE/categories/lac/subcategories" "${AUTH[@]}" | jq 'length'

# Productos: 112
curl -s "$BASE/products" "${AUTH[@]}" | jq 'length'

# Producto con cero inicial
PID_ZERO=$(docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc \
  "select id from products where upc_code = 10433218194;")
curl -s "$BASE/products/$PID_ZERO" "${AUTH[@]}" | jq '.upcCode'
# esperado: "010433218194"

# Fecha sin milisegundos (Id 116)
PID_116=$(docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc \
  "select id from products where source_id = 116;")
curl -s "$BASE/products/$PID_116" "${AUTH[@]}" | jq '.dateAdded'
# esperado: "2026-03-15T10:00:00Z"

# Nulos (Id 111 descripción; Id 115 fecha)
PID_111=$(docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc \
  "select id from products where source_id = 111;")
curl -s "$BASE/products/$PID_111" "${AUTH[@]}" | jq '.upcDescription'
# esperado: null

PID_115=$(docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc \
  "select id from products where source_id = 115;")
curl -s "$BASE/products/$PID_115" "${AUTH[@]}" | jq '.dateAdded'
# esperado: null

# Detalle inexistente: 404
curl -i -s "$BASE/products/999999" "${AUTH[@]}"

# Id no entero: 400
curl -i -s "$BASE/products/abc" "${AUTH[@]}"

# Sin token: 401 "Token no proporcionado"
curl -i -s "$BASE/products" -H "X-Jwt-Secret: $SECRET"

# Sin secreto: 401 "Falta el header X-Jwt-Secret"
curl -i -s "$BASE/products" -H "Authorization: Bearer $TOKEN"
```

---

## 13. Conteos esperados

| Consulta | Resultado |
|---|---:|
| `GET /categories` | **5** |
| `GET /categories/BEB/subcategories` | **4** |
| `GET /categories/LAC/subcategories` | **3** |
| `GET /categories/LIM/subcategories` | **3** |
| `GET /categories/PAN/subcategories` | **3** |
| `GET /categories/SNK/subcategories` | **4** |
| `GET /products` | **112** |

Productos por categoría: **BEB 38, LAC 28, LIM 14, PAN 13, SNK 19**. Total 112.

Los 8 registros rechazados del CSV siguen solo en `csv_import_rows`; no aparecen en `GET /products`.

---

## 14. Pasos (cada uno es un commit independiente)

> Regla: implementar un paso, verificar (build, lint, tests y curl cuando aplique) y no hacer commit hasta confirmación. Cada paso deja el proyecto funcionando.

### Paso 0 — Documentar el plan

- **Qué:** crear `ia/planes/05-plan-catalogo-lectura.md` con este contenido.
- **Archivos:** `ia/planes/05-plan-catalogo-lectura.md`.
- **Verificación:** el archivo existe y contiene decisiones, contrato, pasos y conteos.
- **Commit:** `docs(ia): agregar plan de lectura del catálogo`

### Paso 1 — Serializador de producto

- **Qué:** crear `toUpcString`, `toIsoUtc`, `serializeProduct`, `ProductResponse` y `ProductRecord`.
- **Archivos:** `api/src/common/serializers/product.serializer.ts`, `api/src/common/serializers/product.serializer.spec.ts`.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npx vitest run src/common/serializers/product.serializer.spec.ts
```

El spec mínimo comprueba: `10433218194n → "010433218194"`, `863794026546n → "863794026546"`, fecha sin `.000Z`, nulos preservados, `categoryCode` derivado y `JSON.stringify` sin excepción.

- **Commit:** `feat(catalog): agregar serializador de productos`

### Paso 2 — Módulo de catálogo y `GET /categories`

- **Qué:** crear `CatalogModule`, `CatalogController`, `CatalogService`, tipos de respuesta; importar el módulo en `AppModule`.
- **Archivos:** `api/src/catalog/catalog.module.ts`, `catalog.controller.ts`, `catalog.service.ts`, `catalog.types.ts`, `api/src/app.module.ts`.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test

# con la API corriendo y el token del punto 12
curl -s "$BASE/categories" "${AUTH[@]}" | jq
curl -s "$BASE/categories" "${AUTH[@]}" | jq 'length'   # 5
```

- **Commit:** `feat(catalog): agregar listado de categorías`

### Paso 3 — `GET /categories/:categoryCode/subcategories`

- **Qué:** añadir la ruta y el método de servicio con comparación insensible a mayúsculas y 404 si la categoría no existe.
- **Archivos:** `api/src/catalog/catalog.controller.ts`, `catalog.service.ts`.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test

curl -s "$BASE/categories/LAC/subcategories" "${AUTH[@]}" | jq 'length'  # 3
curl -s "$BASE/categories/lac/subcategories" "${AUTH[@]}" | jq 'length'  # 3
curl -i -s "$BASE/categories/XXX/subcategories" "${AUTH[@]}"             # 404
```

- **Commit:** `feat(catalog): agregar subcategorías por categoría`

### Paso 4 — Módulo de productos y `GET /products`

- **Qué:** crear `ProductsModule`, `ProductsController`, `ProductsService` con `productSelect`, `findMany`, `orderBy id asc` y `serializeProduct`; importar en `AppModule`.
- **Archivos:** `api/src/products/products.module.ts`, `products.controller.ts`, `products.service.ts`, `api/src/app.module.ts`.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test

curl -s "$BASE/products" "${AUTH[@]}" | jq 'length'               # 112
curl -s "$BASE/products" "${AUTH[@]}" | jq '.[0].upcCode'         # string, no número
curl -s "$BASE/products" "${AUTH[@]}" | jq '.[0].categoryCode'    # código, no objeto
```

- **Commit:** `feat(products): agregar listado de productos`

### Paso 5 — `GET /products/:id`

- **Qué:** añadir la ruta con `ParseIntPipe` y el detalle con `findUnique`; 404 si no existe.
- **Archivos:** `api/src/products/products.controller.ts`, `products.service.ts`.
- **Verificación:**

```bash
cd api
npm run build
npm run lint
npm test

# usar PID_ZERO del punto 12
curl -s "$BASE/products/$PID_ZERO" "${AUTH[@]}" | jq '.upcCode'   # "010433218194"
curl -i -s "$BASE/products/999999" "${AUTH[@]}"                   # 404
curl -i -s "$BASE/products/abc" "${AUTH[@]}"                      # 400
```

- **Commit:** `feat(products): agregar detalle de producto`

### Paso 6 — README

- **Qué:** documentar los cuatro endpoints, headers, ejemplos curl, conteos (5/17/112), contrato del producto y supuestos de la sección 16.
- **Archivos:** `README.md`.
- **Verificación:** revisar que los ejemplos funcionan y que `npm test` sigue en verde.
- **Commit:** `docs: documentar endpoints de catálogo y productos`

---

## 15. Riesgos y trampas

1. **BigInt:** `JSON.stringify(1n)` lanza `TypeError`. Se evita porque el mapper convierte siempre a string y los controllers nunca devuelven la entidad Prisma. El test de `JSON.stringify` lo verifica.
2. **Milisegundos:** `Date.toISOString()` produce `.000Z`. El regex `\.\d{3}Z$` lo elimina. No usar `toISOString()` directo en la respuesta.
3. **`id` frente a `sourceId`:** `sourceId` se repite (Id 50) y no es clave. Las rutas usan `Product.id`; `sourceId` solo se muestra.
4. **Orden de rutas:** `GET /products/:id` y `GET /products/:id/delete` no chocan por número de segmentos, pero el plan 06 debe declarar la más específica primero.
5. **`ParseIntPipe`:** acepta negativos; terminan en 404. Rechaza `abc` y `1.5` con 400. El guard corre antes: sin token, 401 gana al 400.
6. **Nulos:** se devuelven como `null`, no se omiten. El Front debe manejar `upcDescription`, fechas y auditoría nulas.
7. **Mayúsculas:** la comparación de categoría usa `mode: 'insensitive'`; no depender de que el cliente envíe mayúsculas.
8. **Categoría inexistente:** 404 con mensaje claro; no lista vacía, para que el Front distinga “categoría inválida” de “sin subcategorías”.
9. **Sin paginación:** el Front necesita los 112; no envolver en `{ data, total }` ni añadir `?page` ahora.
10. **`CsvImportRow`:** no se expone; los 8 rechazados no son productos.
11. **`name = code`:** es un placeholder; si se añade un nombre real, el contrato ya tiene el campo.
12. **`select` frente a `include`:** `include` trae todos los escalares de la relación, incluidos internos. `select` explícito evita fugas.
13. **Guard global:** cualquier ruta nueva sin `@Public()` queda protegida; es lo deseado. No marcar estos GET como públicos.
14. **Fechas nulas en PostgreSQL:** `Timestamptz(6)` devuelve `Date` o `null`; el mapper debe aceptar ambos.

---

## 16. Puntos para la defensa técnica

- ¿Por qué `id` es la PK y no `sourceId`? ¿Qué pasa con el Id 50?
- ¿Por qué se expone `sourceId` pero no `CsvImportRow`?
- ¿Por qué campos planos y no objetos anidados? ¿Cómo se comparte el contrato con el plan 06?
- ¿Por qué `name = code`? ¿Qué cambia si mañana hay nombre real?
- ¿Por qué `null` y no omitir claves?
- ¿Por qué 400 para `:id` no entero y 404 para id inexistente?
- ¿Por qué 404 para categoría inexistente y no lista vacía?
- ¿Cómo se compara la categoría sin distinguir mayúsculas?
- ¿Por qué un mapper explícito y no un interceptor?
- ¿Cómo se evita exactamente el error de BigInt? ¿Qué pasa si se devuelve la entidad Prisma?
- ¿Cómo se eliminan los milisegundos de las fechas?
- ¿Por qué no hay paginación? ¿Cómo se añadiría sin romper el contrato?
- ¿Cómo se evita el N+1? ¿Qué diferencia hay entre `select` e `include`?
- ¿Por qué los GET no llevan `@Roles`? ¿Cómo encajará el `RolesGuard` en el plan 06?
- ¿Qué pasa si se llama `/products/abc` sin token?
- ¿Cómo se prueba el serializador sin base de datos?

---

## 17. Supuestos para copiar al README

- El `id` de producto es la PK interna; `sourceId` es el Id del CSV, no único, y solo se muestra como trazabilidad.
- `GET /products` devuelve los 112 productos del catálogo, sin paginación, para que el Front valide UPC duplicado.
- `upcCode` se devuelve como string de 12 dígitos con ceros a la izquierda (`010433218194`).
- Las fechas se devuelven como `YYYY-MM-DDTHH:mm:ssZ`, en UTC y sin milisegundos; los nulos se devuelven como `null`.
- Las categorías y subcategorías se devuelven como `{ code, name }`; `name` es igual a `code` porque el CSV no trae nombre.
- La categoría de una subcategoría se consulta con `GET /categories/:categoryCode/subcategories`, sin distinguir mayúsculas.
- Un `:id` no entero devuelve 400; un producto inexistente devuelve 404; una categoría inexistente devuelve 404.
- Los 8 registros rechazados del CSV no están en el catálogo; siguen en `csv_import_rows`.
- Los endpoints requieren `X-Jwt-Secret` y `Authorization: Bearer`; admin y manager pueden consultar. El control de rol de escritura llega en el plan 06.
- No se expone `CsvImportRow`.
- El serializador es la única frontera de salida; evita el error `Do not know how to serialize a BigInt` y es reutilizable por el CRUD.

---

## 18. Fuera de alcance

- Crear, editar y eliminar productos.
- `RolesGuard`, `@Roles()` y 403.
- CRUD de categorías/subcategorías.
- Paginación, filtros y búsqueda.
- Front Next.js.
- Exposición de `CsvImportRow`.
- Suite de pruebas HU-E1 (solo se deja el diseño testeable).
