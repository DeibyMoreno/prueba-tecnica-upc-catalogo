# Plan de carga inicial del CSV — Catálogo UPC (NestJS + Prisma 7)

> **Alcance:** solo la carga inicial del CSV (categorías, subcategorías, productos, usuarios semilla, staging y resumen). No incluye auth, endpoints de productos/catálogo ni Front.
> **Fecha:** 2026-12-03
> **Depende de:** `ia/planes/01-planificacion-bootstrap-api.md`, `ia/planes/02-plan-modelo-datos.md`
> **Spec:** `ia/planes/enunciado.md`

**Goal:** cargar `data/productos.csv` de forma idempotente en PostgreSQL, dejando catálogo consistente, las 120 filas auditables en staging, usuarios semilla y un resumen verificable.

**Architecture:** comando standalone de Nest (`createApplicationContext`) que usa un `LoadService`; pipeline puro `parse → saneamiento/validación → escritura` dentro de una sola transacción interactiva de Prisma. Sin capas extra y sin endpoint HTTP.

**Tech Stack:** NestJS 12 (ESM), Prisma 7.10.1, PostgreSQL 16, `csv-parse`, Vitest.

## Global Constraints

- No reabrir las decisiones del plan 02: staging `csv_import_rows`, primera ocurrencia, 120 filas crudas, 112 productos, 5 categorías, 17 subcategorías.
- No implementar auth, CRUD de productos ni endpoints de catálogo.
- No modificar `data/productos.csv`.
- Fechas UTC ISO 8601; `upcCode` como `BigInt`.
- Contraseñas en texto plano y `POST /load` sin token son requisitos intencionales del cliente: solo se documentan.
- Cada paso debe dejar el proyecto compilando y verificable.

## 0. Regla de ejecución

1. Implementar **un solo paso** del plan.
2. **No hacer commit** hasta que el usuario confirme después de sus pruebas.
3. Mostrar archivos tocados y comandos de verificación.
4. Solo entonces ejecutar el commit de ese paso y continuar con el siguiente.

---

## 1. Decisiones tomadas

### 1.1 Mecanismo de ejecución

| Mecanismo                                                | Pros                                                                                                                                | Contras                                                                                       | Veredicto                  |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------- |
| **Comando Nest standalone** (`createApplicationContext`) | Reutiliza DI, `ConfigService`, `PrismaService` y `LoadService`; no requiere HTTP; mismo comando en local y Docker; fácil de testear | Arranca un contexto Nest (coste mínimo)                                                       | **Elegido**                |
| `prisma db seed`                                         | Un solo comando; ya existe `db:seed`                                                                                                | Acopla la carga al ciclo de seed de Prisma; `migrate reset` puede dispararla; menos explícita | Descartado                 |
| `POST /load`                                             | Invocable con curl/Postman                                                                                                          | Exige API arriba; expone una mutación sin token; duplica el punto de entrada                  | Descartado para esta etapa |
| Comando + endpoint                                       | Flexibilidad                                                                                                                        | Dos entradas que mantener y probar; sobreingeniería para 120 filas                            | Descartado                 |

**Decisión:** comando `npm run load:csv` con `NestFactory.createApplicationContext(AppModule)`. No se implementa `POST /load`; si se pidiera después, se reutiliza `LoadService` sin cambiar el pipeline.

### 1.2 Decisiones de negocio confirmadas

- **Producto existente que difiere:** se **actualiza con el CSV** (el CSV es la fuente oficial). Se reporta `updated`.
- **Usuarios existentes:** se **restablecen** `password` y `role` documentados. Se reporta `updated` solo si cambió algo.
- **Docker:** carga **manual** con `docker compose run --rm api npm run load:csv`; no se ejecuta en el arranque.
- **Clave de producto:** `upcCode` (único). `sourceId` **no** es clave porque el Id 50 se repite con UPC distinto.
- **Clave de staging:** `rowNumber` (1..120). Es estable mientras no se reordene el CSV; si se reordena, cambia el staging pero no la identidad del producto (`upcCode`).
- **Claves de idempotencia:** `Category.code`, `SubCategory.code`, `Product.upcCode`, `User.username`, `CsvImportRow.rowNumber`.

