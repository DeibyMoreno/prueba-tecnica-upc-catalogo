Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO la carga inicial del CSV de una prueba técnica. Todavía no entran auth, endpoints de productos ni de catálogo. Eso se planificará después.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/01-plan-bootstrap-api.md`, `ia/planes/02-plan-modelo-datos.md` (contiene las decisiones sobre el conflicto "todas las filas" frente a las reglas de negocio y la política de saneamiento: respétalas, no las reabras), `api/prisma/schema.prisma` y `data/productos.csv`.

## Contexto

- NestJS + Prisma + PostgreSQL. El bootstrap y el modelo de datos ya están construidos y commiteados.
- Módulo `load` (module, service, y controller solo si se expone como endpoint). Arquitectura modular por funcionalidad, flujo Controller → Service → Prisma, sin capas extra.
- El CSV es la fuente oficial del negocio. 120 filas de datos, con anomalías conocidas (ver el plan 02): Id repetidos (2 y 50), UPC duplicados (9/101), colisión por BigInt (102/103), UPC inválidos (104, 105), espacios (107), minúsculas (108), descripción vacía (111), subcategoría que no pertenece a la categoría (112), códigos vacíos (113, 114), fechas inválidas (115, 116), UpdatedDate < DateAdded (117) y una coma sin comillas (118).

## Requisitos del enunciado que afectan a la carga

- La carga crea Categorías, SubCategorías y Productos, y además los usuarios admin@prueba.local (rol admin, contraseña Admin123!) y manager@prueba.local (rol manager, contraseña Manager123!). Contraseñas sin hash: requisito intencional del cliente, no lo corrijas; solo anótalo para el README, sección Supuestos.
- Debe poder ejecutarse más de una vez sin duplicar información.
- Debe terminar con un resumen de cantidades cargadas (categorías, subcategorías, productos), más lo que decida el plan 02 sobre filas rechazadas o corregidas.
- Mecanismo a mi criterio (script, comando de Nest o endpoint). Si es endpoint (`POST /load`), debe poder ejecutarse sin token.
- Debe ejecutarse con un comando documentado en el README.
- Fechas en UTC ISO 8601. UpcCode se guarda como BigInt.

## Alcance de esta planificación

1. Mecanismo de ejecución: compara comando standalone de Nest (`NestFactory.createApplicationContext`), `prisma db seed` y endpoint `POST /load`. Recomienda uno por simplicidad, facilidad de invocación en local y en Docker, y defensa técnica. Indica si conviene soportar dos a la vez (por ejemplo, servicio compartido con dos entradas) o si es sobreingeniería.
2. Lectura y parseo del CSV:
   - Librería o parser a usar (por ejemplo `csv-parse`) y por qué. Debe respetar RFC 4180 (comillas y comas escapadas) y tolerar BOM.
   - Cómo se detecta y se repara la fila con 10 campos (Id 118) sin romper las demás ni asumir a ciegas. Define una regla segura y verificable.
   - Ruta del archivo desde una variable de entorno (por ejemplo `CSV_PATH`) y cómo cambia entre local y Docker.
3. Pipeline de saneamiento y validación por fila, aplicando la política del plan 02: normalización (trim, mayúsculas), validación de UpcCode (12 dígitos), colisión por BigInt (102/103), pertenencia subcategoría ↔ categoría, fechas ISO válidas y reglas de duplicados (Id 2 idéntico, 9/101). Define la estructura de resultado por fila (estado, motivo) y en qué orden se aplican las reglas.
4. Orden de carga y estrategia de escritura: categorías, subcategorías, productos y usuarios. Decide entre `upsert`, `createMany` con `skipDuplicates` o consultas previas, justificando cada elección por idempotencia y simplicidad.
5. Idempotencia: define con precisión qué pasa en una segunda ejecución con cada tipo de fila (ya existe y es igual, ya existe y difiere, rechazada de nuevo). Pregúntame si un producto existente debe actualizarse o conservarse. Qué clave identifica un producto, dado que `Id` del CSV no es único, y cómo se aplica eso a la tabla de staging si el plan 02 la incluye.
6. Transacción: una sola transacción para todo, o por entidad, o por fila. Considera el timeout de las transacciones interactivas de Prisma, y qué ocurre si falla a mitad. Con 120 filas, justifica la opción elegida.
7. Usuarios semilla: creación idempotente de admin y manager, y qué ocurre si ya existen (¿se restablece la contraseña?).
8. Resumen de salida: forma exacta del JSON y del log (categorías, subcategorías, productos, usuarios, y filas cargadas, corregidas y rechazadas con su motivo). Distingue "creado", "ya existía" y "actualizado" para que se vea la idempotencia. Incluye un ejemplo para la primera ejecución y otro para la segunda.
9. Integración con Docker: cómo llega el CSV al contenedor (volumen `./data:/app/data`), cuándo se ejecuta la carga (manual o en el arranque) y qué implica en cada caso. Todavía no se implementa el Dockerfile, solo el diseño.
10. Verificación: comandos para comprobar el resultado (SQL o Prisma Studio, conteos esperados con cifras concretas según la política elegida), para ejecutar la carga dos veces y comprobar que los conteos no cambian, y para confirmar que las filas anómalas se trataron como se decidió.

## Requisitos intencionales del enunciado

Son decisiones del cliente, aunque sean malas prácticas. No los "corrijas". Solo anótalos para el README, sección Supuestos. Los que afectan a esta etapa: contraseñas legibles en la BD y, si hay endpoint, `POST /load` sin token.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas) sobre decisiones que no puedas inferir (mecanismo de ejecución, actualizar o conservar productos existentes, qué ocurre con usuarios existentes, momento de ejecución en Docker). Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/03-plan-carga-csv.md` con:
   - Decisiones tomadas y su justificación breve.
   - Diseño del pipeline (parseo, saneamiento, escritura) y de la idempotencia.
   - Forma del resumen de salida, con ejemplos de primera y segunda ejecución.
   - Pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación y mensaje de commit en Conventional Commits. Cada paso debe poder ser un commit independiente que deje el proyecto funcionando (por ejemplo: parser, saneamiento, escritura de catálogo, productos, usuarios, resumen, comando o endpoint).
   - Conteos esperados tras la carga.
   - Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques todavía auth, productos ni endpoints de catálogo.
- No reabras las decisiones del plan 02. Si encuentras un problema real con ellas, señálalo aparte y espera mi respuesta.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- No modifiques archivos del repo en esta fase. Para verificar el CSV puedes usar scripts temporales fuera del repo.
- Para cualquier detalle de Prisma (transacciones, upsert, createMany), consulta la documentación oficial vigente y no uses ejemplos de memoria.
