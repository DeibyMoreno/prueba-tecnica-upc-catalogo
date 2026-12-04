# Prueba Técnica – Catálogo de Productos UPC

API construida con **NestJS 12**, **Prisma 7** y **PostgreSQL 16**, y Front con **Next.js 16.5**, **React 19** y **Tailwind 4**. Este repositorio contiene el bootstrap de la API, el modelo de datos, la migración inicial, la carga inicial del CSV, la autenticación JWT, el CRUD de productos (crear, editar y eliminar) con control de roles y el bootstrap del Front, junto con su autenticación (login, sesión en `localStorage`, protección de rutas y logout). La interfaz usa **shadcn/ui (Radix)**, **Sonner**, **React Hook Form** y **Zod**.

Las instrucciones completas, historias de usuario y criterios de evaluación están en **`PruebaTecnica_Productos_UPC.pdf`**.

## Ejecución de la prueba (quickstart)

Camino lineal para levantar y ejecutar la prueba de punta a punta. Usa el `.env` versionado; no hace falta configurar nada. Los detalles de cada paso están más abajo.

### Docker (recomendado)

```bash
# 1. Levantar PostgreSQL, API y Front (la primera vez compila las imágenes)
docker compose up -d --build

# 2. Confirmar que los servicios están arriba (db debe estar "healthy")
docker compose ps

# 3. Verificar la base de datos
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"

# 4. Carga inicial del CSV (idempotente; usa un contenedor temporal)
docker compose run --rm api npm run load:csv

# 5. Sanidad de la API (debe responder status: ok)
curl http://localhost:3000/
```

Luego abre el Front en **http://localhost:3001** e inicia sesión con:

| Usuario              | Contraseña    | Rol       |
| -------------------- | ------------- | --------- |
| `admin@prueba.local` | `Admin123!`   | `admin`   |
| `manager@prueba.local` | `Manager123!` | `manager` |

Resultado esperado de la carga: **120 filas** en `csv_import_rows` (106 `loaded`, 6 `corrected`, 8 `rejected`), **112 productos**, **5 categorías**, **17 subcategorías** y los 2 usuarios de prueba.

### Verificación rápida

```bash
docker compose ps
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -c "select count(*) from products;"
curl -s http://localhost:3000/
```

Los tres deben mostrar: servicios arriba, `112` productos y `"status": "ok"`.

### Local sin Docker (alternativa)

Con la base de datos arriba (`docker compose up -d db`):

```bash
cd api
npm install
npm run prisma:deploy
npm run load:csv
npm run dev

# en otra terminal
cd web
pnpm install
pnpm dev
```

La API queda en http://localhost:3000 y el Front en http://localhost:3001.