### 1.3 Transacción

**Una sola transacción interactiva** para toda la carga:

```ts
prisma.$transaction(
  async (tx) => {
    /* catálogo + productos + staging + usuarios */
  },
  {
    maxWait: 10_000,
    timeout: 60_000,
  },
);
```

- Prisma usa por defecto `maxWait` 2 s y `timeout` 5 s; se amplían porque la carga hace ~250 sentencias (22 upserts de catálogo, 112 productos, 120 staging, 2 usuarios + lecturas).
- Si falla cualquier escritura, **rollback total**: no quedan productos sin staging ni staging sin productos. La siguiente ejecución es segura.
- Alternativas descartadas: transacción por fila (deja estado parcial), por entidad (rompe atomicidad producto↔staging). Con 120 filas, una transacción es simple y defendible.

> Nota: el entorno no tuvo red para abrir la documentación de Prisma; los nombres `maxWait`/`timeout` y sus defaults son los documentados para Prisma 7. El implementador debe confirmarlos contra `prisma@7.10.1` instalado.

### 1.4 Parseo

- Librería: **`csv-parse`** (6.x; versión exacta en `package-lock.json`), API síncrona `csv-parse/sync`.
- Opciones: `bom: true`, `from_line: 2`, `skip_empty_lines: true`, `relax_column_count: true`, `info: true`, `raw: true`.
- Motivo: respeta RFC 4180 (comillas, comas y comillas escapadas de Ids 109/110), tolera BOM y permite inspeccionar el número de campos para reparar la fila 118 sin adivinar.
- Con 120 filas no hace falta streaming.

### 1.5 Ruta del CSV

- Variable `CSV_PATH`; se resuelve contra `process.cwd()` si es relativa.
- Local (`npm run load:csv` desde `api/`): `../data/productos.csv` (default).
- Docker: `/app/data/productos.csv`, con volumen `./data:/app/data:ro` en el servicio `api`.
- `.env.example` documenta `CSV_PATH=../data/productos.csv`; compose lo sobreescribe a `/app/data/productos.csv`.

---

## 2. Pipeline de carga

### 2.1 Estructura de fila procesada

```ts
type RowStatus = "loaded" | "corrected" | "rejected";

interface ProcessedRow {
  rowNumber: number; // 1..120, sin encabezado
  sourceId: number | null;
  raw: { fields: string[]; rawLine: string; reconstructed?: boolean };
  normalized: {
    upcDescription: string | null;
    upcCode: bigint | null;
    categoryCode: string | null;
    subCategoryCode: string | null;
    dateAdded: Date | null;
    updatedDate: Date | null;
    addedBy: string | null;
    modifiedBy: string | null;
  };
  status: RowStatus;
  reason: string | null; // motivo del rechazo/corrección/advertencia
  corrections: string[]; // p. ej. ["trim upc", "upper category"]
  warnings: string[]; // p. ej. ["UpdatedDate < DateAdded"]
}
```

### 2.2 Reparación segura de la fila 118

No se asume a ciegas que toda fila con 10 campos tiene la coma en la descripción. Regla:

1. Si la fila tiene 9 campos → normal.
2. Si tiene 10 campos → se fusionan **solo** `fields[1]` y `fields[2]` con `,` y se valida la forma resultante (9 columnas: Id, descripción, UPC, categoría, subcategoría, fechas, auditoría):
   - `merged[2]` es numérico de 12 dígitos,
   - `merged[3]` y `merged[4]` no están vacíos,
   - `merged[5]` y `merged[6]` son fechas ISO válidas o vacías.
3. Si la forma es válida → fila reconstruida (`reconstructed: true`, estado `corrected`).
4. Si no → fila `rejected` con motivo “número de columnas inesperado”; no se intenta otra reparación.
5. Cualquier otro número de campos → `rejected`.

Para Id 118 resulta `Cereal Maíz Azucarado 500g, Pack 2`, UPC `930103105183`, `SNK`/`SNK-GAL`. La fila cruda original (10 campos) queda en `rawData`.

### 2.3 Orden de reglas por fila

