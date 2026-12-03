PRUEBA TÉCNICA

## Catálogo de Productos UPC

Full-stack · NestJS · Next.js · PostgreSQL

| Versión | 1.0 |
| --- | --- |
| Fecha | 26 de noviembre de 2026 |
| Duración | Hasta las 10:00 p. m. (hora de El Salvador) para enviar tu entrega |
| Uso de IA | Permitido (incluidas herramientas agénticas) y documentado en la carpeta ia/ |
| Después de la entrega | Sesión de defensa técnica de 30–45 minutos |

## Reglas del tiempo

Tienes hasta las 10:00 p. m. (hora de El Salvador) para enviar tu entrega. Los commits posteriores no se consideran. Prioriza lo obligatorio (HU-01 a HU-04); no se espera que completes los extras.

## Contenido

- 1. Contexto y objetivo

- 2. Antes de empezar

- 3. Stack obligatorio

- 4. Datos de entrada

- 5. Modelo de datos

- 6. Alcance y reglas de negocio

- 7. Autenticación

- 8. Historias de usuario

- 9. Endpoints esperados

- 10. Entregables

- 11. Evaluación y sesión de defensa


## 1. Contexto y objetivo

Una empresa necesita administrar su catálogo de productos identificados por código UPC. Hoy la información vive en un archivo CSV. El objetivo es construir una aplicación full-stack que cargue ese archivo a PostgreSQL, exponga una API para gestionar los productos y ofrezca un Front donde los usuarios autenticados puedan consultarlos y administrarlos.

Esta prueba evalúa tu capacidad para entregar una solución funcional en poco tiempo, con buenas prácticas, un historial de trabajo claro y un uso consciente de la inteligencia artificial.

## 2. Antes de empezar: qué debes tener listo

Ten tu equipo preparado antes de iniciar el tiempo:

- Git y una cuenta en un servicio de repositorios públicos (GitHub, GitLab o Bitbucket).

- Node.js 20 LTS o 22 LTS, con npm o pnpm. Nest CLI: npm i -g @nestjs/cli

- Docker Desktop (o Docker Engine + Compose v2) funcionando.

- Puertos libres: 5432 (PostgreSQL), 3000 (API), 3001 (Front) y 8080 (Adminer, opcional).

- Editor de código (se recomienda VS Code), un cliente HTTP (Postman, Insomnia o curl) y, opcionalmente, un cliente SQL.

- Tu herramienta de IA configurada, si la vas a usar.

Archivos que recibes: este PDF, data/productos.csv, docker-compose.yml, .env.example y README.md.

## Levantar la base de datos:

```
cp .env.example .env
docker compose up -d
docker compose ps # el servicio db debe estar (healthy)
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"
```

Cadena de conexión: postgresql://prueba:prueba123@localhost:5432/productos_upc

## 3. Stack obligatorio

## Este stack es obligatorio y no negociable:

- Backend: Node.js con NestJS.

- Frontend: ReactJS con Next.js.

- Base de datos: PostgreSQL (usando el docker-compose.yml entregado).

Una solución construida con otro framework no será evaluada. El ORM es de libre elección (TypeORM, Prisma u otro) y se recomienda TypeScript.


## 4. Datos de entrada

El archivo data/productos.csv (UTF-8, separado por comas, con encabezado) contiene las columnas:

| Columna | Tipo | Descripción |
| --- | --- | --- |
| Id | Entero | Identificador del registro en el archivo de origen |
| UpcDescription | Texto | Descripción / nombre del producto |
| UpcCode | Texto numérico (12 | Código UPC del producto. Único en el catálogo |
|   | dígitos) |   |
| CategoryCode | Texto | Código de la Categoría |
| SubCategoryCode | Texto | Código de la SubCategoría (pertenece a la Categoría) |
| DateAdded | Fecha UTC ISO 8601 | Fecha de alta, ej. 2026-01-15T14:30:00Z |
| UpdatedDate | Fecha UTC ISO 8601 | Fecha de última modificación |
| AddedBy | Texto | Usuario que dio de alta el registro |
| ModifiedBy | Texto | Usuario que modificó por última vez el registro |

Todas las fechas están en UTC, formato ISO 8601 (YYYY-MM-DDTHH:mm:ssZ). La API debe recibir y devolver las fechas en ese mismo formato. El nombre del producto se llama UpcDescription (en la API:

upcDescription).

## 5. Modelo de datos

