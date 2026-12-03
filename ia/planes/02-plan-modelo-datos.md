# Plan del modelo de datos — Catálogo UPC (Prisma 7 + PostgreSQL)

> Alcance: **solo modelo de datos, migración y política de saneamiento**. No incluye el importador del CSV, seed de usuarios, autenticación, endpoints ni Front.
> Fecha: 2026-12-03
> Depende de: `ia/planes/01-planificacion-bootstrap-api.md`
> Spec: `ia/planes/enunciado.md`

## 0. Regla de ejecución

1. Implementar **un solo paso** del plan.
2. **No hacer commit** hasta que el usuario confirme después de sus pruebas.
3. Mostrar archivos tocados y comandos de verificación.
4. Solo entonces ejecutar el commit de ese paso y continuar con el siguiente.

## 1. Contexto verificado del CSV

Se ejecutó un script de solo lectura sobre `data/productos.csv` (sin crear archivos en el repo). Resultados:

- **120 filas de datos**, encabezado de 9 columnas. **119 filas tienen 9 campos y una (Id 118) tiene 10**.
- **118 Ids distintos** (1–118). Duplicados: **Id 2** (idéntico) e **Id 50** (UPC distinto).
- **UPC duplicados en bruto:**
  - `778100434956`: Id 2 dos veces (duplicado exacto).
  - `731135748917`: Ids 9 y 101 (descripciones distintas).
- **Colisión numérica BigInt:** `010433218194` (Id 102) y `10433218194` (Id 103) → ambos `10433218194`.
- **UPC no numéricos:** Id 104 `4.24E+11` (notación científica), Id 105 `32871O122691` (letra O).
- **Id 103** es numérico pero de 11 dígitos; **Id 107** trae espacios (`863794026546`); **Id 108** trae `lac`/`lac-yog`.
- **Id 111** descripción vacía; **Id 113** categoría vacía; **Id 114** subcategoría vacía.
- **Id 112** es la única fila con prefijo incoherente: `BEB` + `LAC-LEC`.
- **Id 115** fecha inexistente (`2026-02-30`); **Id 116** formato no ISO (`15/03/2026 10:00`); **Id 117** `UpdatedDate < DateAdded`.
- **Id 118** se reconstruye como: descripción `Cereal Maíz Azucarado 500g, Pack 2`, UPC `930103105183`, `SNK`/`SNK-GAL`.
- **Ids 109 y 110** se parsean correctamente con RFC 4180 (comas y comillas dentro de campos entrecomillados).
- Tras normalizar: **5 categorías** (`BEB`, `LAC`, `LIM`, `PAN`, `SNK`) y **17 subcategorías**.
- **5 usuarios** distintos en `AddedBy`/`ModifiedBy`: `acastro`, `dhernandez`, `jlopez`, `kmartinez`, `mrivera`.
- No hay vacíos en `UpcCode`, fechas, `AddedBy` ni `ModifiedBy`.

**Impacto con la política elegida:** se rechazan **8 filas** (2.ª del Id 2, 101, 103, 104, 105, 112, 113, 114) y se cargan **112 productos**. Las filas 115 (con `DateAdded = NULL`) y 116 (corregida) sí entran. La fila 118 se corrige, no se rechaza.

**Productos esperados por categoría:** `BEB` 38, `LAC` 28, `LIM` 14, `SNK` 19, `PAN` 13 (total 112). Las 17 subcategorías siguen existiendo porque las filas rechazadas no aportan códigos nuevos.

## 2. Decisiones tomadas

### 2.1 Conflicto “todas las filas” vs reglas de negocio

**Decisión: opción B — carga estricta + tabla de staging `csv_import_rows`.**

- El catálogo (`products`) queda consistente: UPC único, FKs obligatorias y subcategoría coherente con la categoría.
- Las **120 filas crudas** quedan en `csv_import_rows` con `status`, `reason` y `productId` cuando aplica. Ninguna fila se pierde.
- La carga puede repetirse: `rowNumber` es único y se hace `upsert`; el catálogo usa `upcCode` único como llave natural.
- El resumen de HU-01 puede calcularse desde staging (cargadas, corregidas, rechazadas) y desde el catálogo (categorías, subcategorías, productos).
- El evaluador puede consultar en SQL por qué una fila no entró, sin depender de un archivo de reporte efímero.