Se aplican en este orden para que el motivo sea determinista:

1. **Extraer campos** y conservar `rawLine`/`fields` crudos.
2. **Trim** de todos los strings (sin modificar el crudo guardado).
3. **`sourceId`**: entero válido; si no, `rejected`.
4. **Duplicado exacto de Id**: si el `sourceId` ya apareció con la misma firma normalizada → `rejected` (“duplicado exacto”). Si el `sourceId` se repite con datos distintos (Id 50) → continúa.
5. **Categoría/subcategoría**: trim + `upper()`. Vacías → `rejected`.
6. **Pertenencia**: mapa `subCategoryCode → categoryCode` construido en una primera pasada con **primera ocurrencia**. Si el par no coincide → `rejected` (Id 112).
7. **UPC**:
   - vacío → `rejected`;
   - notación científica (`4.24E+11`) → `rejected`;
   - caracteres no numéricos (`32871O122691`) → `rejected`;
   - todo numérico → `BigInt`; **primero** se comprueba duplicado numérico contra los ya vistos (así Id 103 colisiona con 102) y **después** se exige 12 dígitos. Si no colisiona y no tiene 12 dígitos → `rejected`.
8. **Fechas**:
   - ISO válida → se usa;
   - `dd/MM/yyyy HH:mm` → se interpreta como UTC y se marca `corrected` (Id 116);
   - fecha inexistente (Id 115) o no parseable → `NULL` y `corrected`;
   - vacía → `NULL` sin corrección.
9. **Descripción vacía** → `NULL` y `corrected` (Id 111).
10. **`UpdatedDate < DateAdded`** → se conservan ambas y se añade advertencia; estado `loaded` (Id 117).
11. Estado final: `corrected` si hubo al menos una corrección; si no, `loaded`; `rejected` si alguna regla de rechazo se activó.

> Aclaración, no cambio del plan 02: el plan 02 dice que Id 103 se rechaza como “duplicado numérico” aunque tenga 11 dígitos. Por eso la comprobación de duplicado numérico va antes que la validación de longitud. Si se validara primero la longitud, el motivo sería distinto.

### 2.4 Escritura e idempotencia

| Entidad        | Estrategia                                                                                                         | Por qué                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `Category`     | Pre-consulta por `code`; `createMany({ skipDuplicates: true })` de las faltantes; `findMany` para mapa `code → id` | 5 filas; idempotente; permite contar creadas/existentes                                              |
| `SubCategory`  | Igual, con `categoryId` resuelto desde el mapa                                                                     | 17 filas; `code` único global                                                                        |
| `Product`      | Pre-consulta por `upcCode`; si no existe `create`; si existe y difiere `update`; si es igual no se escribe         | `upcCode` es la clave natural; evita escrituras innecesarias y distingue `created/updated/unchanged` |
| `CsvImportRow` | `updateMany({ data: { productId: null } })` y luego `upsert` por `rowNumber`                                       | Evita conflictos del `productId @unique` si cambia el mapeo; conserva las 120 filas                  |
| `User`         | Pre-consulta por `username`; `create` o `update` si `password`/`role` difieren                                     | Garantiza credenciales documentadas y reporta `created/updated/unchanged`                            |

**Segunda ejecución, caso por caso:**

| Caso                             | Acción                                                                  | Resultado      |
| -------------------------------- | ----------------------------------------------------------------------- | -------------- |
| Categoría/subcategoría ya existe | No se crea                                                              | `existing`     |
| Producto existe e idéntico       | No se escribe                                                           | `unchanged`    |
| Producto existe y difiere        | Se actualizan descripción, `sourceId`, subcategoría, fechas y auditoría | `updated`      |
| Producto no existe               | Se crea                                                                 | `created`      |
| Fila staging ya existe           | Se actualiza por `rowNumber`                                            | Sin duplicados |
| Fila rechazada de nuevo          | Se vuelve a marcar `rejected` con el mismo motivo                       | Sin producto   |
| Usuario existe e idéntico        | No se escribe                                                           | `unchanged`    |
| Usuario existe y difiere         | Se actualizan `password` y `role`                                       | `updated`      |
| Usuario no existe                | Se crea                                                                 | `created`      |