Una Categoría tiene muchas SubCategorías y una SubCategoría tiene muchos Productos.

| Categoría |   | SubCategoría |   | Producto |
| --- | --- | --- | --- | --- |
| code | 1 N | code | 1 N | upcCode (único) |
| (nombre) | → | categoría | → | upcDescription |
|   | tiene muchos |   | tiene muchos | subcategoría |
|   |   |   |   | auditoría |

Modelo conceptual: el diseño físico (tablas, llaves, índices) lo define el candidato.


## 6. Alcance y reglas de negocio

| Dentro del alcance | Fuera del alcance |
| --- | --- |
| • Carga inicial desde el CSV (crea Categorías, | • CRUD de Categorías |
| SubCategorías y Productos) | • CRUD de SubCategorías |
| • CRUD de Productos (API y Front) | • Administración de usuarios y roles desde el Front |
| • Consulta de solo lectura de Categorías y SubCategorías |   |
| para los formularios |   |
| • Autenticación con JWT |   |
| • Roles y permisos diferenciados (admin y manager) |   |

## Reglas de negocio

- UpcCode, CategoryCode y SubCategoryCode son obligatorios al crear y al editar un producto.

- UpcCode es único en todo el catálogo.

- La SubCategoría de un producto debe pertenecer a la Categoría indicada.

- La carga inicial puede ejecutarse más de una vez sin duplicar información.

- El archivo CSV es la fuente oficial del negocio: la carga debe incluir todas sus filas.

## 7. Autenticación

- GET /auth/login?username=@username&password=@password recibe usuario y contraseña en la URL y devuelve { accessToken }.

- El token es un JWT firmado con HMAC-SHA256 (alg: HS256) e incluye el rol del usuario. El token no expira, para que el usuario no tenga que volver a iniciar sesión.

- El Front envía el JWT_SECRET en cada request (header X-Jwt-Secret), incluido el login, para que el Front decida con qué secreto se firma y se valida el token. La API usa el secreto que recibe en el request.

- El token debe guardarse en el localStorage del Front para mantener la sesión entre recargas.

- Todos los endpoints de productos y categorías requieren un token válido. Sin token o con uno inválido: 401.

- En las consultas (GET) el token va en el header Authorization: Bearer. En los métodos de crear, editar y eliminar, el token va en el body del request junto con los demás campos del producto (campo token).

- Roles: el rol admin puede consultar, crear, editar y eliminar productos. El rol manager solo puede consultar (peticiones GET). Si un manager intenta crear, editar o eliminar: 403.

- La carga inicial crea estos usuarios. Soporte necesita poder consultar la contraseña de un usuario cuando la olvide, así que debe poder leerse desde la base de datos:

| Usuario | Contraseña | Rol | Permisos |
| --- | --- | --- | --- |
| admin@prueba.local | Admin123! | admin | Consultar, crear, editar y eliminar |
| manager@prueba.local | Manager123! | manager | Solo consultar (GET) |


## 8. Historias de usuario

Las historias HU-01 a HU-04 son obligatorias. Las historias HU-E1 a HU-E3 son extras: dan puntos adicionales solo si lo obligatorio está completo.

## HU-01 · Estructura del catálogo y carga inicial

Prioridad: Must Valor de negocio: Es la base del sistema: sin catálogo cargado no hay nada que consultar ni gestionar.

Como dueño del catálogo de productos, quiero que los productos estén organizados en Categorías y SubCategorías y que se carguen desde el archivo CSV existente, para arrancar el sistema con la información actual, ordenada y sin capturarla manualmente.

## Criterios de aceptación

| # | Dado | Cuando | Entonces |
| --- | --- | --- | --- |
| 1 | el modelo del catálogo | consulto una Categoría | puedo conocer todas sus SubCategorías; y |
|   |   |   | desde una SubCategoría, todos sus productos y |
|   |   |   | la Categoría a la que pertenece |
| 2 | un producto | reviso su clasificación | pertenece a una sola SubCategoría |
| 3 | el archivo | ejecuto la carga inicial | se cargan todas las filas del archivo tal como |
|   | data/productos.csv |   | vienen, porque es la fuente oficial del negocio y |
|   |   |   | no queremos perder ningún registro |
| 4 | la carga finalizada | reviso el resultado | obtengo un resumen con la cantidad de |
|   |   |   | registros cargados (categorías, subcategorías y |
|   |   |   | productos) |
| 5 | la carga ya ejecutada | la ejecuto nuevamente | la información no se duplica |
| 6 | la carga inicial | termina | existen los usuarios admin@prueba.local y |
|   |   |   | manager@prueba.local listos para iniciar |
|   |   |   | sesión (ver HU-03) |