| Opción                        | Pros                                                                      | Contras                                                                               | Esfuerzo                   |
| ----------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------- |
| **A. Estricta**               | Esquema simple; catálogo íntegro                                          | No conserva las filas rechazadas; difícil defender “todas las filas”                  | Bajo                       |
| **B. Estricta + staging**     | Las 120 filas quedan en BD; catálogo consistente; auditable e idempotente | +1 tabla y lógica de importación algo mayor                                           | Medio                      |
| **B-lite. Reporte a archivo** | Sin tabla nueva; simple                                                   | Reporte efímero y no consultable; peor trazabilidad                                   | Bajo-medio                 |
| **C. Relajar el modelo**      | Entran más filas sin rechazos                                             | Rompe UPC único/obligatorio y FKs; el `BigInt` no admite `4.24E+11` ni `32871O122691` | Bajo ahora, alto retrabajo |

Alternativas descartadas:

- **A (solo estricta):** simple, pero no conserva las filas rechazadas y hace difícil defender “la carga debe incluir todas sus filas”.
- **B-lite (reporte a archivo):** no deja trazabilidad consultable en la base; peor para soporte y para la defensa.
- **C (relajar el modelo):** rompe UPC único/obligatorio y FKs; además un `BigInt` no puede almacenar `4.24E+11` ni `32871O122691`. Obligaría a cambiar `upcCode` a `String`, incumpliendo el requisito de guardarlo como numérico.

La tabla de staging **no se expone por API** en el alcance obligatorio; es auditoría y soporte.

### 2.2 Política de saneamiento

| Caso                              | Ids       | Acción                                          | Estado en staging            | Resultado en catálogo                                                                    |
| --------------------------------- | --------- | ----------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------- |
| Espacios en UPC                   | 107       | `trim()`                                        | `corrected`                  | `863794026546`                                                                           |
| Minúsculas                        | 108       | `upper()` en categoría/subcategoría             | `corrected`                  | `LAC` / `LAC-YOG`                                                                        |
| Coma sin comillas                 | 118       | Reconstruir por columnas fijas desde la derecha | `corrected`                  | Descripción con coma; UPC `930103105183`; `SNK`/`SNK-GAL`                                |
| Comillas/comas RFC 4180           | 109, 110  | Parser CSV correcto                             | `loaded`                     | Se cargan tal cual                                                                       |
| Duplicado exacto                  | 2 (2.ª)   | Gana la primera ocurrencia; la 2.ª se rechaza   | `rejected`                   | “Duplicado exacto de la primera ocurrencia del Id 2”                                     |
| `sourceId` repetido, UPC distinto | 50        | Se cargan ambas                                 | `loaded`                     | 2 productos distintos; `sourceId` no es único                                            |
| UPC duplicado                     | 9 / 101   | Gana la primera (Id 9); 101 se rechaza          | 9 `loaded`, 101 `rejected`   | “UPC `731135748917` ya cargado por el Id 9”                                              |
| Colisión BigInt                   | 102 / 103 | Gana la primera (102); 103 se rechaza           | 102 `loaded`, 103 `rejected` | 102 se guarda como `10433218194` y se devuelve `010433218194`; 103 es duplicado numérico |
| Notación científica               | 104       | Rechazar: irrecuperable/ambigua                 | `rejected`                   | “UPC en notación científica; no se adivina el valor”                                     |
| Letra O                           | 105       | Rechazar: no se adivina `O → 0`                 | `rejected`                   | “UPC con carácter no numérico”                                                           |
| Descripción vacía                 | 111       | Guardar `NULL`                                  | `corrected`                  | Producto con `upcDescription = NULL`                                                     |
| Categoría incoherente             | 112       | Rechazar; no reasignar silenciosamente          | `rejected`                   | “`LAC-LEC` pertenece a `LAC`, no a `BEB`”                                                |
| Categoría vacía                   | 113       | Rechazar: obligatoria                           | `rejected`                   | “CategoryCode vacío”                                                                     |
| Subcategoría vacía                | 114       | Rechazar: obligatoria                           | `rejected`                   | “SubCategoryCode vacío”                                                                  |
| Fecha inexistente                 | 115       | `DateAdded = NULL`; no inventar fecha           | `corrected`                  | Se carga el producto con `dateAdded = NULL`                                              |
| Fecha no ISO                      | 116       | Parsear `dd/MM/yyyy HH:mm` como UTC             | `corrected`                  | `2026-03-15T10:00:00Z`                                                                   |
| `UpdatedDate < DateAdded`         | 117       | Preservar ambas fechas y marcar advertencia     | `loaded` + `reason`          | No se intercambian ni se corrigen                                                        |
| Resto de filas válidas            | —         | Cargar                                          | `loaded`                     | —                                                                                        |