Para más detalle ver [Arranque con Docker](#arranque-con-docker-recomendado), [Carga inicial del CSV en Docker](#carga-inicial-del-csv-en-docker) y [Variables de entorno](#variables-de-entorno) más abajo.

## Estado actual

- `GET /` responde con el estado de la API.
- La API verifica la conexión a PostgreSQL al arrancar.
- El modelo de datos y la migración inicial (`init_catalog`) ya están aplicados.
- La carga inicial del CSV está implementada (`npm run load:csv`): catálogo, productos, usuarios y staging.
- La autenticación JWT está implementada: `GET /auth/login` y `GET /auth/me`.
- Los endpoints de lectura están implementados: `GET /categories`, `GET /categories/:categoryCode/subcategories`, `GET /products` y `GET /products/:id`.
- El CRUD de productos está implementado: `POST /products`, `PUT /products/:id` y `GET /products/:id/delete` (solo admin).
- `RolesGuard` y `@Roles` ya protegen la escritura; los GET siguen disponibles para admin y manager.
- El Front tiene login, sesión persistida en `localStorage` (`upc.accessToken`), protección de la zona privada, barra con usuario/rol y logout.
- El Front muestra el **listado completo de productos** en una tabla shadcn (`/products`) y el **detalle** por producto (`/products/[id]`) con los campos del contrato. Manager y admin ven los mismos datos; las acciones de escritura (Crear/Editar/Eliminar) llegan en el plan 11 y se ocultan al manager mediante `<CanWrite>` / `RoleBadge`.

## Contenido del paquete

| Archivo                           | Descripción                                                   |
| --------------------------------- | ------------------------------------------------------------- |
| `PruebaTecnica_Productos_UPC.pdf` | Instrucciones, historias de usuario y criterios de evaluación |
| `data/productos.csv`              | Datos para la carga inicial (120 filas)                       |
| `api/`                            | API NestJS 12 + Prisma 7                                      |
| `web/`                            | Front Next.js 16.5 + React 19 + Tailwind 4                    |
| `docker-compose.yml`              | PostgreSQL 16 + API + Front                                   |
| `.env.example`                    | Variables de entorno de referencia                            |

## Requisitos

- Docker y Docker Compose v2.
- Node.js 22 LTS (mínimo 20.19 para la API; Next.js 16 exige 20.9), npm y pnpm 12, solo para ejecutar fuera de Docker.
- Puertos libres: `3000` (API), `3001` (Front), `5432` (PostgreSQL) y `8080` (Adminer, opcional).

## Variables de entorno

El `.env` ya viene incluido en el repositorio. Si falta, cópialo desde el ejemplo:

```bash
cp .env.example .env
```

| Variable            | Descripción                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `POSTGRES_DB`       | Nombre de la base de datos (`productos_upc`)                                                         |
| `POSTGRES_USER`     | Usuario de PostgreSQL (`prueba`)                                                                     |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL (`prueba123`)                                                               |
| `POSTGRES_PORT`     | Puerto publicado de PostgreSQL (`5432`)                                                              |
| `DATABASE_URL`      | Conexión usada por la API local y la CLI de Prisma                                                   |
| `PORT`              | Puerto de la API (`3000`)                                                                            |
| `NEXT_PUBLIC_API_URL` | URL de la API que usa el navegador (`http://localhost:3000`)                                       |
| `CSV_PATH`          | Ruta al CSV de carga inicial (`../data/productos.csv` en local; `/app/data/productos.csv` en Docker) |
| `JWT_SECRET`        | Secreto de referencia para el Front; la API no lo configura                                          |

Notas:

- `.env` **se versiona intencionalmente** para que el evaluador no configure nada. Contiene credenciales de demostración, no secretos reales.
- En Docker, el compose sobreescribe `DATABASE_URL` para usar el host `db`; en local se usa `localhost`.
- `JWT_SECRET` es la única fuente del secreto: Compose lo publica en el Front como `NEXT_PUBLIC_JWT_SECRET` y `next.config.ts` lo deriva en local.
- El secreto JWT se recibe en el header `X-Jwt-Secret`; la API no lo guarda en configuración.
- `NEXT_PUBLIC_*` se incrusta al compilar/arrancar: si cambia, reinicia el Front.

## Arranque con Docker (recomendado)

```bash
docker compose up -d --build
docker compose ps          # db healthy, api y web arriba
docker compose logs -f api
docker compose logs -f web
```

La primera construcción descarga dependencias y puede tardar unos minutos. Cuando los servicios estén listos, verifica:

```bash
curl http://localhost:3000/
curl -I http://localhost:3001/
```

El Front queda en http://localhost:3001 y la API en http://localhost:3000.

Respuesta esperada:

```json
{
  "status": "ok",
  "service": "productos-upc-api",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

En los logs debe aparecer:

```text
[PrismaService] Conexión a PostgreSQL verificada
```

### Carga inicial del CSV en Docker

Con la API y la base de datos arriba:

```bash
docker compose run --rm api npm run load:csv
```

Usa `run --rm` para ejecutar la carga en un contenedor temporal y no interferir con el contenedor de desarrollo (`npm run dev`), que está en modo watch.

La carga es manual e idempotente; puedes repetirla sin duplicar información. Resultado esperado:

- 120 filas en `csv_import_rows`: 106 `loaded`, 6 `corrected`, 8 `rejected`.
- 112 productos, 5 categorías y 17 subcategorías.
- 2 usuarios: `admin@prueba.local` / `Admin123!` y `manager@prueba.local` / `Manager123!`.

El servicio `api` usa `build.network: host` porque el DNS del bridge de Docker de este entorno no resuelve `registry.npmjs.org`. En un entorno con DNS normal puedes quitar esa línea; si usas Docker Desktop y el build falla, elimina `network: host` y verifica la resolución DNS dentro de Docker.

La imagen contiene el código y las dependencias; el único bind mount es `./data:/app/data:ro` para que la API vea el CSV. Después de cambiar archivos en `api/`, reconstruye con:

```bash
docker compose up -d --build
```

### Opcional: Adminer (cliente web)

```bash
docker compose --profile tools up -d
```

Abre http://localhost:8080. Usa el sistema PostgreSQL, el servidor `db`, el usuario `prueba`, la contraseña `prueba123` y la base `productos_upc`.

## Arranque local de la API

Con la base de datos levantada:

```bash
docker compose up -d db
cd api
npm install
npm run dev
```

La API queda en http://localhost:3000. El archivo `.env` de la raíz se carga desde `api/` para NestJS y Prisma.

## Arranque local del Front

Con la API arriba (en Docker o local):

```bash
cd web
pnpm install
pnpm dev
```

El Front queda en http://localhost:3001. `next.config.ts` lee el `.env` de la raíz y deriva `NEXT_PUBLIC_JWT_SECRET` desde `JWT_SECRET`, así que no hace falta crear `web/.env`.

Comandos del Front:

```bash
cd web
pnpm dev
pnpm build
pnpm start
pnpm lint
```

### Carga inicial del CSV en local

Desde `api/`, con la base de datos arriba:

```bash
npm run prisma:deploy
npm run load:csv
```

`load:csv` compila y ejecuta el comando de carga. Por defecto usa `../data/productos.csv`; es idempotente y se puede repetir sin duplicar datos.

### Comandos útiles

```bash
cd api
npm run build
npm test
npm run test:e2e
npm run lint
npm run load:csv
npm run prisma:validate
npm run prisma:status
npm run prisma:migrate -- --name <nombre>
npm run prisma:deploy
```

`npm run test:e2e` requiere que PostgreSQL esté disponible en `DATABASE_URL`. `prisma:migrate` crea una migración en desarrollo; `prisma:deploy` aplica las pendientes en Docker.

## Endpoint de verificación

### `GET /`

Devuelve el estado básico de la API.

```bash
curl http://localhost:3000/
```

```json
{
  "status": "ok",
  "service": "productos-upc-api",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Los errores inesperados se devuelven en JSON con `statusCode`, `error`, `message`, `timestamp`, `path`, `method` y `details` (incluido el stack técnico).

## Autenticación

La API usa JWT firmado con **HS256**, incluye el rol del usuario y **no expira**. El secreto no vive en la API: el cliente lo envía en el header `X-Jwt-Secret` en cada request, incluido el login. En consultas y en `GET /products/:id/delete` el token va en `Authorization: Bearer <token>`; en `POST /products` y `PUT /products/:id` va en el body como `token`.

### Credenciales de prueba

| Usuario                | Contraseña    | Rol       |
| ---------------------- | ------------- | --------- |
| `admin@prueba.local`   | `Admin123!`   | `admin`   |
| `manager@prueba.local` | `Manager123!` | `manager` |

### `GET /auth/login`

```bash
SECRET='cambia-este-secreto'

curl -s -G http://localhost:3000/auth/login \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET"
```

Respuesta:

```json
{ "accessToken": "<jwt>" }
```

Para guardar el token y consultar el usuario autenticado:

```bash
TOKEN=$(curl -s -G http://localhost:3000/auth/login \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken')

curl -s http://localhost:3000/auth/me \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $TOKEN"
```

Respuesta:

```json
{ "id": 1, "username": "admin@prueba.local", "role": "admin" }
```

### Errores de autenticación

| Situación                                                  | Código | Mensaje                           |
| ---------------------------------------------------------- | -----: | --------------------------------- |
| Falta `username` o `password`                              |    400 | Validación de campos obligatorios |
| Falta o vacío `X-Jwt-Secret`                               |    401 | `Falta el header X-Jwt-Secret`    |
| Usuario inexistente                                        |    401 | `El usuario no existe`            |
| Contraseña incorrecta                                      |    401 | `La contraseña es incorrecta`     |
| Ruta protegida sin token                                   |    401 | `Token no proporcionado`          |
| Token mal formado o `Authorization` no Bearer              |    401 | `Token mal formado`               |
| Firma inválida, otro secreto o algoritmo distinto de HS256 |    401 | `Token inválido`                  |

`GET /` es público para verificar el estado. `GET /auth/me` es una ruta adicional de verificación; no forma parte del enunciado. Detalle de diseño en `ia/planes/04-plan-auth.md`.

## Endpoints de catálogo y productos (solo lectura)

Todos requieren `X-Jwt-Secret` y `Authorization: Bearer <token>`. Los roles `admin` y `manager` pueden consultarlos; la escritura reservada a `admin` se describe en la siguiente sección.

```bash
BASE=http://localhost:3000
SECRET='cambia-este-secreto'
TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken')
AUTH=(-H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN")
```

| Método | Ruta                                      | Descripción                       |
| ------ | ----------------------------------------- | --------------------------------- |
| GET    | `/categories`                             | Lista las categorías              |
| GET    | `/categories/:categoryCode/subcategories` | Subcategorías de una categoría    |
| GET    | `/products`                               | Lista completa de productos (112) |
| GET    | `/products/:id`                           | Detalle de un producto            |

### `GET /categories`

```bash
curl -s "$BASE/categories" "${AUTH[@]}"
```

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

### `GET /categories/:categoryCode/subcategories`

```bash
curl -s "$BASE/categories/LAC/subcategories" "${AUTH[@]}"
```

```json
[
  { "code": "LAC-LEC", "name": "LAC-LEC" },
  { "code": "LAC-QUE", "name": "LAC-QUE" },
  { "code": "LAC-YOG", "name": "LAC-YOG" }
]
```

La comparación no distingue mayúsculas (`/categories/lac/subcategories` devuelve lo mismo). Un código inexistente devuelve 404.

### `GET /products`

```bash
curl -s "$BASE/products" "${AUTH[@]}"
```

Devuelve los **112 productos**, sin paginación, porque el Front necesita la lista completa para validar si un `upcCode` ya existe. Ejemplo de un elemento:

```json
{
  "id": 3,
  "upcCode": "795106933306",
  "upcDescription": "Bebida Energizante Sin Azúcar 473ml Pack 6",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-ENE",
  "dateAdded": "2025-11-26T17:03:38Z",
  "updatedDate": "2025-11-30T17:03:38Z",
  "addedBy": "dhernandez",
  "modifiedBy": "kmartinez",
  "sourceId": 1
}
```

### `GET /products/:id`

```bash
PID=$(docker exec -i prueba-upc-db psql -U prueba -d productos_upc -Atc \
  "select id from products where upc_code = 10433218194;")
curl -s "$BASE/products/$PID" "${AUTH[@]}"
```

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

Un `:id` no entero devuelve 400; un id inexistente devuelve 404.

### Contrato del producto

| Campo             | Tipo           | Ejemplo                  | Regla                                           |
| ----------------- | -------------- | ------------------------ | ----------------------------------------------- |
| `id`              | number         | `23`                     | PK interna de `Product`; es el id de las rutas. |
| `upcCode`         | string         | `"010433218194"`         | 12 dígitos con ceros a la izquierda.            |
| `upcDescription`  | string \| null | `"Agua Mineral 1.5L"`    | Nulo si el CSV no traía descripción.            |
| `categoryCode`    | string         | `"BEB"`                  | Derivado de `subCategory.category.code`.        |
| `subCategoryCode` | string         | `"BEB-AGU"`              | `subCategory.code`.                             |
| `dateAdded`       | string \| null | `"2026-03-10T15:20:00Z"` | UTC ISO 8601 sin milisegundos.                  |
| `updatedDate`     | string \| null | `"2026-04-02T18:45:00Z"` | UTC ISO 8601 sin milisegundos.                  |
| `addedBy`         | string \| null | `"mrivera"`              | Texto del CSV.                                  |
| `modifiedBy`      | string \| null | `"mrivera"`              | Texto del CSV.                                  |
| `sourceId`        | number \| null | `102`                    | Id del CSV; no es único y no se usa en rutas.   |

Los campos nulos se devuelven como `null`, nunca se omite la clave. No se expone `CsvImportRow` ni `subCategoryId`.

### Errores de lectura

| Situación                      | Código | Mensaje                                          |
| ------------------------------ | -----: | ------------------------------------------------ |
| Falta o vacío `X-Jwt-Secret`   |    401 | `Falta el header X-Jwt-Secret`                   |
| Ruta protegida sin token       |    401 | `Token no proporcionado`                         |
| `:id` no entero (`abc`, `1.5`) |    400 | `Validation failed (numeric string is expected)` |
| Producto inexistente           |    404 | `Producto <id> no encontrado`                    |
| Categoría inexistente          |    404 | `Categoría <code> no encontrada`                 |

### Conteos esperados

| Consulta                                     |         Resultado |
| -------------------------------------------- | ----------------: |
| `GET /categories`                            |                 5 |
| Subcategorías de BEB / LAC / LIM / PAN / SNK | 4 / 3 / 3 / 3 / 4 |
| `GET /products`                              |               112 |

Los 8 registros rechazados durante la carga no están en el catálogo; siguen en `csv_import_rows`.

### Supuestos de lectura

- El `id` público es la PK de `Product`; `sourceId` es el Id del CSV, no único, y solo se muestra como trazabilidad.
- `GET /products` devuelve los 112 productos sin paginación.
- `upcCode` se devuelve como string de 12 dígitos (`010433218194`).
- Las fechas se devuelven en UTC con formato `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos; los nulos se devuelven como `null`.
- Categorías y subcategorías se devuelven como `{ code, name }`; `name = code` porque el CSV no trae nombre.
- La categoría de la URL se compara sin distinguir mayúsculas.
- Un `:id` no entero devuelve 400; un producto o categoría inexistente devuelve 404.
- Los endpoints de lectura requieren `X-Jwt-Secret` y `Authorization: Bearer`; admin y manager pueden consultarlos.
- El serializador es la única frontera de salida del producto y evita el error de serialización de `BigInt`.
- `CsvImportRow` no se expone por API.

## Escritura de productos (solo admin)

Requieren `X-Jwt-Secret` y un token con rol `admin`. En `POST` y `PUT` el token va en el body; en `GET /products/:id/delete` va en `Authorization: Bearer`. Un `manager` recibe **403** antes de cualquier validación (400) o de comprobar si el id existe (404).

```bash
BASE=http://localhost:3000
SECRET='cambia-este-secreto'

ADMIN_TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken')

MANAGER_TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=manager@prueba.local' \
  --data-urlencode 'password=Manager123!' \
  -H "X-Jwt-Secret: $SECRET" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken')
```

### `POST /products`

```bash
curl -s -X POST "$BASE/products" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$ADMIN_TOKEN\",
    \"upcCode\": \"999999999991\",
    \"upcDescription\": \"Producto de prueba\",
    \"categoryCode\": \"LAC\",
    \"subCategoryCode\": \"LAC-LEC\",
    \"dateAdded\": \"2026-12-03T10:00:00Z\",
    \"updatedDate\": \"2026-12-03T10:00:00Z\",
    \"addedBy\": \"admin@prueba.local\",
    \"modifiedBy\": \"admin@prueba.local\"
  }"