**No se eliminan** productos que ya no estén en el CSV; el alcance es carga inicial, no sincronización destructiva.

---

## 3. Resumen de salida

Se imprime un JSON por stdout y un log legible. El detalle por fila queda en `csv_import_rows`.

### 3.1 Primera ejecución

```json
{
  "ok": true,
  "csvPath": "/app/data/productos.csv",
  "startedAt": "2026-12-03T22:10:00.000Z",
  "finishedAt": "2026-12-03T22:10:01.234Z",
  "durationMs": 1234,
  "rows": {
    "total": 120,
    "loaded": 106,
    "corrected": 6,
    "rejected": 8,
    "pending": 0
  },
  "categories": { "created": 5, "existing": 0, "total": 5 },
  "subcategories": { "created": 17, "existing": 0, "total": 17 },
  "products": { "created": 112, "updated": 0, "unchanged": 0, "total": 112 },
  "users": {
    "created": 2,
    "updated": 0,
    "unchanged": 0,
    "details": [
      {
        "username": "admin@prueba.local",
        "role": "admin",
        "action": "created"
      },
      {
        "username": "manager@prueba.local",
        "role": "manager",
        "action": "created"
      }
    ]
  },
  "rejected": [
    {
      "rowNumber": 10,
      "sourceId": 101,
      "reason": "UPC 731135748917 ya cargado por el Id 9"
    },
    { "rowNumber": 16, "sourceId": 2, "reason": "Duplicado exacto del Id 2" },
    {
      "rowNumber": 31,
      "sourceId": 103,
      "reason": "UPC numérico duplicado de 010433218194 (Id 102)"
    },
    {
      "rowNumber": 38,
      "sourceId": 104,
      "reason": "UPC en notación científica; no se adivina el valor"
    },
    {
      "rowNumber": 44,
      "sourceId": 105,
      "reason": "UPC con carácter no numérico"
    },
    {
      "rowNumber": 80,
      "sourceId": 112,
      "reason": "LAC-LEC pertenece a LAC, no a BEB"
    },
    { "rowNumber": 85, "sourceId": 113, "reason": "CategoryCode vacío" },
    { "rowNumber": 90, "sourceId": 114, "reason": "SubCategoryCode vacío" }
  ],
  "corrected": [
    { "rowNumber": 53, "sourceId": 107, "reason": "UPC con espacios: trim" },
    {
      "rowNumber": 61,
      "sourceId": 108,
      "reason": "CategoryCode/SubCategoryCode en minúsculas: upper"
    },
    {
      "rowNumber": 75,
      "sourceId": 111,
      "reason": "UpcDescription vacía: NULL"
    },
    {
      "rowNumber": 100,
      "sourceId": 115,
      "reason": "DateAdded inexistente: NULL"
    },
    {
      "rowNumber": 105,
      "sourceId": 116,
      "reason": "DateAdded no ISO: 15/03/2026 10:00 → 2026-03-15T10:00:00Z"
    },
    {
      "rowNumber": 115,
      "sourceId": 118,
      "reason": "Coma sin comillas: descripción reconstruida"
    }
  ],
  "warnings": [
    {
      "rowNumber": 110,
      "sourceId": 117,
      "reason": "UpdatedDate anterior a DateAdded; se conservan ambas"
    }
  ]
}
```

Log:

```text
[LoadService] CSV: /app/data/productos.csv
[LoadService] Filas: 120 total | 106 loaded | 6 corrected | 8 rejected
[LoadService] Catálogo: 5 categorías (5 nuevas), 17 subcategorías (17 nuevas), 112 productos (112 nuevos, 0 actualizados, 0 sin cambios)
[LoadService] Usuarios: 2 nuevos, 0 actualizados, 0 sin cambios
[LoadService] Carga completada en 1234 ms
```

### 3.2 Segunda ejecución

