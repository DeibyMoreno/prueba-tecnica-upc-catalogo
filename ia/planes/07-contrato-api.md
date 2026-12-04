# Contrato de la API — Catálogo de Productos UPC

> Generado: **2026-12-04** · commit **`4f022b3`** · API en `http://localhost:3000` (NestJS 12 + Prisma 7 + PostgreSQL 16).
> Todos los JSON de este documento se copiaron de ejecuciones reales contra la API. Los tokens reales se sustituyen por `<ACCESS_TOKEN>` y el secreto por `<JWT_SECRET>`.

---

## 1. Convenciones globales

### Base URL

```text
http://localhost:3000
```

### Headers

| Header | Cuándo | Valor |
|---|---|---|
| `X-Jwt-Secret` | **Todas** las peticiones, incluido el login | `<JWT_SECRET>` (el secreto lo elige el Front; la API no lo configura) |
| `Authorization` | GET y `GET /products/:id/delete` | `Bearer <ACCESS_TOKEN>` |
| `Content-Type` | `POST` y `PUT` | `application/json` |
| `token` (body) | Alternativa para `POST` y `PUT` | `<ACCESS_TOKEN>` |

Reglas de resolución del token (código real):

1. Si viene `Authorization`, se usa ese header.
2. Si `Authorization` existe pero no es `Bearer <token>` válido, se responde **401** `Token mal formado`; **no** se cae al `body.token`.
3. Si no viene `Authorization`, se usa `body.token`.
4. Si no hay ninguno, **401** `Token no proporcionado`.
5. Si vienen ambos, gana `Authorization`.

Sin `X-Jwt-Secret` (o vacío) la respuesta es **401** `Falta el header X-Jwt-Secret`, incluso en el login.

### CORS

La API acepta cualquier origen. Preflight real (`OPTIONS /products` con `Origin: http://localhost:3001`):

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS
Access-Control-Allow-Headers: Content-Type,Authorization,X-Jwt-Secret
```

### `upcCode`

- Se recibe y se devuelve como **string de 12 dígitos**.
- En la base se guarda como `BIGINT`; por eso el cero inicial se reconstruye al responder.
- Ejemplo real: el producto con `upcCode` `"010433218194"` sale con los 12 dígitos, aunque el valor numérico sea `10433218194`.
- Un `upcCode` con letras, notación científica, 11 dígitos o un número JSON se rechaza con **400**.

### Fechas

- Producto: `YYYY-MM-DDTHH:mm:ssZ`, UTC, **sin milisegundos**. Los nulos se devuelven como `null`.
- El `timestamp` del sobre de errores **sí** trae milisegundos (`...000Z`); no es una fecha del producto.
- `POST`/`PUT` exigen exactamente `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos y con `Z`).

### Nulos

El objeto producto siempre incluye todas sus claves. `upcDescription`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy` y `sourceId` pueden ser `null`; no se omite la clave.

### Paginación

`GET /products` devuelve **todos** los productos (112 en la base actual). No hay paginación ni envoltura `{ data, total }`.

---

## 2. Usuarios de prueba

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Consultar, crear, editar y eliminar |
| `manager@prueba.local` | `Manager123!` | `manager` | Solo consultar (GET) |

El rol viaja dentro del JWT. El guard no consulta la BD en cada request.

---

## 3. Resumen de endpoints

| Método | Ruta | Rol permitido | Token | Descripción |
|---|---|---|---|---|
| GET | `/` | público | — | Estado de la API |
| GET | `/auth/login` | público + `X-Jwt-Secret` | — | Login; devuelve `{ accessToken }` |
| GET | `/auth/me` | autenticado | `Authorization` | Usuario del token |
| GET | `/categories` | admin, manager | `Authorization` | Lista de categorías |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | `Authorization` | Subcategorías de una categoría |
| GET | `/products` | admin, manager | `Authorization` | Lista completa de productos |
| GET | `/products/:id` | admin, manager | `Authorization` | Detalle de un producto |
| POST | `/products` | admin | body `token` o `Authorization` | Crea un producto |
| PUT | `/products/:id` | admin | body `token` o `Authorization` | Actualiza un producto |
| GET | `/products/:id/delete` | admin | `Authorization` | Elimina un producto |

> `GET /` y `GET /auth/me` son endpoints reales de la API; no forman parte de la lista mínima del enunciado, pero el Front puede usarlos.

---

## 4. Endpoints

### 4.1 `GET /` — estado (público)

**Request**

```bash
curl -s http://localhost:3000/
```

**200**

```json
{
  "status": "ok",
  "service": "productos-upc-api",
  "timestamp": "2026-12-04T00:39:19.004Z"
}
```

No requiere headers. No tiene un caso de error propio; cualquier método distinto de GET sobre `/` cae en el 404 de ruta inexistente del router (no se probó).

---

### 4.2 `GET /auth/login` — iniciar sesión (público)

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
```

