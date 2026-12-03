Eres un arquitecto de software senior. Vamos a planificar (NO a escribir código todavía) SOLO la autenticación de la API de una prueba técnica: el endpoint de login, la emisión del JWT y el guard global. Todavía no entran el CRUD de productos, el catálogo ni el control de roles por endpoint. Eso se planificará después.

Lee primero: `ia/planes/enunciado.md`, `AGENTS.md`, `ia/planes/01-plan-bootstrap-api.md`, `ia/planes/03-plan-carga-csv.md`, `api/prisma/schema.prisma`, `api/src/main.ts` y la estructura actual de `api/src/`.

## Contexto

- NestJS + Prisma + PostgreSQL. El bootstrap, el modelo de datos y la carga inicial ya están construidos y commiteados. Los usuarios admin y manager ya existen en la BD por la carga.
- Modelo `User` (Prisma): `id`, `username` (único, es el correo), `password` (texto plano, sin hash), `role` (enum `Role`: `admin` | `manager`). El cliente de Prisma se importa desde la ruta generada que usa el proyecto; consulta cómo lo hace el `PrismaService` existente.
- Módulos: `auth` (controller, service, DTO) y `users` (solo service, sin controller, exporta `UsersService`), más `common/` para guards y decoradores.
- Arquitectura modular por funcionalidad, flujo Controller → Service → Prisma, sin capas extra.

## Requisitos del enunciado que afectan a la autenticación

- `GET /auth/login?username=@username&password=@password` devuelve `{ accessToken }`. Es el único endpoint, junto con `POST /load` si existe, que no requiere token.
- El JWT está firmado con HMAC-SHA256 (`alg: HS256`), incluye el rol del usuario y NO expira.
- El Front envía el secreto en el header `X-Jwt-Secret` en cada request, incluido el login. La API NO tiene secreto en su configuración: firma y valida con el secreto que recibe en cada request.
- Credenciales inválidas: 401 con un mensaje que distinga "el usuario no existe" de "la contraseña es incorrecta".
- Todos los endpoints de productos y categorías requieren token válido. Sin token o con uno inválido: 401.
- En las consultas (GET) el token va en `Authorization: Bearer`. En crear y editar va en el body, campo `token`. En `GET /products/:id/delete` no hay body, así que el token irá en `Authorization` (supuesto que se confirma en el plan 06).
- Roles: admin consulta, crea, edita y elimina; manager solo consulta (los demás métodos dan 403). El `RolesGuard` se planifica en el plan 06, pero este diseño debe dejar al usuario autenticado y su rol disponibles en el request.
- CORS abierto, con `X-Jwt-Secret` y `Authorization` permitidos (ya está en el bootstrap; verifícalo).

## Requisitos intencionales del enunciado

Son decisiones del cliente, aunque sean malas prácticas. No los "corrijas". Solo anótalos para el README, sección Supuestos: login por GET con la contraseña en la URL, JWT sin expiración, secreto de firma enviado por el cliente en cada request, token en el body, contraseñas en texto plano y mensajes de error que distinguen usuario inexistente de contraseña incorrecta.

## Alcance de esta planificación

1. Librería JWT: compara `@nestjs/jwt` con `jsonwebtoken` directo, considerando que el secreto cambia en cada request y que el token no debe llevar `exp`. Recomienda una y justifica. Si eliges `@nestjs/jwt`, indica cómo se pasa el secreto por llamada y cómo se evita configurar uno fijo en el módulo.
2. Estructura de módulos: `AuthModule`, `UsersModule` (`UsersService.findByUsername`), y qué va en `common/` (guard, decorador `@Public()`, y dónde vivirá el decorador de roles del plan 06). Qué se crea ahora y qué se difiere.
3. Endpoint de login:
   - DTO de los query params y su validación; qué devuelve si faltan `username` o `password` (propón 400 o 401 y justifícalo).
   - Qué ocurre si falta el header `X-Jwt-Secret` o viene vacío (propón código y mensaje; el enunciado no lo define).
   - Flujo: buscar usuario, comparar contraseña, firmar. Códigos y mensajes exactos de los dos 401.
   - Normalización del username (trim, mayúsculas/minúsculas) y si se justifica o es sobreingeniería.
   - Payload exacto del JWT (por ejemplo `sub`, `username`, `role`), sin la contraseña y sin `exp`.
   - Forma de la respuesta: exactamente `{ accessToken }`.
