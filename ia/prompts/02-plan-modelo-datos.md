Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO el modelo de datos con Prisma de una prueba técnica. Todavía no entran la carga del CSV, auth ni los endpoints. Eso se planificará después.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/01-plan-bootstrap-api.md`, `api/prisma/schema.prisma` (si existe), `.env` y `data/productos.csv` completo.

## Contexto

- NestJS + Prisma + PostgreSQL. El bootstrap de la API ya está construido.
- Modelo conceptual del enunciado: Categoría 1→N SubCategoría 1→N Producto. El diseño físico (tablas, llaves, índices) lo defino yo.
- Los CRUD de Categorías y SubCategorías están fuera de alcance: solo se consultan.

## Requisitos del enunciado que afectan al modelo

- UpcCode: texto numérico de 12 dígitos, único en todo el catálogo. El enunciado pide guardarlo como numérico (BigInt) para ocupar menos espacio y acelerar búsquedas. Al responder en la API se devuelve como string de 12 dígitos con ceros a la izquierda.
- UpcCode, CategoryCode y SubCategoryCode son obligatorios.
- La SubCategoría de un producto debe pertenecer a la Categoría indicada.
- Un producto pertenece a una sola SubCategoría; una SubCategoría a una sola Categoría.
- Campos del CSV: Id, UpcDescription, UpcCode, CategoryCode, SubCategoryCode, DateAdded, UpdatedDate, AddedBy, ModifiedBy.
- Fechas en UTC, ISO 8601. DateAdded, AddedBy, UpdatedDate y ModifiedBy los envía el Front en el formulario, para que queden registrados tal como el usuario los ve.
- Usuarios: se crean en la carga inicial (admin@prueba.local con rol admin, manager@prueba.local con rol manager). La contraseña debe poder leerse desde la BD, así que se guarda sin hash (requisito intencional del cliente, no lo corrijas; solo anótalo para el README, sección Supuestos).
- La carga debe poder ejecutarse varias veces sin duplicar información, y el enunciado dice que debe incluir todas las filas del CSV (fuente oficial).

## Hallazgos del CSV (ya analizados; verifícalos con un script de solo lectura, no reanalices desde cero)

El archivo tiene 120 filas de datos, 9 columnas, UTF-8, separador coma. Ids del 1 al 118. Las filas anómalas (Id 101 a 118) están mezcladas entre las normales.

- Id 2 aparece dos veces, con la fila idéntica (duplicado exacto).
- Id 50 aparece dos veces con productos DISTINTOS (UPC distintos). El Id del CSV NO es único.
- Id 9 y 101 comparten UpcCode 731135748917, con descripciones distintas.
- Id 102 (`010433218194`) y 103 (`10433218194`) son el mismo número como BigInt: colisionan en la restricción única, y el cero inicial se pierde al guardar.
- Id 104: UpcCode `4.24E+11` (notación científica, irrecuperable). Id 105: `32871O122691` (letra O en lugar de cero). Id 107: UpcCode con espacios al borde (recuperable con trim).
- Id 108: CategoryCode `lac` y SubCategoryCode `lac-yog` en minúsculas (recuperable normalizando a mayúsculas).
- Id 111: UpcDescription vacía (el enunciado no la marca como obligatoria).
- Id 112: SubCategoryCode `LAC-LEC` bajo CategoryCode `BEB`. Las otras 11 filas de LAC-LEC están bajo `LAC`. Viola "la subcategoría pertenece a la categoría".
- Id 113: CategoryCode vacío. Id 114: SubCategoryCode vacío (ambos obligatorios).
- Id 115: DateAdded `2026-02-30T10:00:00Z` (fecha inexistente). Id 116: DateAdded `15/03/2026 10:00` (formato no ISO).
- Id 117: UpdatedDate anterior a DateAdded.
- Id 118: coma sin comillas dentro de UpcDescription; la fila tiene 10 campos y rompe parsers estándar como pandas.
- Los Ids 109 y 110 traen comas y comillas correctamente escapadas, así que el parser debe respetar RFC 4180.
- Tras normalizar: 5 categorías (BEB, LAC, SNK, LIM, PAN) y 17 subcategorías. En las filas sin anomalías, el prefijo de la subcategoría siempre coincide con su categoría.
- AddedBy y ModifiedBy: solo 5 usuarios distintos, sin vacíos.

Si aplicamos estrictamente las reglas de negocio, 8 filas no pueden entrar (Id 2 duplicado, 101, 103, 104, 105, 112, 113, 114), y hasta 10 si DateAdded fuera obligatorio. Eso choca con "cargar todas las filas tal como vienen".

## Paso 1: verificación y opciones

1. Verifica los hallazgos de arriba con un script temporal de solo lectura y corrige cualquier cifra que no coincida.
2. Evalúa estas opciones para el conflicto "todas las filas" frente a las reglas de negocio, con pros, contras y esfuerzo en el tiempo que tengo:
   - A. Carga estricta: solo entran las filas válidas, y las rechazadas se reportan en el resumen.
   - B. Carga estricta más una tabla de staging (por ejemplo `csv_import_rows`) que guarda las 120 filas crudas con estado (cargada, rechazada, corregida) y motivo. El catálogo queda consistente y ninguna fila se pierde.
   - B-lite. Igual que B, pero sin tabla: los rechazos se escriben en un archivo de reporte generado por la carga.
   - C. Relajar el modelo (FKs y UPC opcionales o sin único) para que entren todas. Evalúa qué reglas del enunciado rompe.
     Recomienda una y justifica cuál defendería mejor ante un evaluador.
3. Propón una tabla de saneamiento por tipo de problema: qué se corrige automáticamente (trim, mayúsculas, parseo de la coma), qué se rechaza y qué se carga con valor nulo o por defecto, con la política para el Id 2 (duplicado exacto), el 9/101 (¿gana la primera ocurrencia?) y el 102/103 (colisión por BigInt).

## Paso 2: preguntas

Hazme las preguntas que necesites (máximo 5, agrupadas) sobre decisiones que no puedas inferir: la opción A/B/B-lite/C, qué hacer con la descripción vacía (Id 111), con las fechas inválidas (115, 116) y con UpdatedDate < DateAdded (117). Espera mi respuesta.

## Mis recomendaciones de partida (valídalas o refútalas con argumentos)

- Modelos: `Category`, `SubCategory`, `Product`, `User`, con `@@map` a nombres de tabla en snake_case.
- Category: PK propia (id autoincremental) más `code` único.
- SubCategory: PK propia, FK a Category, restricción única compuesta (categoryId, code). Evalúa si conviene además un único global sobre `code`, dado que en las filas válidas el código ya es único globalmente.
- Product: PK propia, FK a SubCategory (la Categoría se deriva por la relación). `upcCode` BigInt `@unique`. Guardar el Id del CSV en `sourceId` (Int, opcional, SIN `@unique`, porque el Id 2 y el Id 50 se repiten).
- onDelete: Restrict en las relaciones de catálogo.
- Fechas: `DateTime` con `@db.Timestamptz` (UTC). NO usar `@updatedAt` ni `@default(now())` que pisen los valores que envía el Front; define explícitamente qué pasa cuando el Front no los envía.
- User: `username` único (el correo), `password` String sin hash, `role` como enum (`admin`, `manager`).
- Índices: el único de upcCode, índice en `subCategoryId`, y evalúa si hace falta alguno más para el listado.
- Si la opción elegida lo requiere, diseña también la tabla de staging.

## Paso 3: plan

Con mis respuestas, genera `ia/planes/02-plan-modelo-datos.md` con:

- Decisiones tomadas sobre el conflicto de carga y el saneamiento, con su justificación.
- El `schema.prisma` propuesto completo (modelos, relaciones, índices, enum, mapeos), con la sintaxis de la versión de Prisma instalada. Consulta la documentación oficial vigente, no uses ejemplos de memoria.
- Cómo se guarda y se devuelve UpcCode (BigInt ↔ string de 12 dígitos con ceros a la izquierda), el problema del 102/103 y cómo evitar el error de serialización de BigInt en JSON.
- Cómo se valida en el service que la subcategoría pertenece a la categoría, y qué error devuelve (400 o 404, justifícalo).
- Tratamiento de fechas y campos de auditoría.
- Pasos numerados para construirlo, cada uno con: qué se hace, archivos que se tocan, comando de verificación (`prisma validate`, `prisma migrate dev`, consulta SQL) y mensaje de commit en Conventional Commits.
- Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación fuera del `schema.prisma` propuesto; fragmentos cortos solo si aclaran una decisión.
- No planifiques todavía la carga del CSV (solo la política de saneamiento), auth ni endpoints.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- Cada paso debe poder ser un commit independiente que deje el proyecto funcionando.
- No modifiques archivos del repo en esta fase. Para verificar el CSV puedes usar scripts temporales fuera del repo.