**Política de “primera ocurrencia”:** aplica a duplicados exactos y a UPC duplicado. Es determinista, idempotente y no sobrescribe datos en silencio. La fila perdedora queda en staging con su descripción original.

**Conteo de estados tras una carga completa:** 106 `loaded`, 6 `corrected` (107, 108, 111, 115, 116, 118), 8 `rejected`, 0 `pending`.

### 2.3 Otras decisiones de modelo

- Modelos: `Category`, `SubCategory`, `Product`, `User` y `CsvImportRow`.
- `Category`: PK autoincremental + `code` único. El CSV no trae nombre de categoría; el `code` es la etiqueta visible. Se puede añadir `name` después sin romper el modelo.
- `SubCategory`: PK autoincremental, FK a `Category`, **`code` único global**. El único compuesto `(categoryId, code)` queda redundante porque los códigos del dataset son únicos globalmente y el prefijo ya codifica la categoría. Se añade índice en `categoryId`.
- `Product`: PK autoincremental, FK a `SubCategory`. **No se guarda `categoryId`**: la categoría se deriva por la relación y la validación del service garantiza la coherencia. Así no hay dos fuentes de verdad.
- `Product.sourceId`: `Int?`, **sin `@unique`**, porque el Id del CSV se repite (Id 2 e Id 50).
- `onDelete: Restrict` en `SubCategory → Category` y `Product → SubCategory`; `CsvImportRow → Product` usa `SetNull`.
- `upcCode`: `BigInt @unique`. `upcDescription`: `String?`.
- Fechas: `DateTime? @db.Timestamptz(6)`. **No** se usa `@updatedAt` ni `@default(now())` en `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`.
- `User`: `username` único (el correo), `password` en texto plano (requisito intencional del cliente), `role` enum `admin | manager`.
- `AddedBy`/`ModifiedBy`: `String?`, **sin FK a `User`**. Los 5 usuarios del CSV no son los usuarios de autenticación; mezclarlos sería incorrecto.
- Índices: el unique de `upcCode` ya indexa; `subCategoryId` y `categoryId` se indexan. No se añaden índices de listado: con 112 filas el escaneo es trivial. Si el catálogo crece, evaluar `upcDescription` (trigram/GIN) o `dateAdded`.
- La tabla de staging usa `rowNumber` (1..120, sin contar el encabezado) como llave de idempotencia y `rawData` JSONB para conservar la fila cruda, incluida la línea original y sus campos.

## 3. `schema.prisma` propuesto

Sintaxis validada con Prisma **7.10.1** y el generator `prisma-client` ya existente.

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum Role {
  admin
  manager
}

enum ImportRowStatus {
  pending
  loaded
  corrected
  rejected
}

model Category {
  id            Int           @id @default(autoincrement())
  code          String        @unique
  subCategories SubCategory[]

  @@map("categories")
}

model SubCategory {
  id         Int       @id @default(autoincrement())
  code       String    @unique
  categoryId Int       @map("category_id")
  category   Category  @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  products   Product[]

  @@index([categoryId])
  @@map("subcategories")
}

model Product {
  id             Int            @id @default(autoincrement())
  upcCode        BigInt         @unique @map("upc_code")
  upcDescription String?        @map("upc_description")
  sourceId       Int?           @map("source_id")
  subCategoryId  Int            @map("sub_category_id")
  subCategory    SubCategory    @relation(fields: [subCategoryId], references: [id], onDelete: Restrict)
  dateAdded      DateTime?      @map("date_added") @db.Timestamptz(6)
  updatedDate    DateTime?      @map("updated_date") @db.Timestamptz(6)
  addedBy        String?        @map("added_by")
  modifiedBy     String?        @map("modified_by")
  importRow      CsvImportRow?

  @@index([subCategoryId])
  @@map("products")
}