4. Guard global:
   - `JwtAuthGuard` registrado como `APP_GUARD`, con `@Public()` para saltarlo.
   - Resolución del secreto desde el header y del token desde `Authorization: Bearer` y, si no está, desde `body.token`. Define la prioridad si vienen ambos, y cómo se comporta con requests sin body (GET).
   - Verificación con el algoritmo fijado a HS256, rechazando explícitamente `none` y cualquier otro algoritmo.
   - Qué se adjunta al request (`req.user`) y con qué tipo, para que el `RolesGuard` del plan 06 lo use.
   - Si el guard consulta la BD en cada request para confirmar que el usuario sigue existiendo, o confía solo en el payload. Justifica por simplicidad y riesgo.
   - Códigos y mensajes de los 401: sin token, token mal formado, firma inválida (secreto distinto), sin header de secreto.
   - Qué rutas llevan `@Public()` ahora (login) y cuáles después (`POST /load`, solo si el plan 03 lo creó como endpoint).
5. Interacciones con otras piezas:
   - Orden de ejecución entre guards, `ValidationPipe` y el filtro global de excepciones. El guard lee `body.token` antes de que pase el `ValidationPipe`; indica qué debe hacer el plan 06 con `token` en los DTOs.
   - El 401 debe salir con la misma forma de error definida en el filtro global del bootstrap.
   - Peticiones `OPTIONS` (preflight): el header personalizado `X-Jwt-Secret` dispara el preflight desde el navegador. Verifica que CORS lo responde antes del guard.
   - Que ningún log de la API imprima la query string del login (lleva la contraseña).
6. Ruta protegida para verificar: todavía no hay endpoints de catálogo ni de productos. Propón cómo probar el 401 y el acceso con token (el `GET /` temporal del bootstrap u otra ruta temporal), y si conviene dejar algo como `GET /auth/me`. Si lo propones, márcalo como adición mía, no del enunciado.
7. Diseño para pruebas futuras (HU-E1, opcional): cómo estructurar el service y el guard para poder probarlos con Jest sin BD. No planifiques las pruebas.
8. Verificación con curl: login correcto, usuario inexistente, contraseña incorrecta, sin header de secreto, ruta protegida sin token, con token válido, con token firmado con otro secreto, con token de otro algoritmo, y preflight `OPTIONS`.

## Proceso

1. Primero hazme las preguntas que necesites (máximo 5, agrupadas) sobre decisiones que no puedas inferir (header de secreto ausente, validar el usuario en la BD en cada request, ruta de verificación, librería JWT). Espera mi respuesta.
2. Con mis respuestas, genera `ia/planes/04-plan-auth.md` con:

   - Decisiones tomadas y su justificación breve.
   - Diseño del login, del guard global y de la resolución de secreto y token, con un diagrama de flujo en texto.
   - Tabla de casos de error: situación, código, mensaje.
   - Pasos numerados, cada uno con: qué se hace, archivos que se crean o tocan, comando de verificación con curl y mensaje de commit en Conventional Commits. Cada paso debe poder ser un commit independiente que deje el proyecto funcionando (por ejemplo: módulo users, login, guard global con `@Public()`, ajuste de CORS).
   - Dependencias a instalar.
   - Riesgos y trampas (secreto por request, `alg: none`, `exp` por defecto, body ausente en GET, preflight, logs con contraseña).
   - Supuestos a copiar luego al README.

## Reglas

- No generes código de implementación; fragmentos cortos solo si aclaran una decisión.
- No planifiques todavía el `RolesGuard`, productos ni catálogo, salvo el punto de extensión descrito.
- Si algo del enunciado es ambiguo, dilo y propón una interpretación, no la asumas en silencio.
- Cada paso debe poder ser un commit independiente que deje el proyecto funcionando.
- No modifiques archivos del repo en esta fase.
- Para cualquier detalle de `@nestjs/jwt`, `jsonwebtoken` y los guards de Nest, consulta la documentación oficial vigente y no uses ejemplos de memoria.