```

Respuesta **201** con el producto serializado:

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

Un producto nuevo tiene `sourceId = null`. El `token` nunca se guarda ni se devuelve.

### `PUT /products/:id`

Mismo body que `POST` (el `id` va en la ruta). Actualiza el producto y responde **200** con la misma forma serializada. Los tres códigos son obligatorios también al editar.

```bash
curl -s -X PUT "$BASE/products/113" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$ADMIN_TOKEN\",
    \"upcCode\": \"999999999991\",
    \"upcDescription\": \"Producto editado\",
    \"categoryCode\": \"LAC\",
    \"subCategoryCode\": \"LAC-QUE\"
  }"
```

- Se permite cambiar el `upcCode`; el UPC propio no cuenta como duplicado.
- Un `id` inexistente devuelve **404**; un `upcCode` de otro producto devuelve **409**.
- Los campos de auditoría y fechas omitidos conservan el valor existente; `sourceId` no se modifica.

### `GET /products/:id/delete`

```bash
curl -s "$BASE/products/113/delete" \
  -H "X-Jwt-Secret: $SECRET" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Respuesta **200**:

```json
{
  "message": "Producto 113 eliminado",
  "deletedId": 113
}
```

- La segunda llamada con el mismo `id` devuelve **404**.
- `csv_import_rows.product_id` pasa a `NULL` (`ON DELETE SET NULL`); la fila de staging se conserva.
- Es un `GET` con efecto secundario (requisito del enunciado): el Front debe usar un botón con confirmación y `fetch`, no un `<Link>` que pueda prefetchearse.