model User {
  id       Int    @id @default(autoincrement())
  username String @unique
  password String
  role     Role

  @@map("users")
}

model CsvImportRow {
  id                 Int             @id @default(autoincrement())
  rowNumber          Int             @unique @map("row_number")
  sourceId           Int?            @map("source_id")
  upcDescriptionRaw  String?         @map("upc_description_raw")
  upcCodeRaw         String?         @map("upc_code_raw")
  categoryCodeRaw    String?         @map("category_code_raw")
  subCategoryCodeRaw String?         @map("sub_category_code_raw")
  dateAddedRaw       String?         @map("date_added_raw")
  updatedDateRaw     String?         @map("updated_date_raw")
  addedByRaw         String?         @map("added_by_raw")
  modifiedByRaw      String?         @map("modified_by_raw")
  rawData            Json            @map("raw_data")
  status             ImportRowStatus @default(pending)
  reason             String?
  productId          Int?            @unique @map("product_id")
  product            Product?        @relation(fields: [productId], references: [id], onDelete: SetNull)
  importedAt         DateTime        @default(now()) @map("imported_at") @db.Timestamptz(6)

  @@index([status])
  @@map("csv_import_rows")
}
```

**SQL que genera (resumen):** `upc_code BIGINT`, `date_added/updated_date TIMESTAMPTZ(6)`, `raw_data JSONB`, `products_upc_code_key` único, `subcategories_code_key` único, FKs `ON DELETE RESTRICT` para catálogo y `ON DELETE SET NULL` para `csv_import_rows.product_id`.

## 4. UpcCode: BigInt ↔ string de 12 dígitos

- **Entrada API:** el DTO recibe `upcCode` como `string`, no como número (un número en JSON puede perder el cero inicial y la precisión). Se valida `^\d{12}$` y se convierte con `BigInt(value)`.
- **Almacenamiento:** `BigInt` en PostgreSQL (`BIGINT`). El cero inicial no se almacena; el valor numérico es el mismo para `010433218194` y `10433218194`.
- **Salida API:** nunca devolver la entidad Prisma directamente. Un mapper convierte a string de 12 dígitos:

```ts
const toUpcString = (value: bigint): string =>
  value.toString().padStart(12, "0");

const UPC_RE = /^\d{12}$/;
const toUpcBigInt = (value: string): bigint => {
  if (!UPC_RE.test(value)) {
    throw new BadRequestException("upcCode debe tener 12 dígitos");
  }
  return BigInt(value);
};
```

- **Error de serialización JSON:** `JSON.stringify(1n)` lanza `TypeError: Do not know how to serialize a BigInt`. Se evita con el mapper anterior (o, como red de seguridad, un interceptor global), no devolviendo `bigint` al cliente. No se recomienda parchear `BigInt.prototype.toJSON` como solución principal porque perdería el padding de 12 dígitos.
- **Caso 102/103:** ambos producen `10433218194n`; el unique de `upc_code` rechaza al segundo. Gana el 102 por orden de fila. El valor crudo de ambas filas queda en `csv_import_rows.upc_code_raw`; la API devuelve `010433218194` para el 102.
- **No se valida dígito verificador:** el enunciado no lo pide. Solo se valida que sea numérico de 12 dígitos. El Id 104 además falla por notación científica.

## 5. Validación “la subcategoría pertenece a la categoría”

En `ProductsService`, al crear o actualizar:

1. Normalizar `categoryCode` y `subCategoryCode` a `trim().toUpperCase()`.
2. Buscar la subcategoría por `code` (único global) incluyendo su categoría.
3. Si no existe, o si `sub.category.code !== categoryCode`, lanzar `BadRequestException`.
4. Usar `sub.id` como `subCategoryId`; no aceptar `categoryId` desde el body.

```ts
const sub = await prisma.subCategory.findUnique({
  where: { code: subCategoryCode },
  include: { category: true },
});