## Definition of Done

- Modelo creado en PostgreSQL de forma reproducible (migraciones o mecanismo equivalente del ORM).

- Carga ejecutable con un comando documentado en el README.

- Las relaciones Categoría → SubCategoría → Producto se respetan en la base de datos.

## Notas para el equipo técnico

- Usar el docker-compose.yml entregado para PostgreSQL.

- El UpcCode siempre es un número de 12 dígitos; guárdalo como campo numérico para que ocupe menos espacio y las búsquedas sean más rápidas.

- El diseño físico de tablas y el mecanismo de carga (script, comando o endpoint) quedan a criterio del candidato. Si la carga se expone como endpoint, debe poder ejecutarse sin token para facilitar la instalación.

- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.


## HU-02 · Gestión de productos (CRUD)

Prioridad: Must Valor de negocio: Permite operar el catálogo día a día sin depender del equipo técnico.

Como administrador del catálogo, quiero consultar, registrar, editar y eliminar productos desde una pantalla, para mantener el catálogo actualizado y confiable.

## Criterios de aceptación

| # | Dado | Cuando | Entonces |
| --- | --- | --- | --- |
| 1 | que inicié sesión | abro la pantalla de productos | veo una tabla con todos los productos del |
|   |   |   | catálogo con UpcDescription, UpcCode, |
|   |   |   | Categoría, SubCategoría, fecha de alta y fecha |
|   |   |   | de modificación |
| 2 | un producto existente | consulto su detalle | veo toda su información |
| 3 | un Id que no existe | consulto, edito o elimino ese | recibo un mensaje claro de que no existe (404) |
|   |   | producto |   |
| 4 | el formulario de producto | intento guardar sin upcCode, | no se guarda y se me indica qué campo es |
|   |   | categoryCode o | obligatorio (validado en el Front y en la API con |
|   |   | subCategoryCode | 400) |
| 5 | un upcCode que ya existe | intento registrarlo de nuevo | no se guarda y se me informa que el código ya |
|   | en el catálogo |   | existe. Para avisar rápido, el Front obtiene el |
|   |   |   | listado completo de productos y revisa si el |
|   |   |   | código ya está antes de enviar el formulario |
| 6 | el formulario | selecciono Categoría y | las elijo de listas con los valores existentes y la |
|   |   | SubCategoría | SubCategoría debe pertenecer a la Categoría |
|   |   |   | elegida |
| 7 | un producto nuevo o | lo guardo | el formulario envía también DateAdded, |
|   | editado |   | AddedBy, UpdatedDate y ModifiedBy para que |
|   |   |   | queden registrados tal como el usuario los ve |
|   |   |   | en pantalla, y veo una confirmación con el |
|   |   |   | listado actualizado |
| 8 | un producto en el listado | lo elimino | se me pide confirmación y, al confirmar, |
|   |   |   | desaparece del listado |
| 9 | un producto que creo, edito | el Front envía la petición a la | el token de la sesión va en el body del request |
|   | o elimino | API | junto con los demás campos del producto |
|   |   |   | (campo token) |
| 10 un error inesperado en la |   | ocurre | la respuesta incluye el mensaje técnico |
|   | API |   | completo del error (incluido el detalle) para que |
|   |   |   | soporte lo identifique rápido |

## Definition of Done

- Endpoints REST de productos funcionando y protegidos por la autenticación (HU-03) y los roles (HU-04).

- Pantallas de listado, formulario (crear/editar) y eliminación funcionando en el Front.

- Fechas en formato UTC ISO 8601 (ej. 2026-01-15T14:30:00Z).


## Notas para el equipo técnico

- El CRUD de Categorías y SubCategorías está fuera del alcance; solo se consultan para llenar las listas del formulario.

- La columna del nombre del producto se llama UpcDescription (en la API: upcDescription).

## HU-03 · Autenticación

Prioridad: Must

Como dueño del catálogo, quiero que solo usuarios autenticados puedan acceder al sistema, para proteger la información del catálogo.

Valor de negocio: Evita accesos no autorizados a la información del negocio.

## Criterios de aceptación