### Body de crear/editar

| Campo             | Tipo           | Obligatorio | Regla                                                                 |
| ----------------- | -------------- | ----------- | --------------------------------------------------------------------- |
| `token`           | string         | No          | Token JWT. Se ignora en la persistencia y nunca se devuelve.          |
| `upcCode`         | string         | **Sí**      | Exactamente 12 dígitos (`^\d{12}$`); se guarda como `BigInt`.          |
| `upcDescription`  | string \| null | No          | Opcional/nullable; vacía se guarda como `null`.                       |
| `categoryCode`    | string         | **Sí**      | Se normaliza con `trim` y mayúsculas.                                 |
| `subCategoryCode` | string         | **Sí**      | Se normaliza con `trim` y mayúsculas; debe pertenecer a la categoría. |
| `dateAdded`       | string \| null | No          | UTC ISO 8601 exacto `YYYY-MM-DDTHH:mm:ssZ` y fecha real.              |
| `updatedDate`     | string \| null | No          | Igual que `dateAdded`.                                                |
| `addedBy`         | string \| null | No          | Texto; si se omite al crear queda `null` y al editar se conserva.     |
| `modifiedBy`      | string \| null | No          | Igual que `addedBy`.                                                  |

No se aceptan `sourceId`, `id`, `subCategoryId` ni `categoryId` en el body; se ignoran.

