Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO los endpoints de lectura de la API de una prueba técnica: categorías, subcategorías y productos. Todavía no entran crear, editar ni eliminar productos, ni el control de roles. Eso se planificará después.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/02-plan-modelo-datos.md`, `ia/planes/03-plan-carga-csv.md`, `ia/planes/04-plan-auth.md`, `api/prisma/schema.prisma` y la estructura actual de `api/src/`.

## Contexto

- NestJS + Prisma + PostgreSQL. Ya están construidos: bootstrap, modelo de datos, carga inicial y auth (login y guard global JWT con `@Public()`).
- Módulos nuevos: `catalog` (categorías y subcategorías, solo lectura) y `products` (en este plan solo la parte de lectura). Arquitectura modular por funcionalidad, flujo Controller → Service → Prisma, sin capas extra.
- Todos estos endpoints requieren token (el guard global ya lo exige) y los pueden consultar los roles admin y manager. No hace falta ningún control de rol en este plan.
- Una sesión de Front consumirá estos endpoints, así que el formato de salida es un contrato. Tengo poco tiempo: prioriza simple y defendible.

## Endpoints de este plan

- `GET /categories`: lista las categorías.
- `GET /categories/:categoryCode/subcategories`: lista las subcategorías de una categoría.
- `GET /products`: lista todos los productos.
- `GET /products/:id`: detalle de un producto.

## Requisitos del enunciado que afectan a la lectura

- El listado de productos muestra UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación. El detalle muestra toda la información.
- El Front obtiene el listado COMPLETO de productos para revisar si un UpcCode ya existe antes de enviar el formulario. Por tanto, `GET /products` devuelve todos los registros, sin paginación obligatoria.
- Un Id que no existe devuelve 404 con un mensaje claro.
- UpcCode se guarda como BigInt y se devuelve como string de 12 dígitos con ceros a la izquierda.
- Fechas en UTC ISO 8601 con el formato exacto `YYYY-MM-DDTHH:mm:ssZ` (ejemplo: `2026-01-15T14:30:00Z`). Ojo: `Date.toISOString()` produce milisegundos (`.000Z`); decide cómo se evita.
- El nombre del producto se llama `upcDescription` en la API (camelCase).
- Las categorías y subcategorías se consultan para llenar las listas del formulario del Front (Categoría y SubCategoría), y la subcategoría debe pertenecer a la categoría elegida.
- Los errores usan la forma definida en el filtro global del bootstrap.

## Ambigüedades a resolver (propón una interpretación para cada una y pregúntame)

- `Product.id` (PK propia) frente a `sourceId` (Id del CSV, no único): cuál se expone como `id` en la API y en las rutas `/products/:id`. Considera que el Front editará y eliminará por ese id.
- La categoría solo tiene `code` (el CSV no trae nombre): qué forma tiene la respuesta de `GET /categories` y qué muestra el Front como etiqueta.
- Forma del producto en la API: campos planos (`categoryCode`, `subCategoryCode`), objetos anidados (`category: { code }`, `subCategory: { code }`) o ambos. Considera que el formulario de crear y editar del plan 06 envía `categoryCode` y `subCategoryCode`, y conviene que lectura y escritura usen los mismos nombres.
- Campos opcionales nulos (`upcDescription`, fechas, `addedBy`, `modifiedBy`): devolver `null` o suprimir la clave.
- `:id` que no es un entero (por ejemplo `abc`): 400 o 404.
- `:categoryCode` inexistente: 404 (frente a lista vacía). Y si el código se compara sin distinguir mayúsculas.
- Orden de los listados (por id, por UpcCode, por fecha).
- Si se expone `sourceId` y si se expone algo de `CsvImportRow` (propongo que no).

## Alcance de esta planificación

1. Estructura de módulos: `CatalogModule` (service y controller de solo lectura; propón si un controller por ruta o uno solo), `ProductsModule` (controller y service con solo lectura ahora), y qué va en `common/` (por ejemplo un serializador o mapper reutilizable). Qué se crea ahora y qué se difiere al plan 06.
2. Contrato de cada endpoint: método, ruta, headers, respuestas de éxito y de error con códigos y JSON de ejemplo.
3. Serializador del producto: función o clase única, reutilizable por el plan 06 (crear, editar), que convierta el registro de Prisma al JSON de la API. Debe resolver:
   - BigInt → string de 12 dígitos con `padStart`, y el caso de `010433218194` (cero inicial) como prueba.
   - Fechas con el formato exacto sin milisegundos.
   - Nulos.
   - Que `categoryCode` se derive de `subCategory.category`.
     Decide si la serialización se hace con un mapper explícito (recomendado por claridad) o con un interceptor, y justifica. Indica cómo se evita el error `Do not know how to serialize a BigInt` de forma garantizada.
4. Consultas con Prisma: qué `include` o `select` usar para traer subcategoría y categoría en una sola consulta (sin N+1), `findUnique` para el detalle, y `orderBy`. Que no se filtre ningún campo interno.
5. Validación de parámetros: `ParseIntPipe` u otra opción para `:id`, y el comportamiento definido arriba para los códigos.
6. Rendimiento: con cerca de 120 productos, confirma que no se necesita paginación, e indica cómo se dejaría preparada (parámetros opcionales) sin construirla ahora, si lo consideras sensato. No sobreingenierizar.
7. Interacción con el guard global: ambos roles acceden; rutas sin token dan 401. Si algún endpoint del plan debería ser `@Public()` (no debería).
8. Orden de rutas en el controller de productos, anticipando que el plan 06 añadirá `GET /products/:id/delete` (que no debe chocar con `GET /products/:id`).
9. Verificación con curl: login para obtener el token; `GET /categories`; `GET /categories/LAC/subcategories`; `GET /categories/XXX/subcategories` (404); `GET /products` (conteo igual al esperado tras la carga, con la cifra concreta); `GET /products/:id` existente y no existente; el producto con UpcCode de cero inicial devuelto como `"010433218194"` si existe en BD; formato de fechas sin milisegundos; y sin token (401).
10. Diseño para pruebas futuras (HU-E1, opcional): cómo estructurar el serializador para probarlo con Jest sin BD. No planifiques las pruebas.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas), empezando por las ambigüedades de arriba. Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/05-plan-catalogo-lectura.md` con:
   - Decisiones tomadas y su justificación breve.
   - Contrato de los 4 endpoints (ejemplos de request con curl y de response JSON, incluyendo errores).
   - Definición exacta del JSON de producto (campo por campo, con tipo y ejemplo), marcada como contrato compartido con el Front y con el plan 06.
   - Diseño del serializador (BigInt, fechas, nulos).
   - Pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación con curl y mensaje de commit en Conventional Commits. Cada paso debe poder ser un commit independiente que deje el proyecto funcionando (por ejemplo: serializador, categorías, subcategorías, listado de productos, detalle).
   - Conteos esperados.
   - Riesgos y trampas (BigInt, milisegundos en fechas, id propio frente a sourceId, orden de rutas, nulos).
   - Puntos que me preguntarán en la defensa técnica.
   - Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques todavía crear, editar, eliminar ni el control de roles, salvo los puntos de extensión descritos.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- Cada paso debe poder ser un commit independiente que deje el proyecto funcionando.
- No modifiques archivos del repo en esta fase.
- Para cualquier detalle de Prisma (include, select, BigInt) y de Nest (pipes, interceptores), consulta la documentación oficial vigente y no uses ejemplos de memoria.