if (!sub) {
  throw new BadRequestException("subCategoryCode no existe");
}
if (sub.category.code !== categoryCode) {
  throw new BadRequestException(
    `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
  );
}
```

**¿400 o 404?**

- **400 Bad Request** para una combinación inválida o un código inexistente en el body. El recurso direccionado es `/products` (o `/products/:id`); el problema es la validez del payload, no que el producto no exista. Además, el Front obtiene las listas antes de enviar, así que un código inválido es un error de validación del cliente.
- **404 Not Found** se reserva para `GET/PUT/PATCH/DELETE /products/:id` cuando el producto no existe.
- **409 Conflict** para `upcCode` duplicado (violación `P2002`), con mensaje “El upcCode ya existe”.
- Los campos obligatorios faltantes los reporta `class-validator` como **400** antes de llegar al service.
- En los DTOs de escritura debe declararse `token?: string` para que `whitelist: true` no lo elimine (nota del plan de bootstrap).

## 6. Fechas y campos de auditoría

- Tipo: `DateTime?` con `@db.Timestamptz(6)`. PostgreSQL guarda el instante; Prisma devuelve `Date`.
- Salida: ISO 8601 UTC. Para que el formato coincida con el ejemplo del enunciado (sin milisegundos):

```ts
const toIsoUtc = (value: Date): string =>
  value.toISOString().replace(/\.\d{3}Z$/, "Z");
```

- Entrada API: aceptar strings ISO 8601 (`Z` u offset). Validar con `@IsISO8601()` o un validador equivalente y convertir a `Date`.
- **No** usar `@updatedAt` ni `@default(now())` en `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`: pisarían los valores que envía el Front.
- **Create:** si el Front omite un campo, usar `dateAdded = ahora`, `updatedDate = dateAdded`, `addedBy = usuario autenticado (o 'system')`, `modifiedBy = addedBy`. Se documenta como fallback, no como comportamiento normal.
- **Update:** si el Front omite un campo de auditoría, conservar el valor existente; si lo envía, usarlo tal cual. No se autoincrementa `updatedDate`.
- **CSV:** `DateAdded` y `UpdatedDate` son nullable. Id 115 se carga con `dateAdded = NULL`; Id 116 se corrige a `2026-03-15T10:00:00Z`; Id 117 conserva ambas fechas y se marca con `reason` de advertencia.
- `AddedBy`/`ModifiedBy` se guardan como strings; no se resuelven contra `users`.

## 7. Pasos de construcción

### Paso 1 — Documentar este plan

- **Qué:** crear `ia/planes/02-plan-modelo-datos.md` con las decisiones, el esquema y la política de saneamiento.
- **Archivos:** `ia/planes/02-plan-modelo-datos.md`.
- **Verificación:** el archivo existe y contiene el `schema.prisma` propuesto.
- **Commit:** `docs(ia): agregar plan del modelo de datos`

### Paso 2 — Escribir el esquema Prisma

- **Qué:** reemplazar el contenido de `api/prisma/schema.prisma` por el bloque de la sección 3. Mantener el `generator` y el `datasource` existentes.
- **Archivos:** `api/prisma/schema.prisma`.
- **Verificación:**

```bash
cd api
npm run prisma:validate
npm run prisma:generate
```

- **Resultado esperado:** “The schema ... is valid”; el cliente generado en `api/src/generated/prisma` incluye `Category`, `SubCategory`, `Product`, `User` y `CsvImportRow`.
- **Commit:** `feat(db): definir modelo de catálogo, usuarios y staging`

### Paso 3 — Crear y aplicar la migración inicial

- **Qué:** generar la migración `init_catalog`, revisar el SQL y aplicarla. Incluye tablas, enums, índices y FKs.
- **Archivos:** `api/prisma/migrations/<timestamp>_init_catalog/migration.sql` (generado).
- **Comandos:**

```bash
# desde la raíz del repo
docker compose up -d db
docker compose ps

# desde api/
cd api
npm run prisma:migrate -- --name init_catalog
npm run prisma:status
```

- **Verificación SQL:**

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\dt"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d products"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d csv_import_rows"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
  -c "select enum_range(null::\"Role\"), enum_range(null::\"ImportRowStatus\");"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
  -c "select indexname, indexdef from pg_indexes where tablename in ('categories','subcategories','products','users','csv_import_rows') order by tablename, indexname;"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
  -c "select conname, confdeltype from pg_constraint where contype='f' and conrelid in ('subcategories'::regclass,'products'::regclass,'csv_import_rows'::regclass) order by conname;"
```

- **Comprobaciones esperadas:**
  - `products.upc_code` es `bigint`; `date_added`/`updated_date` son `timestamp(6) with time zone`; `csv_import_rows.raw_data` es `jsonb`.
  - `products_upc_code_key`, `subcategories_code_key`, `categories_code_key`, `users_username_key`, `csv_import_rows_row_number_key` y `csv_import_rows_product_id_key` existen.
  - `subcategories.category_id` y `products.sub_category_id` son `ON DELETE RESTRICT` (`confdeltype = 'r'`); `csv_import_rows.product_id` es `SET NULL` (`confdeltype = 'n'`).
- **Prueba de restricciones (en una transacción con rollback):**

```sql
begin;
insert into categories(code) values ('ZZZ');
insert into subcategories(code, category_id) select 'ZZZ-TST', id from categories where code='ZZZ';
insert into products(upc_code, sub_category_id) select 999999999999, id from subcategories where code='ZZZ-TST';
savepoint before_dup;
insert into products(upc_code, sub_category_id) select 999999999999, id from subcategories where code='ZZZ-TST';
rollback to savepoint before_dup;
savepoint before_del;
delete from categories where code='ZZZ';
rollback to savepoint before_del;
rollback;
```

- **Resultado esperado:** el segundo `insert` falla con `23505` (UPC duplicado); el `delete` falla con `23503` (FK `RESTRICT`); el `rollback` deja la base limpia.
- **Verificación con Docker:** confirmar que el servicio `api` aplica la migración con `prisma migrate deploy` y sigue arrancando.

```bash
# desde la raíz
docker compose up -d --build
docker compose logs -f api
curl -i http://localhost:3000/
```

- **Resultado esperado:** el log muestra la migración aplicada y la conexión a PostgreSQL; `GET /` responde 200. La API todavía no usa los modelos, pero el esquema ya está en la base.
- **Commit:** `feat(db): crear migración inicial del catálogo`

### Paso 4 — Documentar los supuestos en el README

- **Qué:** agregar la sección “Supuestos y decisiones” con la lista de la sección 9.
- **Archivos:** `README.md`.
- **Verificación:** leer la sección y comprobar que incluye UPC BigInt, saneamiento, staging, fechas y contraseñas.
- **Commit:** `docs(readme): documentar supuestos del modelo de datos`

## 8. Supuestos para copiar al README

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
- Resultado esperado: 120 filas en staging, 112 productos, 5 categorías y 17 subcategorías.
- `SubCategory.code` es único global; el unique compuesto `(categoryId, code)` sería redundante en este dataset.
- `Product` solo guarda `subCategoryId`; la categoría se deriva por relación y el service valida que la subcategoría pertenezca a la categoría.
- Las fechas son UTC ISO 8601, nullable, con `TIMESTAMPTZ(6)`. No se usa `@updatedAt` ni `@default(now())` en los campos de auditoría.
- Si el Front omite fechas/auditoría al crear, la API usa valores por defecto; al editar, conserva los existentes. El formulario normal envía los cuatro campos.
- Las contraseñas se guardan sin hash para que soporte pueda leerlas (requisito intencional del cliente). Es un riesgo de seguridad consciente.
- `AddedBy`/`ModifiedBy` son textos del CSV y no tienen FK a `users`; los usuarios de autenticación son `admin@prueba.local` y `manager@prueba.local`.
- `GET /products/:id` inexistente devuelve 404; una combinación categoría/subcategoría inválida devuelve 400; un UPC duplicado devuelve 409.
- El CRUD de categorías/subcategorías está fuera de alcance; `onDelete: Restrict` impide borrar catálogo con dependencias.
- La tabla `csv_import_rows` no se expone por API en el alcance obligatorio; es auditoría/soporte.
- Este plan no crea el seed de usuarios ni el importador; eso corresponde al plan de carga.

## 9. Fuera de alcance de este plan

- Importador del CSV y ejecución de la carga (upsert de catálogo, staging, resumen).
- Seed de `admin@prueba.local` y `manager@prueba.local`.
- Autenticación JWT HS256, `X-Jwt-Secret`, roles y permisos.
- Endpoints de productos, categorías y subcategorías.
- Front Next.js.
- Extras HU-E1 a HU-E3.
