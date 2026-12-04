# Prueba Técnica – Catálogo de Productos UPC

API construida con **NestJS 12**, **Prisma 7** y **PostgreSQL 16**. Este repositorio contiene el bootstrap de la API, el modelo de datos, la migración inicial, la carga inicial del CSV y la autenticación JWT. Incluye los endpoints de lectura de catálogo y productos; la escritura (crear, editar, eliminar) se implementará en una etapa posterior.

Las instrucciones completas, historias de usuario y criterios de evaluación están en **`PruebaTecnica_Productos_UPC.pdf`**.

## Estado actual

- `GET /` responde con el estado de la API.
- La API verifica la conexión a PostgreSQL al arrancar.
- El modelo de datos y la migración inicial (`init_catalog`) ya están aplicados.
- La carga inicial del CSV está implementada (`npm run load:csv`): catálogo, productos, usuarios y staging.
- La autenticación JWT está implementada: `GET /auth/login` y `GET /auth/me`.
- Los endpoints de lectura están implementados: `GET /categories`, `GET /categories/:categoryCode/subcategories`, `GET /products` y `GET /products/:id`.
- La creación de productos está implementada: `POST /products` (solo admin). La edición (`PUT`) y la eliminación (`GET /products/:id/delete`) quedan pendientes.
- `RolesGuard` y `@Roles` ya protegen la escritura; los GET siguen disponibles para admin y manager.

## Contenido del paquete

| Archivo                           | Descripción                                                   |
| --------------------------------- | ------------------------------------------------------------- |
| `PruebaTecnica_Productos_UPC.pdf` | Instrucciones, historias de usuario y criterios de evaluación |
| `data/productos.csv`              | Datos para la carga inicial (120 filas)                       |
| `api/`                            | API NestJS 12 + Prisma 7                                      |
| `docker-compose.yml`              | PostgreSQL 16 + API                                           |
| `.env.example`                    | Variables de entorno de referencia                            |

## Requisitos

- Docker y Docker Compose v2.
- Node.js 22 LTS (mínimo 20.19) y npm, solo para ejecutar la API fuera de Docker.
- Puertos libres: `3000` (API), `5432` (PostgreSQL) y `8080` (Adminer, opcional).

## Variables de entorno

Copia el archivo de ejemplo antes de arrancar:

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
| `CSV_PATH`          | Ruta al CSV de carga inicial (`../data/productos.csv` en local; `/app/data/productos.csv` en Docker) |
| `JWT_SECRET`        | Secreto de referencia para el Front; la API no lo configura                                          |

Notas:

- `.env` **no se versiona**; se versiona `.env.example`. El compose funciona sin `.env` porque usa valores por defecto, pero la API local necesita `DATABASE_URL`.
- En Docker, el compose sobreescribe `DATABASE_URL` para usar el host `db`; en local se usa `localhost`.
- El secreto JWT se recibe en el header `X-Jwt-Secret`; la API no lo guarda en configuración.

## Arranque con Docker (recomendado)

```bash
cp .env.example .env
docker compose up -d --build
docker compose ps          # db debe estar healthy y api arriba
docker compose logs -f api
```

La primera construcción descarga dependencias y puede tardar unos minutos. Cuando la API esté lista, verifica:

```bash
curl http://localhost:3000/
```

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

## Arranque local

Con la base de datos levantada:

```bash
cp .env.example .env
docker compose up -d db
cd api
npm install
npm run dev
```

La API queda en http://localhost:3000. El archivo `.env` de la raíz se carga desde `api/` para NestJS y Prisma.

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

La API usa JWT firmado con **HS256**, incluye el rol del usuario y **no expira**. El secreto no vive en la API: el cliente lo envía en el header `X-Jwt-Secret` en cada request, incluido el login. En consultas el token va en `Authorization: Bearer <token>`; en `POST /products` va en el body como `token` (la edición y la eliminación se implementarán después).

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

Todos requieren `X-Jwt-Secret` y `Authorization: Bearer <token>`. Los roles `admin` y `manager` pueden consultarlos; el control de rol de escritura se implementará con el CRUD.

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