### Errores de escritura

| Situación                                                   | Código | Mensaje                                                                 |
| ----------------------------------------------------------- | -----: | ----------------------------------------------------------------------- |
| Falta `upcCode`, `categoryCode` o `subCategoryCode`        |    400 | `... es obligatorio` (indica el campo)                                  |
| `upcCode` con formato inválido                              |    400 | `upcCode debe tener exactamente 12 dígitos`                             |
| Fecha inválida o inexistente (`2026-02-30T10:00:00Z`)       |    400 | `dateAdded debe ser una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ`    |
| Categoría o subcategoría inexistente                        |    400 | `La categoría <code> no existe` / `La subcategoría <code> no existe`    |
| Subcategoría que no pertenece a la categoría                |    400 | `La subcategoría <code> no pertenece a la categoría <code>`             |
| `upcCode` duplicado                                         |    409 | `El upcCode <code> ya existe`                                           |
| Producto inexistente al editar/eliminar                     |    404 | `Producto <id> no encontrado`                                           |
| `:id` no entero                                             |    400 | `Validation failed (numeric string is expected)`                        |
| Sin `X-Jwt-Secret` / sin token / token inválido             |    401 | `Falta el header X-Jwt-Secret` / `Token no proporcionado` / `Token inválido` |
| Manager intenta crear, editar o eliminar                    |    403 | `No tienes permiso para realizar esta acción`                           |
| Error inesperado                                            |    500 | Mensaje técnico completo + `details` (incluye `stack`)                  |

### Notas de escritura