```json
{
  "ok": true,
  "csvPath": "/app/data/productos.csv",
  "startedAt": "2026-12-03T22:15:00.000Z",
  "finishedAt": "2026-12-03T22:15:00.900Z",
  "durationMs": 900,
  "rows": {
    "total": 120,
    "loaded": 106,
    "corrected": 6,
    "rejected": 8,
    "pending": 0
  },
  "categories": { "created": 0, "existing": 5, "total": 5 },
  "subcategories": { "created": 0, "existing": 17, "total": 17 },
  "products": { "created": 0, "updated": 0, "unchanged": 112, "total": 112 },
  "users": {
    "created": 0,
    "updated": 0,
    "unchanged": 2,
    "details": [
      {
        "username": "admin@prueba.local",
        "role": "admin",
        "action": "unchanged"
      },
      {
        "username": "manager@prueba.local",
        "role": "manager",
        "action": "unchanged"
      }
    ]
  },
  "rejected": [
    {
      "rowNumber": 10,
      "sourceId": 101,
      "reason": "UPC 731135748917 ya cargado por el Id 9"
    },
    { "rowNumber": 16, "sourceId": 2, "reason": "Duplicado exacto del Id 2" },
    {
      "rowNumber": 31,
      "sourceId": 103,
      "reason": "UPC numérico duplicado de 010433218194 (Id 102)"
    },
    {
      "rowNumber": 38,
      "sourceId": 104,
      "reason": "UPC en notación científica; no se adivina el valor"
    },
    {
      "rowNumber": 44,
      "sourceId": 105,
      "reason": "UPC con carácter no numérico"
    },
    {
      "rowNumber": 80,
      "sourceId": 112,
      "reason": "LAC-LEC pertenece a LAC, no a BEB"
    },
    { "rowNumber": 85, "sourceId": 113, "reason": "CategoryCode vacío" },
    { "rowNumber": 90, "sourceId": 114, "reason": "SubCategoryCode vacío" }
  ],
  "corrected": [
    { "rowNumber": 53, "sourceId": 107, "reason": "UPC con espacios: trim" },
    {
      "rowNumber": 61,
      "sourceId": 108,
      "reason": "CategoryCode/SubCategoryCode en minúsculas: upper"
    },
    {
      "rowNumber": 75,
      "sourceId": 111,
      "reason": "UpcDescription vacía: NULL"
    },
    {
      "rowNumber": 100,
      "sourceId": 115,
      "reason": "DateAdded inexistente: NULL"
    },
    {
      "rowNumber": 105,
      "sourceId": 116,
      "reason": "DateAdded no ISO: 15/03/2026 10:00 → 2026-03-15T10:00:00Z"
    },
    {
      "rowNumber": 115,
      "sourceId": 118,
      "reason": "Coma sin comillas: descripción reconstruida"
    }
  ],
  "warnings": [
    {
      "rowNumber": 110,
      "sourceId": 117,
      "reason": "UpdatedDate anterior a DateAdded; se conservan ambas"
    }
  ]
}
```

Log:

```text
[LoadService] Catálogo: 5 categorías (0 nuevas), 17 subcategorías (0 nuevas), 112 productos (0 nuevos, 0 actualizados, 112 sin cambios)
[LoadService] Usuarios: 0 nuevos, 0 actualizados, 2 sin cambios
```

---

## 4. Conteos esperados

| Métrica           | Primera ejecución | Segunda ejecución |
| ----------------- | ----------------: | ----------------: |
| Filas CSV         |               120 |               120 |
| `csv_import_rows` |               120 |               120 |
| `loaded`          |               106 |               106 |
| `corrected`       |                 6 |                 6 |
| `rejected`        |                 8 |                 8 |
| `pending`         |                 0 |                 0 |
| Categorías        |                 5 |                 5 |
| Subcategorías     |                17 |                17 |
| Productos         |               112 |               112 |
| Usuarios          |                 2 |                 2 |

Productos por categoría: **BEB 38, LAC 28, LIM 14, SNK 19, PAN 13**.

Categorías: `BEB`, `LAC`, `LIM`, `PAN`, `SNK`.
Subcategorías: `BEB-AGU`, `BEB-ENE`, `BEB-GAS`, `BEB-JUG`, `LAC-LEC`, `LAC-QUE`, `LAC-YOG`, `LIM-DES`, `LIM-DET`, `LIM-PAP`, `PAN-DUL`, `PAN-MOL`, `PAN-TOR`, `SNK-DUL`, `SNK-GAL`, `SNK-NUE`, `SNK-PAP`.