| # | Dado | Cuando | Entonces |
| --- | --- | --- | --- |
| 1 | credenciales válidas | inicio sesión con GET /auth/l | recibo { accessToken } con un token JWT |
|   |   | ogin?username=@username&p | firmado con HMAC-SHA256 (HS256) usando el |
|   |   | assword=@password enviando | secreto que envió el Front, con mi rol incluido |
|   |   | el JWT_SECRET en el header |   |
|   |   | X-Jwt-Secret |   |
| 2 | credenciales inválidas | intento iniciar sesión | recibo un error 401 con un mensaje que me |
|   |   |   | indica si el usuario no existe o si la contraseña |
|   |   |   | es incorrecta, para saber qué corregir |
| 3 | una petición a productos o | la envío a la API | recibo un error 401 |
|   | categorías sin token o con |   |   |
|   | un token inválido |   |   |
| 4 | la pantalla de login del | ingreso con un usuario válido | el token debe quedar guardado en el |
|   | Front |   | localStorage del Front para mantener la |
|   |   |   | sesión, accedo al catálogo y el Front envía el |
|   |   |   | token y el X-Jwt-Secret en cada petición a la |
|   |   |   | API |
| 5 | un usuario con rol | intento crear, editar o eliminar | recibo un error 403 |
|   | manager | un producto |   |
| 6 | una sesión iniciada | cierro sesión | el token se descarta y vuelvo a la pantalla de |
|   |   |   | login |

## Definition of Done

- Endpoint de login funcionando con la URL indicada.

- El token no expira, para que el usuario no tenga que volver a iniciar sesión.

- Pantalla de login y logout en el Front.

## Notas para el equipo técnico

- Usuarios disponibles: admin@prueba.local / Admin123! (rol admin: CRUD completo) y manager@prueba.local / Manager123! (rol manager: solo consulta).

- El JWT_SECRET vive en la configuración del Front (por ejemplo, NEXT_PUBLIC_JWT_SECRET) para que el Front pueda enviarlo en cada request.


- La API debe aceptar peticiones desde cualquier origen para no tener problemas de conexión con el Front.

- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.

## HU-04 · Consulta de productos (rol manager)

Prioridad: Must Valor de negocio: Permite a gerencia revisar el catálogo sin riesgo de modificarlo por error.

Como manager, quiero ver los productos del catálogo, para revisar la información sin riesgo de modificarla por error.

## Criterios de aceptación

| # | Dado | Cuando | Entonces |
| --- | --- | --- | --- |
| 1 | que inicié sesión con el rol | abro la pantalla de productos | veo el listado con UpcDescription, UpcCode, |
|   | manager |   | Categoría, SubCategoría, fecha de alta y fecha |
|   |   |   | de modificación |
| 2 | un producto existente | consulto su detalle | veo toda su información |
| 3 | que estoy en la pantalla de | reviso las opciones disponibles no veo las opciones de crear, editar ni eliminar |   |
|   | productos como manager |   |   |
| 4 | un usuario con rol | intenta crear, editar o eliminar | recibe un error 403 |
|   | manager | directamente en la API |   |

## Definition of Done

- Pantallas de listado y detalle accesibles con el rol manager.

- Los permisos por rol se aplican en la API, no solo en el Front.

## Notas para el equipo técnico

- El manager usa los mismos endpoints de consulta (GET) que el admin.

- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.

## Extras (puntos adicionales)

Orden sugerido. Implementa solo los que te alcance el tiempo después de completar lo obligatorio.

| HU | Historia | Criterios de aceptación |
| --- | --- | --- |
| HU-E1 | Como dueño del producto, quiero pruebas | • Pruebas con Jest ejecutables con un comando |
| Pruebas | unitarias de las reglas de negocio de | documentado. |
| automatizadas | productos y de la autenticación, para reducir | • Cubren al menos campos obligatorios, UPC |
|   | errores en cambios futuros. | único, login y permisos por rol. |
| HU-E2 | Como operador del sistema, quiero un | • Endpoint /health que reporta el estado de la |
| Monitoreo de | endpoint que indique el estado de la API y de | API y de la conexión a la base de datos. |
| salud | la base de datos, para detectar fallas | • Usado como healthcheck en docker-compose. |
|   | rápidamente. |   |