- `RolesGuard` es el segundo `APP_GUARD`, después de `JwtAuthGuard`; por eso el 403 por rol ocurre antes del 400 de validación y del 404 de recurso.
- `GET /products/:id/delete` lleva `@Roles('admin')` aunque sea GET; no se basa en el método HTTP.
- `token` se declara en el DTO para que `whitelist` no lo elimine, pero el service construye el `data` campo por campo y nunca lo persiste ni lo devuelve.
- La auditoría se guarda tal como llega: no se usa `now()`, `@updatedAt` ni el usuario del token. Si falta al crear queda `null`; si falta al editar se conserva.
- No se usa transacción: cada request hace una sola escritura; `P2002` y `P2025` cubren concurrencia e inexistencia.
- La carga del CSV identifica por `upcCode`: una recarga sobrescribe ediciones manuales y recrea productos borrados. El CSV es la fuente oficial; se documenta como supuesto.

## Supuestos del bootstrap

- CORS está abierto a cualquier origen.
- Los errores inesperados devuelven el mensaje técnico completo, incluido `stack`.
- En consultas (GET) y en `GET /products/:id/delete` el token va en `Authorization: Bearer`; en `POST /products` y `PUT /products/:id` va en el body como `token`. Si ambos vienen, gana `Authorization`.
- El secreto JWT se envía por el header `X-Jwt-Secret`; la API no lo configura.
- El JWT se firma con HS256, incluye el `role` y no expira (`exp` ausente; `iat` automático).
- El login es `GET` con usuario y contraseña en la query string; la contraseña puede quedar en el historial del navegador o en logs de proxies. Es una decisión intencional del cliente.
- Faltan `username` o `password`: 400 de validación. Falta o está vacío `X-Jwt-Secret`: 401 `"Falta el header X-Jwt-Secret"`.
- Los 401 del login distinguen “el usuario no existe” de “la contraseña es incorrecta”; permite enumerar usuarios.
- El guard confía en el payload firmado y no consulta la BD en cada request; un usuario borrado o un rol cambiado sigue vigente hasta rotar el secreto o emitir otro token.
- `GET /auth/me` es una ruta adicional de verificación; no está en el enunciado. `GET /` sigue público.
- El login responde con `Cache-Control: no-store`.
- `.env` **se versiona intencionalmente** para que el evaluador no configure nada; contiene un secreto de demostración, no un secreto real.
- `NEXT_PUBLIC_JWT_SECRET` queda expuesto al navegador por diseño del cliente (`NEXT_PUBLIC_*`); el riesgo se asume y se documenta.
- API en `3000`; el Front en `3001`; el navegador usa `http://localhost:3000` para la API.
- Node 22 LTS (mínimo 20.19; recomendado 22.22.3 o superior). La API usa `node:22-alpine`; el Front usa `node:22-slim`.
- Prisma `7.10.1`. La migración inicial `init_catalog` crea las tablas del catálogo, usuarios y staging.
- La autenticación JWT y el CRUD de productos están implementados. El modelo de datos, la migración y la carga inicial del CSV también.
- La carga inicial es manual (`npm run load:csv` en local o `docker compose run --rm api npm run load:csv` en Docker); no se ejecuta al arrancar la API.
- `CSV_PATH` es configurable. En local apunta a `../data/productos.csv`; en Docker a `/app/data/productos.csv` mediante el volumen `./data:/app/data:ro`.
- La carga es idempotente por `upcCode`, `code`, `username` y `rowNumber`, y corre en una sola transacción. Una segunda ejecución no duplica datos.
- Si un producto existe y difiere, se actualiza con el CSV (el CSV es la fuente oficial). Las ediciones manuales pueden ser sobrescritas por una nueva carga.
- Los usuarios existentes se restablecen a las credenciales documentadas.
- No se implementa `POST /load`; la carga es solo por comando.
- El Front usa Next.js `16.5.0`, React `19.3.1`, Tailwind `4.3.3` y pnpm `12.26.0`.
- La interfaz usa shadcn/ui `4.24.0` con estilo `new-york`, base Radix y CSS variables, más Sonner `2.0.8`, React Hook Form `7.92.0`, `@hookform/resolvers` `7.0.10` y Zod `4.6.7`.
- `web/components.json` se versiona y se monta en Compose para que el CLI de shadcn persista sus cambios; `node_modules` sigue dentro de la imagen, así que un cambio de dependencias exige `docker compose up -d --build web`.
- El Dockerfile de `web/` es solo de desarrollo: bind mount, `pnpm run dev` y hot reload; no es una imagen de producción.
- Los servicios `db`, `api` y Adminer no se modificaron al agregar el Front.
- `next.config.ts` desactiva `agentRules` y `experimental.agentUpgrade` para evitar que `next dev` genere o reescriba `web/AGENTS.md`.
- El build de `web` usa `network: host` como workaround de DNS de este entorno; puede quitarse si Docker resuelve el registry.
- `WATCHPACK_POLLING` solo aplica con `pnpm dev:webpack`; Turbopack no lo consume.

### Supuestos del Front