---

## 5. Pasos de construcción

Cada paso es un commit independiente y deja el proyecto funcionando. La regla de ejecución del plan 02 se mantiene: implementar un paso, verificar, mostrar archivos y esperar confirmación antes del commit.

### Paso 0 — Documentar este plan

- **Qué:** crear `ia/planes/03-plan-carga-csv.md` con este contenido.
- **Archivos:** `ia/planes/03-plan-carga-csv.md`.
- **Verificación:** el archivo existe y contiene decisiones, pipeline, resumen y conteos.
- **Commit:** `docs(ia): agregar plan de carga del CSV`

### Paso 1 — Añadir `csv-parse`

- **Qué:** instalar el parser.
- **Archivos:** `api/package.json`, `api/package-lock.json`.
- **Comando:** `cd api && npm install csv-parse`.
- **Verificación:** `npm run build`; el paquete aparece en `dependencies` y en el lockfile.
- **Commit:** `build(api): agregar csv-parse para leer el CSV`

### Paso 2 — Parser y reparación de la fila 118

- **Qué:** leer el archivo, tolerar BOM, respetar RFC 4180, devolver `RawCsvRow[]` y aplicar la regla segura de 10 campos.
- **Archivos:** `api/src/load/types.ts`, `api/src/load/csv-parser.ts`, `api/src/load/csv-parser.spec.ts`.
- **Verificación:** `cd api && npm test -- csv-parser`. El test lee `../data/productos.csv` y comprueba:
  - 120 filas;
  - Ids 109 y 110 con comas/comillas correctas;
  - fila 115 (data row 115) reconstruida como `Cereal Maíz Azucarado 500g, Pack 2`, UPC `930103105183`;
  - una fila sintética con 10 campos inválidos se rechaza, no se “repara” a ciegas.
- **Commit:** `feat(load): parsear CSV RFC 4180 y reconstruir la fila 118`

### Paso 3 — Saneamiento y validación por fila

- **Qué:** implementar el orden de reglas de la sección 2.3 y devolver `ProcessedRow[]`.
- **Archivos:** `api/src/load/row-processor.ts`, `api/src/load/row-processor.spec.ts`.
- **Verificación:** `npm test -- row-processor`. Debe comprobar:
  - 106 `loaded`, 6 `corrected`, 8 `rejected`;
  - Ids 2, 50, 101, 102, 103, 104, 105, 107, 108, 111, 112, 113, 114, 115, 116, 117 y 118 con el estado/motivo esperado;
  - Id 50 se carga dos veces;
  - Id 117 queda `loaded` con advertencia.
- **Commit:** `feat(load): sanear y validar las filas del CSV`

### Paso 4 — Módulo, comando y catálogo base

- **Qué:** crear `LoadModule`, `LoadService` (transacción + parse + process + escritura de categorías/subcategorías), `run-load.ts` y el script `load:csv`. Añadir `CSV_PATH` a `.env.example`.
- **Archivos:** `api/src/load/load.module.ts`, `api/src/load/load.service.ts`, `api/src/load/catalog-writer.ts`, `api/src/load/run-load.ts`, `api/src/app.module.ts`, `api/package.json`, `.env.example`.
- **Scripts:**

  ```json
  "preload:csv": "npm run prisma:generate",
  "load:csv": "nest build && node dist/load/run-load.js"
  ```

- **Verificación:**

  ```bash
  docker compose up -d db
  cd api
  npm run prisma:deploy
  npm run load:csv
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select count(*) from categories; select count(*) from subcategories;"
  ```

  Esperado: 5 categorías y 17 subcategorías. Segunda ejecución: los conteos no cambian.

- **Commit:** `feat(load): crear comando de carga y catálogo base`

### Paso 5 — Productos