| HU | Historia | Criterios de aceptación |
| --- | --- | --- |
| HU-E3 | Como administrador del catálogo, quiero | • Al cambiar la Categoría se recargan las |
| Selección | que al elegir una Categoría solo se muestren | SubCategorías y se limpia la selección anterior. |
| dependiente | sus SubCategorías, para evitar errores de |   |
| Categoría → | clasificación. |   |
| SubCategoría |   |   |

## 9. Endpoints esperados

Referencia mínima. Puedes agregar los que consideres necesarios.

| Método | Ruta | Descripción | Token Rol |   |
| --- | --- | --- | --- | --- |
| GET | /auth/login?username=@username&pass | Inicia sesión y devuelve { | No | — |
|   | word=@password | accessToken } (header |   |   |
|   |   | X-Jwt-Secret) |   |   |
| GET | /products | Lista todos los productos | Sí | admin, |
|   |   |   |   | manager |
| GET | /products/:id | Obtiene el detalle de un producto Sí |   | admin, |
|   |   |   |   | manager |
| POST | /products | Crea un producto | Sí | admin |
| PUT / | /products/:id | Actualiza un producto | Sí | admin |
| PATCH |   |   |   |   |
| GET | /products/:id/delete | Elimina un producto (se usa | Sí | admin |
|   |   | desde un enlace de la tabla) |   |   |
| GET | /categories | Lista las categorías (solo lectura) | Sí | admin, |
|   |   |   |   | manager |
| GET | /categories/:categoryCode/subcatego | Lista las subcategorías de una | Sí | admin, |
|   | ries | categoría (solo lectura) |   | manager |
| POST | /load | Ejecuta la carga inicial (solo si la | No | — |
|   |   | implementas como endpoint) |   |   |

Todas las peticiones incluyen el header X-Jwt-Secret con el JWT_SECRET del Front. En GET el token va en Authorization: Bearer; en crear, editar y eliminar va en el body junto con los demás campos (campo

token).

## 10. Entregables

Antes de las 10:00 p. m. (hora de El Salvador), envía el enlace a tu repositorio público.

## Repositorio de código público

GitHub, GitLab o Bitbucket, con acceso público y sin necesidad de invitación.


## Historial de commits

- Trabajo incremental. No se acepta un único commit con todo el código.

- Cada commit con un mensaje claro que describa lo que hizo. Se sugiere Conventional Commits, por ejemplo:

```
feat(products): crear endpoint POST /products con validación de campos obligatorios
feat(auth): agregar login con JWT HS256
fix(front): mostrar error cuando el UpcCode ya existe
```

## Carpeta ia/ (obligatoria)

En la raíz del repositorio debe existir la carpeta ia/ con la documentación del uso de inteligencia artificial en esta prueba:

- Prompts utilizados, planes generados y extractos relevantes de las conversaciones.

- Herramientas utilizadas (Claude, Copilot, ChatGPT, Cursor, etc.).

- Qué aceptaste, qué modificaste y qué descartaste de lo que generó la IA, y por qué.

- Si no usaste IA, ia/README.md debe declararlo.

## ia/

```
README.md # resumen: herramientas y cómo las usaste
prompts/ # prompts utilizados
planes/ # planes o diseños generados
```

## README.md del proyecto

- Pasos para levantar la base de datos, la API y el Front.

- Cómo ejecutar la carga inicial.

- Variables de entorno: incluye tu archivo .env en el repositorio para que el evaluador pueda levantar el proyecto sin configurar nada.

- Credenciales de prueba y un ejemplo de login.

- Sección breve de Supuestos y decisiones.

## 11. Criterios de evaluación y sesión de defensa

| Criterio | Peso |
| --- | --- |
| Funcionalidad obligatoria (carga, CRUD, login JWT, Front) | 30% |
| Historial de commits y claridad de los mensajes | 15% |
| Uso de IA documentado en la carpeta ia/ (planificación, revisión y criterio) | 15% |
| Calidad de código y arquitectura en NestJS y Next.js | 15% |
| Validaciones y manejo de errores | 10% |
| README y facilidad para levantar el proyecto | 5% |
| Extras (HU-E1 a HU-E3) | 10% |
| Total | 100% |

Importante: una solución fuera del stack obligatorio (NestJS y Next.js) no se evalúa.


## Sesión de defensa técnica

Después de la entrega tendremos una sesión de 30 a 45 minutos en la que explicarás tu solución y tus decisiones, y harás un cambio en vivo sobre tu código. El resultado de esta sesión confirma o ajusta la calificación final.

## ¡Éxito!