- El token se guarda en `localStorage` bajo la clave `upc.accessToken` para mantener la sesión entre recargas. Es un requisito del enunciado y asume el riesgo de XSS.
- El Front decodifica el payload del JWT solo para mostrar usuario y rol; no verifica la firma. El rol es manipulable y la API sigue siendo la autoridad.
- No hay sincronización entre pestañas; una pestaña con un token viejo se corrige en la siguiente petición 401.
- Un 401 en una ruta protegida limpia la sesión y redirige a `/login`; un 403 muestra el mensaje y conserva la sesión.
- El Front no guarda ni registra usuario/contraseña. El login por GET sí expone la contraseña en la URL, el historial y la pestaña de red.
- El Front envía `X-Jwt-Secret` y `cache: "no-store"` en sus peticiones; el login no envía `Authorization`.
- `/products` es el listado (plan 10) y `/products/[id]` el detalle; ambos leen de la API con el token de la sesión.
- Se sustituyó la decisión del plan 09 “sin librerías de UI”: ahora shadcn/ui (Radix), Sonner, React Hook Form y Zod. El login se migró a React Hook Form + Zod conservando el 401 inline, `encodeURIComponent`, el estado de carga y la redirección.
- Los tokens del plan 09 se conservan; las variables semánticas de shadcn (`--background`, `--primary`, `--border`, etc.) se mapean sobre esa paleta. No hay modo oscuro: `color-scheme: light` y el `Toaster` usa `theme="light"`.
- Los errores de campo y el 401 del login se muestran inline y accesibles (`aria-live`); los éxitos y los errores de red/inesperados usan toasts de Sonner.
- `role-badge` se conserva (`badge` de shadcn sigue pendiente); el `select` de shadcn se añadió en el plan 11 para categoría/subcategoría; el diálogo de confirmación de borrado queda fuera del alcance de este plan.
- La tabla (`/products`) y la página de detalle (`/products/[id]`) son el plan 10 implementado: 112 productos sin paginación, UPC como string de 12 dígitos con ceros a la izquierda, fechas ISO UTC sin milisegundos, nulos como `—` en la tabla y "Sin valor" en el detalle.
- `useProducts()` cachea el listado en memoria mientras la zona privada esté montada; se vacía al recargar. El plan 11 invalidará con `refresh()` tras cada escritura.
- `:id` no numérico en `/products/[id]` se trata como "no encontrado" en cliente, sin fetch; un id entero inexistente devuelve el mensaje exacto de la API.
- El manager ve el mismo listado y detalle que el admin; `ProductActions` devuelve `null` para evitar un hueco vacío. La API sigue siendo la autoridad (el manager recibe 403 si intenta escribir).
- Un fallo posterior a la primera carga conserva los datos en caché y los muestra; el `Alert` aparece en la página con botón Reintentar.

### Supuestos de crear y editar productos

- Crear y editar comparten un único `ProductForm` (`mode: "create" | "edit"`); no se duplica el formulario.
- El UPC se envía como string de 12 dígitos (`/^\d{12}$/`); el formulario nunca lo convierte a número (se perderían los ceros iniciales).
- UPC duplicado: el formulario lo detecta contra `useProducts().getCachedList()` antes de enviar (ignorando el propio producto al editar) y además maneja el 409 de la API mostrando el mensaje exacto en el campo `upcCode`.
- El token de `POST`/`PUT` viaja en `body.token`, que inyecta el cliente de API; el formulario no lo añade.
- Las categorías se cargan una vez por montaje de la zona privada y las subcategorías se piden on-demand y se cachean por código. Al cambiar la categoría se recargan solo sus subcategorías y se limpia la subcategoría previa.
- Auditoría: el formulario muestra y envía `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`. Al crear se inicializan con la fecha UTC actual sin milisegundos y el usuario de la sesión; al editar, `updatedDate` y `modifiedBy` se actualizan. Las fechas usan `YYYY-MM-DDTHH:mm:ssZ`.
- Los cuatro campos de auditoría son de solo lectura en el formulario.
- Solo el admin ve los botones `Nuevo producto` (listado) y `Editar` (detalle); un manager que entra por URL a `/products/new` o `/products/[id]/edit` se redirige a `/products`. La API sigue respondiendo 403 como última barrera.
- Errores 400/409 con campo se muestran en el campo (`applyApiFieldError`); 403/404/500 y los de red usan toast; un 401 lo maneja el cliente (logout + redirección).
- Al guardar con éxito: toast, `refresh()` del listado y vuelta a `/products`.

### Supuestos de eliminar productos

- El borrado es `GET /products/:id/delete` (requisito del enunciado, con efecto secundario). El Front no usa `<a>`/`<Link>` para eliminarlo; llama a la API con `fetch` desde el cliente e incluye `Authorization: Bearer` y `X-Jwt-Secret`.
- El token viaja en `Authorization` porque la operación no tiene body (requisito intencional del cliente).
- Solo el admin ve el botón `Eliminar` (por fila y en el detalle). La columna existe siempre para mantener la lectura de la tabla; la celda del manager queda vacía. La API sigue siendo la autoridad: un manager recibe 403.
- La confirmación usa `AlertDialog` de shadcn (Radix): muestra la descripción y el UPC, bloquea el doble envío con estado de carga y devuelve el foco al botón al cerrar.
- Tras un éxito o un 404 (producto ya borrado en otra pestaña) se quita el producto del listado compartido con `removeFromCache(id)`, sin volver a pedir `GET /products`.
- Los errores 403, de red e inesperados muestran un toast con el mensaje exacto y no cierran el diálogo, para poder reintentar; un 401 lo maneja el cliente (logout + redirección).