- **Qué:** escribir productos con `upcCode` como clave, comparando antes de escribir para distinguir `created/updated/unchanged`.
- **Archivos:** `api/src/load/product-writer.ts`, `api/src/load/load.service.ts`.
- **Verificación:**

  ```bash
  npm run load:csv
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select count(*) from products;"
  ```

  Esperado: 112. Segunda ejecución: 112 y el resumen muestra `created: 0, updated: 0, unchanged: 112`.

- **Commit:** `feat(load): cargar productos de forma idempotente`

### Paso 6 — Usuarios semilla

- **Qué:** crear/actualizar `admin@prueba.local` (`Admin123!`, `admin`) y `manager@prueba.local` (`Manager123!`, `manager`) sin hash.
- **Archivos:** `api/src/load/user-seeder.ts`, `api/src/load/load.service.ts`.
- **Verificación:**

  ```bash
  npm run load:csv
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select username, password, role from users order by username;"
  ```

  Esperado: 2 filas con las credenciales documentadas. Segunda ejecución: `unchanged: 2`.

- **Commit:** `feat(load): crear usuarios admin y manager`

### Paso 7 — Staging y resumen completo

- **Qué:** persistir las 120 filas en `csv_import_rows` con `status`, `reason`, `rawData` y `productId`; construir el resumen de la sección 3 y el log.
- **Archivos:** `api/src/load/staging-writer.ts`, `api/src/load/summary.ts`, `api/src/load/load.service.ts`.
- **Verificación:**

  ```bash
  npm run load:csv
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select status, count(*) from csv_import_rows group by status order by status;"
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select row_number, source_id, status, reason from csv_import_rows where status <> 'loaded' or reason is not null order by row_number;"
  ```

  Esperado: 120 filas; `loaded 106`, `corrected 6`, `rejected 8`; las 15 filas anómalas con su motivo.

- **Commit:** `feat(load): registrar staging y resumen de la carga`

### Paso 8 — README y Docker

- **Qué:** documentar la carga local y en Docker; montar `./data:/app/data:ro` y `CSV_PATH=/app/data/productos.csv` en el servicio `api`; actualizar el estado del README.
- **Archivos:** `README.md`, `docker-compose.yml`.
- **Verificación:**

  ```bash
  docker compose up -d --build
  docker compose run --rm api npm run load:csv
  docker compose run --rm api npm run load:csv
  docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
    -c "select count(*) from products; select count(*) from csv_import_rows;"
  ```

  Esperado: 112 productos y 120 filas de staging en ambas ejecuciones.

  > Se usa `docker compose run --rm` para no interferir con el contenedor de desarrollo (`npm run dev`), que está en modo watch sobre `dist`.

- **Commit:** `docs: documentar la carga inicial y el montaje del CSV`

---

## 6. Verificación completa

### 6.1 Local

```bash
cp .env.example .env
docker compose up -d db
docker compose ps

cd api
npm run prisma:deploy
npm run load:csv
npm run load:csv
```

### 6.2 SQL de comprobación

```sql
select count(*) as categories from categories;          -- 5
select count(*) as subcategories from subcategories;    -- 17
select count(*) as products from products;              -- 112
select count(*) as users from users;                    -- 2
select count(*) as staging from csv_import_rows;        -- 120

select status, count(*) from csv_import_rows group by status order by status;
-- corrected 6 | loaded 106 | rejected 8

select c.code as category, count(*) as products
from products p
join subcategories s on s.id = p.sub_category_id
join categories c on c.id = s.category_id
group by c.code
order by c.code;
-- BEB 38 | LAC 28 | LIM 14 | PAN 13 | SNK 19

select row_number, source_id, status, reason
from csv_import_rows
where status <> 'loaded' or reason is not null
order by row_number;

select lpad(upc_code::text, 12, '0') as upc, source_id, upc_description
from products
where source_id in (2, 50, 102, 103, 104, 105, 107, 108, 111, 112, 113, 114, 115, 116, 117, 118)
order by source_id;

select username, password, role from users order by username;
```

Comprobaciones concretas:

- Id 2: una sola fila en `products`; la segunda ocurrencia está `rejected` en staging.
- Id 50: dos productos distintos (UPC diferentes) con `source_id = 50`.
- Id 101: `rejected`; no existe un segundo producto con UPC `731135748917`.
- Id 102: producto con `upc_code = 10433218194` y `lpad` devuelve `010433218194`; Id 103 `rejected`.
- Id 104 y 105: `rejected`, sin producto.
- Id 107: UPC `863794026546` sin espacios.
- Id 108: `LAC` / `LAC-YOG`.
- Id 111: producto con `upc_description IS NULL`.
- Id 112, 113, 114: `rejected`.
- Id 115: producto con `date_added IS NULL`.
- Id 116: `date_added = 2026-03-15T10:00:00Z`.
- Id 117: ambas fechas originales y `reason` de advertencia.
- Id 118: descripción con coma, UPC `930103105183`.

### 6.3 Idempotencia

1. Ejecutar `npm run load:csv` dos veces.
2. Confirmar que `categories`, `subcategories`, `products`, `users` y `csv_import_rows` mantienen los mismos conteos.
3. Confirmar que el segundo resumen muestra `created: 0`, `updated: 0` y `unchanged` igual al total.

### 6.4 Docker

```bash
docker compose up -d --build
docker compose run --rm api npm run load:csv
docker compose run --rm api npm run load:csv
docker compose logs --tail=50 api
```

La carga es manual: no se ejecuta en el `command` del servicio. Si el evaluador quiere una sola orden, el README documenta ambos pasos.

---

## 7. Supuestos para copiar al README

- La carga se ejecuta con `npm run load:csv` (local) o `docker compose run --rm api npm run load:csv` (Docker). **No** se expone `POST /load` en esta etapa.
- `CSV_PATH` es configurable. Local: `../data/productos.csv` (relativo a `api/`). Docker: `/app/data/productos.csv`, con `./data` montado como solo lectura en `/app/data`.
- La carga es manual; no se ejecuta al arrancar el contenedor.
- Claves de idempotencia: `Category.code`, `SubCategory.code`, `Product.upcCode`, `User.username`, `CsvImportRow.rowNumber`.
- En una segunda ejecución, los productos existentes se actualizan con los valores del CSV (el CSV es la fuente oficial). Las ediciones manuales hechas por el CRUD pueden ser sobrescritas por una nueva carga.
- Los usuarios existentes se actualizan a las credenciales documentadas (`admin@prueba.local` / `Admin123!`, `manager@prueba.local` / `Manager123!`).
- Toda la carga ocurre en una sola transacción interactiva (`maxWait` 10 s, `timeout` 60 s). Si falla, no queda estado parcial.
- Las 120 filas crudas quedan en `csv_import_rows` con `status` y `reason`; el catálogo solo contiene productos válidos.
- Resultado esperado: 120 filas de staging (106 `loaded`, 6 `corrected`, 8 `rejected`), 112 productos, 5 categorías, 17 subcategorías y 2 usuarios.
- `sourceId` no es único (Id 50 se repite con UPC distinto). La identidad del producto es `upcCode`.
- Si el CSV se reordena, `rowNumber` del staging cambia; los productos siguen identificándose por `upcCode`.
- La fila 118 se reconstruye solo si, al fusionar los campos 2 y 3, la forma resultante es válida (UPC numérico, categoría/subcategoría no vacías y fechas parseables). Si no, se rechaza.
- Id 103 se rechaza como duplicado numérico de Id 102; la comprobación de duplicado precede a la validación de 12 dígitos.
- Id 117 se carga con `status = loaded` y una advertencia en `reason`; el enum no tiene estado `warning`.
- El CSV no se modifica; no se generan reportes efímeros: el resumen se imprime y el detalle queda en la base.
- Las contraseñas se guardan sin hash para que soporte pueda leerlas (requisito intencional del cliente). Es un riesgo consciente.
- No se implementa autenticación ni endpoints en esta etapa.

---

## 8. Fuera de alcance

- `POST /load` y cualquier endpoint HTTP de carga.
- Autenticación JWT, `X-Jwt-Secret`, roles y permisos.
- CRUD de productos y consultas de categorías/subcategorías.
- Front Next.js.
- Borrado o sincronización destructiva de productos que ya no estén en el CSV.
- Extras HU-E1 a HU-E3.