## Supuestos del bootstrap

- CORS está abierto a cualquier origen.
- Los errores inesperados devuelven el mensaje técnico completo, incluido `stack`.
- En consultas (GET) el token va en `Authorization: Bearer`; en `POST /products` va en el body como `token`. En la futura edición irá en el body y en `GET /products/:id/delete` en `Authorization`.
- El secreto JWT se envía por el header `X-Jwt-Secret`; la API no lo configura.
- El JWT se firma con HS256, incluye el `role` y no expira (`exp` ausente; `iat` automático).
- El login es `GET` con usuario y contraseña en la query string; la contraseña puede quedar en el historial del navegador o en logs de proxies. Es una decisión intencional del cliente.
- Faltan `username` o `password`: 400 de validación. Falta o está vacío `X-Jwt-Secret`: 401 `"Falta el header X-Jwt-Secret"`.
- Los 401 del login distinguen “el usuario no existe” de “la contraseña es incorrecta”; permite enumerar usuarios.
- El guard confía en el payload firmado y no consulta la BD en cada request; un usuario borrado o un rol cambiado sigue vigente hasta rotar el secreto o emitir otro token.
- `GET /auth/me` es una ruta adicional de verificación; no está en el enunciado. `GET /` sigue público.
- El login responde con `Cache-Control: no-store`.
- `.env` no se versiona; el evaluador debe copiar `.env.example`.
- API en `3000`; el Front futuro usará `3001`.
- Node 22 LTS (mínimo 20.19; recomendado 22.22.3 o superior). Docker usa `node:22-alpine`.
- Prisma `7.10.1`. La migración inicial `init_catalog` crea las tablas del catálogo, usuarios y staging.
- La autenticación JWT está implementada; el CRUD de productos aún no. El modelo de datos, la migración y la carga inicial del CSV ya están implementados.
- La carga inicial es manual (`npm run load:csv` en local o `docker compose run --rm api npm run load:csv` en Docker); no se ejecuta al arrancar la API.
- `CSV_PATH` es configurable. En local apunta a `../data/productos.csv`; en Docker a `/app/data/productos.csv` mediante el volumen `./data:/app/data:ro`.
- La carga es idempotente por `upcCode`, `code`, `username` y `rowNumber`, y corre en una sola transacción. Una segunda ejecución no duplica datos.
- Si un producto existe y difiere, se actualiza con el CSV (el CSV es la fuente oficial). Las ediciones manuales pueden ser sobrescritas por una nueva carga.
- Los usuarios existentes se restablecen a las credenciales documentadas.
- No se implementa `POST /load`; la carga es solo por comando.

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
- Si el Front omite fechas/auditoría al crear, la API usa valores por defecto; al editar, conserva los existentes. El formulario normal envía los cuatro campos.
- Las contraseñas se guardan sin hash para que soporte pueda leerlas (requisito intencional del cliente). Es un riesgo de seguridad consciente.
- `AddedBy`/`ModifiedBy` son textos del CSV y no tienen FK a `users`; los usuarios de autenticación son `admin@prueba.local` y `manager@prueba.local`.
- `GET /products/:id` inexistente devuelve 404. En el futuro CRUD, una combinación categoría/subcategoría inválida devolverá 400 y un UPC duplicado 409.
- El CRUD de categorías/subcategorías está fuera de alcance; `onDelete: Restrict` impide borrar catálogo con dependencias.
- La tabla `csv_import_rows` no se expone por API en el alcance obligatorio; es auditoría/soporte.
- La migración no crea el seed de usuarios ni ejecuta el importador; eso lo hace el comando de carga.

## Fuera de alcance

- Edición y eliminación de productos (`PUT /products/:id`, `GET /products/:id/delete`).
- CRUD de categorías/subcategorías.
- Front Next.js.
- Extras HU-E1 a HU-E3.

## Reiniciar desde cero

```bash
docker compose --profile tools down -v   # incluye Adminer si está activo
docker compose up -d --build
docker compose run --rm api npm run load:csv
```