## Supuestos y decisiones del modelo de datos

Decisiones aplicadas al modelo y al saneamiento del CSV (detalle completo en `ia/planes/02-plan-modelo-datos.md`):

- `UpcCode` se guarda como `BIGINT` y se devuelve como string de 12 dígitos con ceros a la izquierda. No se valida dígito verificador.
- El cero inicial no se almacena en la base; se reconstruye al responder y el valor crudo queda en `csv_import_rows.upc_code_raw`.
- Los Ids 102 (`010433218194`) y 103 (`10433218194`) colisionan como número. Se carga el 102 y se rechaza el 103 como duplicado; la API devuelve `010433218194`.
- La carga usa la opción B: el catálogo solo contiene productos válidos y las 120 filas crudas quedan en `csv_import_rows` con estado y motivo.
- Política de primera ocurrencia: en duplicados exactos y UPC duplicado gana la primera fila del archivo; la perdedora queda en staging.
- Id 50 se carga dos veces porque son dos productos con UPC distinto; el Id del CSV no es único.
- Id 111 se carga con `upcDescription = NULL` (la descripción no es obligatoria).
- Id 115 se carga con `dateAdded = NULL`; Id 116 se corrige a `2026-03-15T10:00:00Z`; Id 117 conserva sus fechas originales y se marca con una advertencia en staging.
- Id 104 (`4.24E+11`) y Id 105 (`32871O122691`) se rechazan: no se adivina el valor.
- Id 112 se rechaza porque `LAC-LEC` pertenece a `LAC`, no a `BEB`; no se reasigna silenciosamente.
- Ids 113 y 114 se rechazan por categoría/subcategoría obligatoria vacía.
- Ids 107, 108 y 118 se corrigen (trim, mayúsculas y reconstrucción de la coma); Ids 109 y 110 se parsean con RFC 4180.
- Resultado esperado: 120 filas en staging, 112 productos, 5 categorías, 17 subcategorías y 2 usuarios.
- `SubCategory.code` es único global; el unique compuesto `(categoryId, code)` sería redundante en este dataset.
- `Product` solo guarda `subCategoryId`; la categoría se deriva por relación y el service valida que la subcategoría pertenezca a la categoría.
- Las fechas son UTC ISO 8601, nullable, con `TIMESTAMPTZ(6)`. No se usa `@updatedAt` ni `@default(now())` en los campos de auditoría.
- En el CRUD, si el Front omite fechas/auditoría al crear se guardan `null`; al editar se conserva el valor existente. No se usa `now()` ni el usuario del token. El formulario normal envía los cuatro campos. El importador conserva su propio fallback del plan 02.
- Las contraseñas se guardan sin hash para que soporte pueda leerlas (requisito intencional del cliente). Es un riesgo de seguridad consciente.
- `AddedBy`/`ModifiedBy` son textos del CSV y no tienen FK a `users`; los usuarios de autenticación son `admin@prueba.local` y `manager@prueba.local`.
- `GET /products/:id` inexistente devuelve 404; en el CRUD, una combinación categoría/subcategoría inválida devuelve 400 y un UPC duplicado 409.
- El CRUD de categorías/subcategorías está fuera de alcance; `onDelete: Restrict` impide borrar catálogo con dependencias.
- La tabla `csv_import_rows` no se expone por API en el alcance obligatorio; es auditoría/soporte.
- La migración no crea el seed de usuarios ni ejecuta el importador; eso lo hace el comando de carga.

## Fuera de alcance

- CRUD de categorías/subcategorías.
- Extras:
  - **HU-E2 (`/health`)**: la API expone `GET /` con el estado del servicio, pero **no** un endpoint `/health` que verifique la conexión a PostgreSQL, ni un `healthcheck` del servicio `api` en `docker-compose.yml`.
  - **HU-E1 (pruebas automatizadas)**: el repo usa Vitest (API-compatible con los criterios de HU-E1 que mencionan Jest) y trae specs parciales para `app.controller`, `products.service`, `catalog.service`, `csv-parser`, `row-processor`, serializador y filtro de errores con `npm test` / `npm run test:e2e` documentados; **no** cubren todavía la validación de los campos obligatorios del producto, la unicidad del UPC al nivel API, el flujo de login ni los permisos por rol.
  - **HU-E3 (selección dependiente Categoría → SubCategoría)** está cubierto: el formulario de producto recarga las subcategorías y limpia la selección anterior al cambiar la categoría.

## Reiniciar desde cero

```bash
docker compose --profile tools down -v   # incluye Adminer si está activo
docker compose up -d --build
docker compose run --rm api npm run load:csv
```
