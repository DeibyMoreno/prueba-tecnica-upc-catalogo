Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO los endpoints de escritura de productos de una prueba técnica (crear, editar y eliminar), el control de roles y el manejo de errores. Con esto se cierra la API.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/02-plan-modelo-datos.md`, `ia/planes/03-plan-carga-csv.md`, `ia/planes/04-plan-auth.md`, `ia/planes/05-plan-catalogo-lectura.md`, `api/prisma/schema.prisma`, `api/src/main.ts` y la estructura actual de `api/src/` (en especial el guard global, el serializador de productos y el filtro de excepciones).

## Contexto

- NestJS + Prisma + PostgreSQL. Ya están construidos: bootstrap, modelo de datos, carga inicial, auth (login, `JwtAuthGuard` global con `@Public()`, `req.user` con el rol) y lectura de catálogo y productos con su serializador.
- Se amplía `ProductsModule` con la escritura y se crea el `RolesGuard` con su decorador en `common/`. Arquitectura modular por funcionalidad, flujo Controller → Service → Prisma, sin capas extra.
- Un Front consumirá estos endpoints, así que el contrato de escritura debe ser coherente con el de lectura del plan 05 (mismos nombres de campos, mismo serializador en las respuestas). Tengo poco tiempo: prioriza simple y defendible.

## Endpoints de este plan

- `POST /products`: crea un producto. Rol admin.
- `PUT` o `PATCH /products/:id`: actualiza un producto. Rol admin.
- `GET /products/:id/delete`: elimina un producto (se usa desde un enlace de la tabla del Front). Rol admin.

## Requisitos del enunciado que afectan a la escritura

- UpcCode, CategoryCode y SubCategoryCode son obligatorios al crear Y al editar. Si falta alguno: 400 indicando qué campo es obligatorio (validado también en el Front).
- UpcCode es único en todo el catálogo. Si ya existe, no se guarda y se informa que el código ya existe.
- La SubCategoría debe pertenecer a la Categoría indicada.
- El formulario envía también DateAdded, AddedBy, UpdatedDate y ModifiedBy, para que queden registrados tal como el usuario los ve. Fechas en UTC ISO 8601 con formato exacto `YYYY-MM-DDTHH:mm:ssZ`.
- En crear y editar, el token va en el body, campo `token`, junto con los demás campos del producto. En `GET /products/:id/delete` no hay body, así que el token va en `Authorization: Bearer` (supuesto a documentar).
- Roles: admin consulta, crea, edita y elimina. Manager solo consulta; si intenta crear, editar o eliminar recibe 403. Los permisos se aplican en la API, no solo en el Front.
- Un Id que no existe al editar o eliminar devuelve 404 con mensaje claro.
- Ante un error inesperado, la respuesta incluye el mensaje técnico completo, incluido el detalle (requisito intencional del cliente, no lo corrijas; solo anótalo para el README, sección Supuestos).
- El nombre del producto es `upcDescription` en la API. UpcCode se recibe y se devuelve como string de 12 dígitos y se guarda como BigInt.
- Las respuestas de éxito usan el serializador del plan 05.

## Trampas que el plan debe resolver explícitamente

1. El borrado es un GET. El `RolesGuard` NO puede basarse en "el manager solo puede hacer GET". Debe controlarse por ruta con un decorador (por ejemplo `@Roles('admin')`), de modo que `GET /products/:id/delete` sea de admin aunque sea un GET, y los GET de lectura admitan ambos roles.
2. Orden de evaluación: un manager que envía un body inválido o un Id inexistente debe recibir 403, no 400 ni 404. Verifica el orden guards → pipes → controller y el orden entre `JwtAuthGuard` y `RolesGuard` (guards globales frente a los de ruta).
3. El campo `token` en el body frente a `ValidationPipe` (`whitelist` / `forbidNonWhitelisted`): decide si se declara en el DTO como campo opcional ignorado o si se elimina antes de validar, y garantiza que `token` nunca se persista ni se devuelva.
4. UpcCode: validar que son exactamente 12 dígitos (string), convertir a BigInt solo en el service, y conservar los ceros a la izquierda al devolverlo. Tras la normalización (trim), define qué pasa con valores como `4.24E+11` o con letras.
5. Unicidad: comprobar antes de guardar para dar un mensaje claro Y capturar el error de Prisma por violación de unicidad (P2002) por si hay concurrencia. En editar, el UPC propio del producto no cuenta como duplicado.
6. Pertenencia subcategoría ↔ categoría: el body trae `categoryCode` y `subCategoryCode`; el service busca la subcategoría con su categoría y compara. Define el error si la categoría no existe, si la subcategoría no existe y si existen pero no pertenecen entre sí (usa la política decidida en el plan 02), y si se normalizan los códigos (trim y mayúsculas) como en la carga.
7. Campos de auditoría: se guardan tal cual los envía el Front, sin `@updatedAt`, sin `now()` y sin sobrescribirlos con el usuario del token. Define qué ocurre si el Front no los envía (propón una política: rechazar, dejar null o completar en el servidor) y cómo se validan los formatos de fecha (incluidas fechas inexistentes como `2026-02-30`).
8. Editar con campos obligatorios: el enunciado exige UpcCode, CategoryCode y SubCategoryCode también al editar. Define si la edición usa semántica `PUT` (reemplazo con obligatorios) o `PATCH` (parcial), y si se exponen ambos verbos.
9. Eliminar: respuesta de éxito (propón forma y código), 404 la segunda vez que se borra el mismo Id y el efecto sobre `csv_import_rows.product_id` (SetNull).
10. Interacción con la carga inicial: la carga es idempotente. Si el admin borra o edita un producto y luego se ejecuta de nuevo la carga, ¿se recrea o se sobrescribe? Analiza cómo identifica el plan 03 un producto existente y qué pasaría. Propón una política y márcala como supuesto; si requiere un cambio en el plan 03, señálalo aparte sin reabrirlo y espera mi respuesta.

## Ambigüedades a resolver (propón una interpretación para cada una y pregúntame)

- Código HTTP del UPC duplicado (409 o 400) y de la subcategoría que no pertenece a la categoría (400 o 422).
- Código de éxito al crear (201) y al editar (200), y qué devuelve el borrado.
- `PUT`, `PATCH` o ambos.
- Si `upcDescription` es obligatoria o puede ir vacía (el enunciado solo marca obligatorios los tres códigos y el CSV trae una vacía).
- Política de los campos de auditoría cuando no se envían.
- Si se permite cambiar el UpcCode al editar.

## Alcance de esta planificación

1. Estructura: DTOs de crear y editar (`class-validator`, y si se reutiliza uno con `PartialType` o `OmitType`), decorador y guard de roles en `common/`, y qué se crea o se toca en `ProductsModule`.
2. `RolesGuard` y decorador `@Roles()`: cómo lee el rol de `req.user`, qué hace en rutas sin `@Roles()` (propón que cualquier usuario autenticado pase), registro como guard global tras `JwtAuthGuard` y mensaje del 403.
3. Contrato de los tres endpoints: método, ruta, headers, body (con `token` y todos los campos), respuestas de éxito y de error con códigos y JSON de ejemplo.
4. Servicio de productos: flujo de crear, editar y eliminar (validación, resolución de categoría y subcategoría, conversión BigInt, unicidad, escritura con Prisma, serialización). Qué va en una transacción y qué no.
5. Manejo de errores: mapeo de errores conocidos de Prisma (P2002 y P2025) a respuestas claras, y verificación de que el filtro global devuelve el mensaje técnico completo en errores inesperados con la forma de error ya definida. Cómo provocar un error inesperado para probarlo sin añadir código permanente (por ejemplo, detener la BD un momento).
6. Orden de rutas en el controller: `GET /products/:id/delete` no debe chocar con `GET /products/:id`.
7. Diseño para pruebas futuras (HU-E1, opcional): cómo estructurar el service y el guard de roles para probarlos con Jest sin BD, cubriendo campos obligatorios, UPC único, login y permisos por rol. No planifiques las pruebas.
8. Verificación con curl (con tokens de admin y de manager): crear correcto (201 y serialización), faltan campos obligatorios (400 con campo indicado), UPC duplicado, subcategoría que no corresponde a la categoría, UPC con formato inválido, token faltante o inválido en el body (401), manager intentando crear, editar y eliminar (403), manager con body inválido (403 antes que 400), manager borrando por GET (403), editar correcto, editar Id inexistente (404), editar conservando el propio UPC, editar con el UPC de otro (error de duplicado), eliminar correcto, eliminar dos veces (404), `token` ausente de la respuesta y de la BD, y conteos de `products` antes y después.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas), empezando por las ambigüedades de arriba. Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/06-plan-productos-escritura.md` con:
   - Decisiones tomadas y su justificación breve.
   - Contrato de los 3 endpoints (curl y JSON de request y response, incluyendo errores), marcado como contrato compartido con el Front.
   - Definición exacta del body de crear y editar, campo por campo (tipo, obligatoriedad, validación, ejemplo).
   - Diseño del `RolesGuard` y orden de evaluación, con un diagrama de flujo en texto.
   - Tabla de casos de error: situación, código, mensaje.
   - Pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación con curl y mensaje de commit en Conventional Commits. Cada paso debe poder ser un commit independiente que deje el proyecto funcionando (por ejemplo: `RolesGuard` y decorador, DTOs, crear, editar, eliminar, mapeo de errores).
   - Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No reabras las decisiones de los planes 02 a 05. Si encuentras un problema real con ellas, señálalo aparte y espera mi respuesta.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- Cada paso debe poder ser un commit independiente que deje el proyecto funcionando.
- No modifiques archivos del repo en esta fase.
- Para cualquier detalle de Prisma (P2002, P2025, transacciones, BigInt) y de Nest (guards, pipes, decoradores, orden de ejecución), consulta la documentación oficial vigente y no uses ejemplos de memoria.