**Query**

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `username` | string | sí | `admin@prueba.local` |
| `password` | string | sí | `Admin123!` |

**Request**

```bash
curl -s -G http://localhost:3000/auth/login \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: <JWT_SECRET>"
```

**200** (real; token reemplazado)

Header real: `Cache-Control: no-store`

```json
{
  "accessToken": "<ACCESS_TOKEN>"
}
```

**Errores reales**

Sin `username`:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "username should not be empty, username must be a string",
  "timestamp": "2026-12-04T00:41:32.191Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": [
      "username should not be empty",
      "username must be a string"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Sin `password`:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "password should not be empty, password must be a string",
  "timestamp": "2026-12-04T00:41:32.208Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": [
      "password should not be empty",
      "password must be a string"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Sin ambos:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "username should not be empty, username must be a string, password should not be empty, password must be a string",
  "timestamp": "2026-12-04T00:41:32.219Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": [
      "username should not be empty",
      "username must be a string",
      "password should not be empty",
      "password must be a string"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Usuario inexistente:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "El usuario no existe",
  "timestamp": "2026-12-04T00:41:32.136Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": "El usuario no existe",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

Contraseña incorrecta:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "La contraseña es incorrecta",
  "timestamp": "2026-12-04T00:41:32.157Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": "La contraseña es incorrecta",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

Sin `X-Jwt-Secret`:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Falta el header X-Jwt-Secret",
  "timestamp": "2026-12-04T00:41:32.228Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": "Falta el header X-Jwt-Secret",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

---

### 4.3 `GET /auth/me` — usuario autenticado

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**200**

```json
{
  "id": 1,
  "username": "admin@prueba.local",
  "role": "admin"
}
```

**401** sin token, con token mal formado, con token firmado por otro secreto o sin `X-Jwt-Secret`. Los mensajes reales son `Token no proporcionado`, `Token mal formado`, `Token inválido` y `Falta el header X-Jwt-Secret`, respectivamente (misma forma de error de la sección 5).

---

### 4.4 `GET /categories`

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**200** (real, completo)

```json
[
  { "code": "BEB", "name": "BEB" },
  { "code": "LAC", "name": "LAC" },
  { "code": "LIM", "name": "LIM" },
  { "code": "PAN", "name": "PAN" },
  { "code": "SNK", "name": "SNK" }
]
```

`name` es igual a `code` porque el CSV no trae nombre de categoría.

**401** sin token:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token no proporcionado",
  "timestamp": "2026-12-04T00:41:32.335Z",
  "path": "/categories",
  "method": "GET",
  "details": {
    "message": "Token no proporcionado",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

---

### 4.5 `GET /categories/:categoryCode/subcategories`

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**Parámetro**

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `categoryCode` | string | sí | `LAC` |

La comparación no distingue mayúsculas: `/categories/lac/subcategories` devuelve lo mismo.

**200** (real, completo para `LAC`)

```json
[
  { "code": "LAC-LEC", "name": "LAC-LEC" },
  { "code": "LAC-QUE", "name": "LAC-QUE" },
  { "code": "LAC-YOG", "name": "LAC-YOG" }
]
```

**404** categoría inexistente:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Categoría XXX no encontrada",
  "timestamp": "2026-12-04T00:41:32.333Z",
  "path": "/categories/XXX/subcategories",
  "method": "GET",
  "details": {
    "message": "Categoría XXX no encontrada",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

**401** sin token o sin `X-Jwt-Secret` (misma forma que los demás 401).

---

### 4.6 `GET /products`

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**200**: arreglo con **112 productos** (dato real de esta ejecución), sin paginación.

> Lista recortada a un elemento para el documento. La respuesta real tuvo los 112.

```json
[
  {
    "id": 4,
    "upcCode": "778100434956",
    "upcDescription": "Leche Entera 1L",
    "categoryCode": "LAC",
    "subCategoryCode": "LAC-LEC",
    "dateAdded": "2026-01-19T13:52:50Z",
    "updatedDate": "2026-01-31T14:36:50Z",
    "addedBy": "mrivera",
    "modifiedBy": "kmartinez",
    "sourceId": 2
  }
]
```

**Producto con cero inicial** (real, dentro del arreglo):

```json
{
  "id": 23,
  "upcCode": "010433218194",
  "upcDescription": "Agua Mineral 1.5L",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-AGU",
  "dateAdded": "2026-03-10T15:20:00Z",
  "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "mrivera",
  "modifiedBy": "mrivera",
  "sourceId": 102
}
```

**Producto con descripción nula** (real):

```json
{
  "id": 72,
  "upcCode": "276483503059",
  "upcDescription": null,
  "categoryCode": "SNK",
  "subCategoryCode": "SNK-NUE",
  "dateAdded": "2026-03-10T15:20:00Z",
  "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "jlopez",
  "modifiedBy": "jlopez",
  "sourceId": 111
}
```

**Producto con fecha de alta nula** (real):

```json
{
  "id": 94,
  "upcCode": "911718227828",
  "upcDescription": "Pan Dulce Concha 4u",
  "categoryCode": "PAN",
  "subCategoryCode": "PAN-DUL",
  "dateAdded": null,
  "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "kmartinez",
  "modifiedBy": "kmartinez",
  "sourceId": 115
}
```

**401** sin token (real):

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token no proporcionado",
  "timestamp": "2026-12-04T00:41:32.278Z",
  "path": "/products",
  "method": "GET",
  "details": {
    "message": "Token no proporcionado",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

---

### 4.7 `GET /products/:id`

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**Parámetro**

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `id` | entero | sí | `4` |

**200** (real)

```json
{
  "id": 4,
  "upcCode": "778100434956",
  "upcDescription": "Leche Entera 1L",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-01-19T13:52:50Z",
  "updatedDate": "2026-01-31T14:36:50Z",
  "addedBy": "mrivera",
  "modifiedBy": "kmartinez",
  "sourceId": 2
}
```

**404** id inexistente:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 999999 no encontrado",
  "timestamp": "2026-12-04T00:41:32.371Z",
  "path": "/products/999999",
  "method": "GET",
  "details": {
    "message": "Producto 999999 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

**400** `:id` no numérico (con token):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed (numeric string is expected)",
  "timestamp": "2026-12-04T00:41:32.374Z",
  "path": "/products/abc",
  "method": "GET",
  "details": {
    "message": "Validation failed (numeric string is expected)",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Sin token, `/products/abc` devuelve **401** (el guard corre antes que el pipe), no 400.

---

### 4.8 `POST /products` — crear (solo admin)

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Content-Type: application/json
```

**Body**

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| `token` | string | no | Se acepta para autenticar; no se persiste ni se devuelve | `<ACCESS_TOKEN>` |
| `upcCode` | string | **sí** | `trim`; exactamente 12 dígitos | `"999999999991"` |
| `upcDescription` | string \| null | no | `trim`; vacío → `null` | `"Producto de prueba contrato"` |
| `categoryCode` | string | **sí** | `trim` + mayúsculas | `"LAC"` |
| `subCategoryCode` | string | **sí** | `trim` + mayúsculas | `"LAC-LEC"` |
| `dateAdded` | string \| null | no | `YYYY-MM-DDTHH:mm:ssZ`, fecha real | `"2026-12-03T10:00:00Z"` |
| `updatedDate` | string \| null | no | igual que `dateAdded` | `"2026-12-03T10:00:00Z"` |
| `addedBy` | string \| null | no | `trim`; vacío → `null` | `"admin@prueba.local"` |
| `modifiedBy` | string \| null | no | `trim`; vacío → `null` | `"admin@prueba.local"` |

`id`, `sourceId`, `subCategoryId` y `categoryId` no son escribibles; se descartan. Se probó enviando `sourceId: 999` en el body: la respuesta devolvió `sourceId: null`.

Si se omiten `dateAdded`, `updatedDate`, `addedBy` o `modifiedBy`, se guardan como `null` (probado con un `POST` que solo envió `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode`).

**Request real**

```bash
curl -s -X POST http://localhost:3000/products \
  -H "X-Jwt-Secret: <JWT_SECRET>" \
  -H "Content-Type: application/json" \
  -d '{
    "token": "<ACCESS_TOKEN>",
    "upcCode": "999999999991",
    "upcDescription": "Producto de prueba contrato",
    "categoryCode": "LAC",
    "subCategoryCode": "LAC-LEC",
    "dateAdded": "2026-12-03T10:00:00Z",
    "updatedDate": "2026-12-03T10:00:00Z",
    "addedBy": "admin@prueba.local",
    "modifiedBy": "admin@prueba.local"
  }'
```

**201** (real)

```json
{
  "id": 121,
  "upcCode": "999999999991",
  "upcDescription": "Producto de prueba contrato",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-12-03T10:00:00Z",
  "updatedDate": "2026-12-03T10:00:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local",
  "sourceId": null
}
```

No aparece `token`. Un producto nuevo tiene `sourceId: null`.

**Errores reales**

UPC duplicado — **409**:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "El upcCode 999999999991 ya existe",
  "timestamp": "2026-12-04T00:41:32.451Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "El upcCode 999999999991 ya existe",
    "error": "Conflict",
    "statusCode": 409
  }
}
```

Falta `upcCode` — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "upcCode debe tener exactamente 12 dígitos, upcCode debe ser texto, upcCode es obligatorio",
  "timestamp": "2026-12-04T00:41:32.457Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "upcCode debe tener exactamente 12 dígitos",
      "upcCode debe ser texto",
      "upcCode es obligatorio"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Falta `categoryCode` — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "categoryCode debe ser texto, categoryCode es obligatorio",
  "timestamp": "2026-12-04T00:41:32.463Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "categoryCode debe ser texto",
      "categoryCode es obligatorio"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Falta `subCategoryCode` — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "subCategoryCode debe ser texto, subCategoryCode es obligatorio",
  "timestamp": "2026-12-04T00:41:32.469Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "subCategoryCode debe ser texto",
      "subCategoryCode es obligatorio"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

UPC con formato inválido (`4.24E+11`, `32871O122691` o 11 dígitos) — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "upcCode debe tener exactamente 12 dígitos",
  "timestamp": "2026-12-04T00:41:32.477Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "upcCode debe tener exactamente 12 dígitos"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Categoría inexistente — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "La categoría ZZZ no existe",
  "timestamp": "2026-12-04T00:41:32.493Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "La categoría ZZZ no existe",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Subcategoría inexistente — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "La subcategoría ZZZ-ZZZ no existe",
  "timestamp": "2026-12-04T00:41:32.500Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "La subcategoría ZZZ-ZZZ no existe",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Subcategoría que no pertenece a la categoría — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "La subcategoría LAC-LEC no pertenece a la categoría BEB",
  "timestamp": "2026-12-04T00:41:32.506Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "La subcategoría LAC-LEC no pertenece a la categoría BEB",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Fecha inexistente (`2026-02-30T10:00:00Z`) — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ",
  "timestamp": "2026-12-04T00:41:32.511Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Fecha con formato distinto (`15/03/2026 10:00`) — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ, dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ",
  "timestamp": "2026-12-04T00:41:32.515Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ",
      "dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Fecha con milisegundos — **400**:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ",
  "timestamp": "2026-12-04T00:41:32.518Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

Sin token — **401**:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token no proporcionado",
  "timestamp": "2026-12-04T00:41:32.524Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "Token no proporcionado",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

Token inválido en el body — **401**:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token mal formado",
  "timestamp": "2026-12-04T00:41:32.527Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "Token mal formado",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

Manager — **403**:

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "No tienes permiso para realizar esta acción",
  "timestamp": "2026-12-04T00:41:32.530Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "No tienes permiso para realizar esta acción",
    "error": "Forbidden",
    "statusCode": 403
  }
}
```

Manager con body inválido — **403** (el guard corre antes de validar el body):

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "No tienes permiso para realizar esta acción",
  "timestamp": "2026-12-04T00:41:32.534Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "No tienes permiso para realizar esta acción",
    "error": "Forbidden",
    "statusCode": 403
  }
}
```

---

### 4.9 `PUT /products/:id` — actualizar (solo admin)

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Content-Type: application/json
```

**Parámetro**

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `id` | entero | sí | `121` |

**Body**: el mismo contrato que `POST /products`. `upcCode`, `categoryCode` y `subCategoryCode` siguen siendo obligatorios. Si se omite un campo de auditoría o `upcDescription`, se conserva el valor existente; si se envía `null`, se guarda `null`. `sourceId` no se toca y `token` no se persiste.

> La conservación de auditoría al omitirla está implementada en el service; no se ejecutó un `PUT` parcial en la verificación con curl. Los `PUT` de esta documentación enviaron todos los campos.

**Request real**

```bash
curl -s -X PUT http://localhost:3000/products/121 \
  -H "X-Jwt-Secret: <JWT_SECRET>" \
  -H "Content-Type: application/json" \
  -d '{
    "token": "<ACCESS_TOKEN>",
    "upcCode": "999999999991",
    "upcDescription": "Producto de prueba editado",
    "categoryCode": "LAC",
    "subCategoryCode": "LAC-QUE",
    "dateAdded": "2026-12-03T10:00:00Z",
    "updatedDate": "2026-12-03T10:00:00Z",
    "addedBy": "admin@prueba.local",
    "modifiedBy": "admin@prueba.local"
  }'
```

**200** (real)

```json
{
  "id": 121,
  "upcCode": "999999999991",
  "upcDescription": "Producto de prueba editado",
  "categoryCode": "LAC",
  "subCategoryCode": "LAC-QUE",
  "dateAdded": "2026-12-03T10:00:00Z",
  "updatedDate": "2026-12-03T10:00:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local",
  "sourceId": null
}
```

**404** id inexistente:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 999999 no encontrado",
  "timestamp": "2026-12-04T00:41:32.564Z",
  "path": "/products/999999",
  "method": "PUT",
  "details": {
    "message": "Producto 999999 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

**409** `upcCode` de otro producto:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "El upcCode 778100434956 ya existe",
  "timestamp": "2026-12-04T00:41:32.591Z",
  "path": "/products/121",
  "method": "PUT",
  "details": {
    "message": "El upcCode 778100434956 ya existe",
    "error": "Conflict",
    "statusCode": 409
  }
}
```

Conservar el propio `upcCode` devuelve **200** (probado). Manager devuelve **403**; manager con body inválido también **403**. `:id` no numérico devuelve **400** `Validation failed (numeric string is expected)`.

---

### 4.10 `GET /products/:id/delete` — eliminar (solo admin)

> Es un `GET` con efecto secundario porque así lo exige el enunciado.

El guard también acepta `body.token`: se verificó un `GET /products/<id>/delete` sin `Authorization` y con `{ "token": "<ACCESS_TOKEN>" }` en el body, y respondió **200**. Para el Front, el camino recomendado sigue siendo `Authorization: Bearer`.

**Headers**

```http
X-Jwt-Secret: <JWT_SECRET>
Authorization: Bearer <ACCESS_TOKEN>
```

**Parámetro**

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `id` | entero | sí | `121` |

**Request real**

```bash
curl -s http://localhost:3000/products/121/delete \
  -H "X-Jwt-Secret: <JWT_SECRET>" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**200** (real)

```json
{
  "message": "Producto 121 eliminado",
  "deletedId": 121
}
```

**404** segunda llamada con el mismo id:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 121 no encontrado",
  "timestamp": "2026-12-04T00:41:32.625Z",
  "path": "/products/121/delete",
  "method": "GET",
  "details": {
    "message": "Producto 121 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

**403** manager:

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "No tienes permiso para realizar esta acción",
  "timestamp": "2026-12-04T00:41:32.612Z",
  "path": "/products/121/delete",
  "method": "GET",
  "details": {
    "message": "No tienes permiso para realizar esta acción",
    "error": "Forbidden",
    "statusCode": 403
  }
}
```

**400** `:id` no numérico:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed (numeric string is expected)",
  "timestamp": "2026-12-04T00:41:32.629Z",
  "path": "/products/abc/delete",
  "method": "GET",
  "details": {
    "message": "Validation failed (numeric string is expected)",
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

---

## 5. Forma del JSON de error

El filtro global devuelve siempre:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 999999 no encontrado",
  "timestamp": "2026-12-04T00:41:32.643Z",
  "path": "/products/999999/delete",
  "method": "GET",
  "details": {
    "message": "Producto 999999 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

- `message`: string; si hay varias validaciones, es la unión separada por `, `.
- `details.message`: el mismo mensaje o el arreglo original de validación.
- `timestamp`: ISO con milisegundos (distinto de las fechas del producto).
- `path`: sin query string.

### Ejemplos reales por tipo

| Tipo | Código | Ejemplo real |
|---|---:|---|
| Validación | 400 | `upcCode debe tener exactamente 12 dígitos, upcCode debe ser texto, upcCode es obligatorio` |
| No autenticado | 401 | `Token no proporcionado` |
| Prohibido | 403 | `No tienes permiso para realizar esta acción` |
| No encontrado | 404 | `Producto 999999 no encontrado` |
| Duplicado | 409 | `El upcCode 999999999991 ya existe` |
| Inesperado | 500 | **No verificado** (no se provocó para no alterar el entorno). Según el filtro, devuelve `message` técnico y `details { name, message, stack }`. |

#### JSON completo — validación (400, real)

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "upcCode debe tener exactamente 12 dígitos, upcCode debe ser texto, upcCode es obligatorio",
  "timestamp": "2026-12-04T00:41:32.457Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": [
      "upcCode debe tener exactamente 12 dígitos",
      "upcCode debe ser texto",
      "upcCode es obligatorio"
    ],
    "error": "Bad Request",
    "statusCode": 400
  }
}
```

#### JSON completo — 401 (real)

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token no proporcionado",
  "timestamp": "2026-12-04T00:41:32.278Z",
  "path": "/products",
  "method": "GET",
  "details": {
    "message": "Token no proporcionado",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

#### JSON completo — 403 (real)

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "No tienes permiso para realizar esta acción",
  "timestamp": "2026-12-04T00:41:32.530Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "No tienes permiso para realizar esta acción",
    "error": "Forbidden",
    "statusCode": 403
  }
}
```

#### JSON completo — 404 (real)

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Producto 999999 no encontrado",
  "timestamp": "2026-12-04T00:41:32.371Z",
  "path": "/products/999999",
  "method": "GET",
  "details": {
    "message": "Producto 999999 no encontrado",
    "error": "Not Found",
    "statusCode": 404
  }
}
```

#### JSON completo — duplicado (409, real)

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "El upcCode 999999999991 ya existe",
  "timestamp": "2026-12-04T00:41:32.451Z",
  "path": "/products",
  "method": "POST",
  "details": {
    "message": "El upcCode 999999999991 ya existe",
    "error": "Conflict",
    "statusCode": 409
  }
}
```

#### JSON — inesperado (500, no verificado)

Forma según el filtro global; **no se ejecutó** un 500 real:

```json
{
  "statusCode": 500,
  "error": "Internal Server Error",
  "message": "<mensaje técnico>",
  "timestamp": "<timestamp ISO con milisegundos>",
  "path": "<ruta>",
  "method": "<método>",
  "details": {
    "name": "Error",
    "message": "<mensaje técnico>",
    "stack": "<stack>"
  }
}
```

---

## 6. Tabla de errores

| Situación | Código | Mensaje exacto |
|---|---:|---|
| Falta o vacío `X-Jwt-Secret` | 401 | `Falta el header X-Jwt-Secret` |
| Falta `username` o `password` en login | 400 | `username should not be empty, username must be a string` / `password should not be empty, password must be a string` |
| Usuario inexistente | 401 | `El usuario no existe` |
| Contraseña incorrecta | 401 | `La contraseña es incorrecta` |
| Ruta protegida sin token | 401 | `Token no proporcionado` |
| `Authorization` no Bearer o token no JWT | 401 | `Token mal formado` |
| Token firmado con otro secreto / algoritmo inválido / payload inválido | 401 | `Token inválido` |
| Manager intenta crear, editar o eliminar | 403 | `No tienes permiso para realizar esta acción` |
| `:id` no entero | 400 | `Validation failed (numeric string is expected)` |
| Producto inexistente | 404 | `Producto <id> no encontrado` |
| Categoría inexistente en la ruta | 404 | `Categoría <code> no encontrada` |
| Falta `upcCode` | 400 | `upcCode debe tener exactamente 12 dígitos, upcCode debe ser texto, upcCode es obligatorio` |
| `upcCode` inválido | 400 | `upcCode debe tener exactamente 12 dígitos` |
| Falta `categoryCode` | 400 | `categoryCode debe ser texto, categoryCode es obligatorio` |
| Falta `subCategoryCode` | 400 | `subCategoryCode debe ser texto, subCategoryCode es obligatorio` |
| Categoría inexistente en el body | 400 | `La categoría <code> no existe` |
| Subcategoría inexistente en el body | 400 | `La subcategoría <code> no existe` |
| Subcategoría de otra categoría | 400 | `La subcategoría <code> no pertenece a la categoría <code>` |
| Fecha inexistente | 400 | `dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ` |
| Fecha con formato distinto | 400 | `dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ, dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ` |
| Fecha con milisegundos | 400 | `dateAdded debe tener el formato YYYY-MM-DDTHH:mm:ssZ` |
| `upcCode` duplicado | 409 | `El upcCode <code> ya existe` |
| Error inesperado | 500 | **No verificado**. El filtro devuelve el mensaje técnico y `details` con `name`, `message`, `stack`. |

---

## 7. Objeto Producto

### Lectura (`ProductResponse`)

| Campo | Tipo | Ejemplo | Regla |
|---|---|---|---|
| `id` | number | `4` | PK interna; es el id de las rutas |
| `upcCode` | string | `"010433218194"` | 12 dígitos con ceros a la izquierda |
| `upcDescription` | string \| null | `"Leche Entera 1L"` | Puede ser `null` |
| `categoryCode` | string | `"LAC"` | Derivado de la subcategoría |
| `subCategoryCode` | string | `"LAC-LEC"` | Código de la subcategoría |
| `dateAdded` | string \| null | `"2026-01-19T13:52:50Z"` | UTC ISO sin milisegundos |
| `updatedDate` | string \| null | `"2026-01-31T14:36:50Z"` | UTC ISO sin milisegundos |
| `addedBy` | string \| null | `"mrivera"` | Texto del CSV o del formulario |
| `modifiedBy` | string \| null | `"kmartinez"` | Texto del CSV o del formulario |
| `sourceId` | number \| null | `2` | Id del CSV; no único; solo lectura |

### Escritura (`POST` y `PUT`)

| Campo | Tipo | Obligatorio | Nota |
|---|---|---|---|
| `token` | string | no | Solo autenticación; no se guarda ni se devuelve |
| `upcCode` | string | **sí** | 12 dígitos exactos |
| `upcDescription` | string \| null | no | Vacío → `null` |
| `categoryCode` | string | **sí** | Se normaliza a mayúsculas |
| `subCategoryCode` | string | **sí** | Debe pertenecer a la categoría |
| `dateAdded` | string \| null | no | `YYYY-MM-DDTHH:mm:ssZ` |
| `updatedDate` | string \| null | no | `YYYY-MM-DDTHH:mm:ssZ` |
| `addedBy` | string \| null | no | Vacío → `null` |
| `modifiedBy` | string \| null | no | Vacío → `null` |

**Diferencias lectura/escritura:** `id` y `sourceId` solo se leen; `token` solo se escribe. No se aceptan `subCategoryId`, `categoryId`, `importRow` ni campos internos.

---

## 8. Notas para el Front

### Detectar UPC duplicado antes de enviar

`GET /products` trae todos los productos. El formulario puede buscar en el arreglo si `upcCode` ya existe antes de enviar. Aun así, la API valida y responde **409** si se duplica; hay que manejar ese error.

### Eliminar

El borrado es `GET /products/:id/delete`, no `DELETE`. El token va en `Authorization: Bearer`; un enlace `<a>` no puede añadir headers. El Front debe usar `fetch` con confirmación previa (por ejemplo `confirm()`), y no un `<Link>` que pueda prefetchearse. Un manager recibe **403**.

### Ocultar acciones según el rol

- `manager`: solo GET (listado, detalle, categorías y subcategorías). Ocultar botones de crear, editar y eliminar.
- `admin`: puede crear (`POST`), editar (`PUT`) y eliminar (`GET /:id/delete`).
- La API aplica el rol; ocultar en el Front es solo UX.

### Cargar subcategorías

Al elegir una categoría, llamar a `GET /categories/:categoryCode/subcategories` y limpiar la subcategoría seleccionada. La comparación de la categoría no distingue mayúsculas.

### Enviar el token

- GET y delete: `Authorization: Bearer <token>`.
- POST y PUT: `body.token` (o `Authorization`). Si se envía `Authorization` mal formado, la API no usa `body.token`; mejor no enviar un header inválido.

### Fechas

Enviar y mostrar `YYYY-MM-DDTHH:mm:ssZ`. No enviar milisegundos ni offsets (`+00:00`); la API los rechaza.

---

## 9. Supuestos y decisiones que afectan al Front

- El login es `GET` con usuario y contraseña en la query string; la contraseña puede quedar en historial o logs de proxies. Es una decisión intencional del enunciado.
- El JWT es HS256, incluye el rol y no expira. Se guarda en `localStorage` según el enunciado.
- El secreto no vive en la API: el Front lo envía en `X-Jwt-Secret` en cada request.
- Las contraseñas se guardan en texto plano para que soporte pueda leerlas; es un riesgo consciente.
- Los 401 del login distinguen “usuario no existe” de “contraseña incorrecta”; permite enumerar usuarios.
- El guard confía en el payload y no consulta la BD en cada request; un usuario borrado o un rol cambiado sigue vigente hasta rotar el secreto o emitir otro token.
- `GET /products` no pagina porque el Front necesita la lista completa para validar duplicados.
- Las categorías y subcategorías devuelven `name = code` porque el CSV no trae nombre.
- `sourceId` es trazabilidad del CSV, no una clave; se repite (Id 50 del CSV).
- Un producto nuevo tiene `sourceId: null`.
- La eliminación por GET es un requisito del enunciado; es un GET con efecto secundario y el Front debe evitar prefetch.
- Los errores 500 incluyen el mensaje técnico y el `stack` en `details`; es un requisito intencional y un riesgo de seguridad.
- No hay endpoint de carga (`POST /load`); la carga se ejecuta con `npm run load:csv`.
- No hay `PATCH /products/:id`; la edición es solo `PUT`.

---

## 10. Endpoints del enunciado no disponibles

| Método | Ruta | Respuesta real |
|---|---|---|
| PATCH | `/products/:id` | **404** `Cannot PATCH /products/<id>` (ruta no implementada) |
| POST | `/load` | **404** `Cannot POST /load` (no implementado; la carga es por comando) |

El resto de endpoints del enunciado sí existe. `PUT` cubre la edición; no se implementa `PATCH`.
