# Plan de autenticación JWT — Catálogo UPC

> **Para quien ejecute este plan:** usar `superpowers:subagent-driven-development` (recomendado) o `superpowers:executing-plans`; implementar paso a paso con los checkpoints indicados.
>
> **Goal:** implementar solo el login `GET /auth/login`, la emisión del JWT HS256 con secreto por request y el guard global `JwtAuthGuard` con `@Public()`, dejando `req.user` disponible para el `RolesGuard` del plan 06.
>
> **Architecture:** módulos por funcionalidad `users/` y `auth/`, más `common/` para guard, decoradores, tipos y helpers puros. Flujo `Controller → Service → Prisma`, sin Passport ni capas extra. El guard no consulta la BD: confía en el payload firmado.
>
> **Tech Stack:** NestJS 12 ESM, Prisma 7.10.1, PostgreSQL 16, `@nestjs/jwt` 12.0.5, `class-validator`/`class-transformer`, Vitest.
>
> **Spec:** `ia/prompts/04-plan-auth.md`, `ia/planes/enunciado.md`.

---

## 0. Regla de ejecución

1. Implementar **un solo paso**.
2. **No hacer commit** hasta que el usuario confirme tras probar.
3. Mostrar archivos tocados y comandos de verificación.
4. Solo entonces ejecutar el commit del paso y continuar.
5. Cada paso debe dejar `npm run build`, `npm run lint` y `npm test` en verde, salvo que se indique lo contrario.

---

## 1. Contexto verificado

- `api/src/main.ts` ya configura CORS abierto con `Authorization` y `X-Jwt-Secret`, y `ValidationPipe` con `whitelist: true`, `transform: true`, `forbidNonWhitelisted: false`.
- `AllExceptionsFilter` ya devuelve la forma `{ statusCode, error, message, timestamp, path, method, details }`, pero usa `request.url` (incluye query string) en el `path` y en el log de errores 500.
- `PrismaModule` es `@Global()` y exporta `PrismaService`; el cliente generado está en `src/generated/prisma/client.js` y el enum `Role` en `src/generated/prisma/enums.js`.
- `User` ya existe en Prisma: `id`, `username` único, `password` en texto plano, `role` (`admin` | `manager`).
- El seeder ya crea `admin@prueba.local` / `Admin123!` y `manager@prueba.local` / `Manager123!`.
- El plan 03 **no** creó `POST /load`; no hay endpoint que marcar `@Public()` por carga.
- `@nestjs/jwt@12.0.5` es compatible con Nest 12 y depende de `jsonwebtoken@9.0.3`; acepta `secret` por llamada en `sign`/`verify`.
- `GET /` actual es el único endpoint y los e2e esperan 200; si el guard global lo protege, el e2e falla.

---

## 2. Decisiones tomadas

| Tema                         | Decisión                                                       | Justificación                                                                                                                         |
| ---------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Librería JWT                 | `@nestjs/jwt@12.0.5`                                           | Integración con DI/Testing, API tipada y `secret` por llamada; evita envolver `jsonwebtoken` a mano.                                  |
| Secreto fijo                 | **No** configurar secreto en `JwtModule`                       | `JwtModule.register({})` sin `secret` ni `signOptions.expiresIn`; el secreto se pasa en cada `sign`/`verify`.                         |
| Validar usuario en guard     | Solo payload firmado                                           | Simple y sin query extra; el token firmado es la fuente. Riesgo: usuario borrado o rol cambiado sigue vigente hasta rotar el secreto. |
| Falta `X-Jwt-Secret`         | 401 `"Falta el header X-Jwt-Secret"`                           | Es una credencial ausente; mismo tratamiento que token ausente. Se aplica tanto en login como en rutas protegidas.                    |
| Faltan `username`/`password` | 400 de validación                                              | Request mal formado; el 401 se reserva para credenciales inválidas.                                                                   |
| Normalización de username    | `trim` + `toLowerCase`                                         | Los usuarios semilla son correos en minúsculas; evita fallos por mayúsculas o espacios. No se normaliza la contraseña.                |
| Mensajes 401 del login       | `"El usuario no existe"` / `"La contraseña es incorrecta"`     | Requisito intencional del cliente; se documenta el riesgo de enumeración de usuarios.                                                 |
| Payload                      | `sub` (id numérico), `username`, `role`; `iat` automático      | Sin `password` y sin `exp`. `iat` lo añade `jsonwebtoken`; no se desactiva.                                                           |
| Respuesta del login          | Exactamente `{ accessToken }`                                  | Contrato del enunciado; sin datos extra.                                                                                              |
| Token en request             | `Authorization: Bearer` primero; si no existe, `body.token`    | El header gana si ambos vienen. Un `Authorization` presente pero no Bearer se rechaza como mal formado, sin fallback al body.         |
| Guard consulta BD            | No                                                             | Simplicidad y rendimiento; se documenta la limitación.                                                                                |
| Rutas públicas ahora         | `GET /auth/login` y `GET /`                                    | Login es público por contrato; `GET /` es estado y debe seguir respondiendo 200.                                                      |
| Ruta de verificación         | Añadir `GET /auth/me`                                          | Adición mía, no del enunciado. Devuelve `{ id, username, role }` desde `req.user`; sirve para curl y para el Front.                   |
| Algoritmo                    | Fijar `HS256` al firmar y `algorithms: ['HS256']` al verificar | Rechaza `none`, HS384, HS512 y cualquier otro `alg`.                                                                                  |
| Errores                      | Pasan por `AllExceptionsFilter`                                | Mantiene la misma forma JSON del bootstrap.                                                                                           |
| Logs del login               | Redactar query string                                          | El login lleva la contraseña en la URL; el filtro usará `request.path` en vez de `request.url`.                                       |
| Roles                        | Diferido al plan 06                                            | Este plan solo deja `req.user = { id, username, role }` tipado.                                                                       |

### 2.1 Comparación de librerías JWT

| Criterio            | `@nestjs/jwt`                                             | `jsonwebtoken` directo                                                |
| ------------------- | --------------------------------------------------------- | --------------------------------------------------------------------- |
| Secreto por llamada | `sign(payload, { secret })` / `verify(token, { secret })` | `jwt.sign(payload, secret, opts)` / `jwt.verify(token, secret, opts)` |
| DI/Testing          | `JwtService` inyectable y mockeable                       | Habría que crear y registrar un wrapper propio                        |
| Secreto fijo        | No se configura; `JwtModule.register({})`                 | No aplica                                                             |
| Dependencia         | Añade `@nestjs/jwt`; `jsonwebtoken` viene transitivamente | Una dependencia directa                                               |
| Veredicto           | **Elegida**                                               | Descartada por escribir integración Nest innecesaria                  |

Forma exacta de evitar un secreto fijo:

```ts
JwtModule.register({}); // sin secret, sin signOptions
jwtService.sign(payload, { secret, algorithm: "HS256" });
jwtService.verify(token, { secret, algorithms: ["HS256"] });
```

No se lee `JWT_SECRET` desde `ConfigService`; la API no tiene secreto propio.

---

## 3. Diseño

### 3.1 Estructura de archivos

```text
api/src/
  auth/
    dto/login-query.dto.ts
    auth.controller.ts
    auth.service.ts
    auth.module.ts
  users/
    users.service.ts
    users.module.ts
  common/
    auth/request-credentials.ts      # helpers puros: secreto, Bearer, body.token
    decorators/public.decorator.ts    # @Public() ahora
    guards/jwt-auth.guard.ts          # guard global
    types/authenticated-user.ts       # AuthenticatedUser / AuthenticatedRequest
    filters/all-exceptions.filter.ts  # se ajusta para redactar query string
```

**Se crea ahora:** todo lo anterior.

**Se difiere al plan 06:** `common/decorators/roles.decorator.ts` (`ROLES_KEY`, `@Roles(...)`) y `common/guards/roles.guard.ts`. El `RolesGuard` se registrará como segundo `APP_GUARD` después de `JwtAuthGuard`, o con `@UseGuards` en los controladores de productos.

`UsersModule` no lleva controller; solo provee y exporta `UsersService.findByUsername`.

### 3.2 Flujo de login

```text
GET /auth/login?username=...&password=...
        │
        ├─ ValidationPipe global (@Query DTO)
        │     ├─ falta username/password → 400
        │     └─ username se trim; password no se toca
        │
        ├─ AuthController.login
        │     ├─ lee X-Jwt-Secret
        │     └─ falta/vacío → 401 "Falta el header X-Jwt-Secret"
        │
        ├─ AuthService.login
        │     ├─ username.trim().toLowerCase()
        │     ├─ UsersService.findByUsername
        │     ├─ no existe → 401 "El usuario no existe"
        │     ├─ user.password !== password → 401 "La contraseña es incorrecta"
        │     └─ firma { sub, username, role } con HS256 y el secreto recibido
        │
        └─ 200 { accessToken }
```

Notas:

- El login es `@Public()` para saltar la verificación de token, pero **sí exige** `X-Jwt-Secret` porque debe firmar.
- La respuesta lleva `Cache-Control: no-store` para evitar cachear un token.
- La contraseña no se registra en logs ni se devuelve.

### 3.3 Flujo del guard global

```text
Request
  │
  ├─ CORS middleware (main.ts)
  │     └─ OPTIONS preflight → responde antes del guard
  │
  ├─ JwtAuthGuard (APP_GUARD)
  │     ├─ ¿@Public() en handler o clase? → sí: continuar
  │     ├─ leer X-Jwt-Secret
  │     │     └─ falta/vacío → 401 "Falta el header X-Jwt-Secret"
  │     ├─ leer token
  │     │     ├─ Authorization presente:
  │     │     │     ├─ "Bearer <token>" válido → usarlo
  │     │     │     └─ otro formato/vacío → 401 "Token mal formado"
  │     │     └─ sin Authorization:
  │     │           ├─ body.token no vacío → usarlo
  │     │           └─ no hay → 401 "Token no proporcionado"
  │     ├─ verify(token, { secret, algorithms: ['HS256'] })
  │     │     ├─ jwt malformed/invalid token → 401 "Token mal formado"
  │     │     └─ firma inválida/alg no permitido → 401 "Token inválido"
  │     ├─ validar payload: sub entero, username string, role admin|manager
  │     │     └─ inválido → 401 "Token inválido"
  │     └─ request.user = { id: sub, username, role }
  │
  ├─ ValidationPipe
  ├─ Handler
  └─ AllExceptionsFilter (incluye excepciones del guard)
```

### 3.4 Resolución de secreto y token

| Caso                                                         | Comportamiento                                                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `X-Jwt-Secret` ausente                                       | 401 `"Falta el header X-Jwt-Secret"`                                                              |
| `X-Jwt-Secret` vacío o solo espacios                         | 401 `"Falta el header X-Jwt-Secret"`                                                              |
| `X-Jwt-Secret` con valor                                     | Se usa el valor tal cual, sin `trim`, para no alterar secretos válidos                            |
| `Authorization: Bearer <jwt>` válido                         | Se usa ese token                                                                                  |
| `Authorization` presente pero no Bearer, vacío o mal formado | 401 `"Token mal formado"`; **no** se usa `body.token`                                             |
| Sin `Authorization`, con `body.token` string no vacío        | Se usa `body.token`                                                                               |
| Sin `Authorization` y sin `body.token`                       | 401 `"Token no proporcionado"`                                                                    |
| GET sin body                                                 | `req.body` puede ser `undefined`; se usa optional chaining y no se accede a `.token` directamente |
| Ambos tokens presentes                                       | Gana `Authorization: Bearer`                                                                      |

`body.token` se lee **antes** del `ValidationPipe`; el guard no depende de DTOs. En el plan 06, los DTOs de escritura deben declarar `token?: string` con `@IsOptional() @IsString()` si el service necesita conservarlo, porque `whitelist: true` elimina propiedades no declaradas después del guard.

### 3.5 Payload y respuesta

Payload firmado:

```json
{
  "sub": 1,
  "username": "admin@prueba.local",
  "role": "admin",
  "iat": 1760000000
}
```

- `sub` es el `id` numérico de Prisma. Es una simplificación consciente frente al `sub` string de RFC 7519; no hay interoperabilidad con terceros.
- No incluye `password` ni `exp`.
- `iat` lo añade `jsonwebtoken` automáticamente; no se usa `noTimestamp`.
- La respuesta del login es exactamente `{ "accessToken": "<jwt>" }`.

`GET /auth/me` devuelve `{ id, username, role }` desde `req.user`.

### 3.6 Forma de error

Un 401 del login sale así (la query string ya no aparece en `path`):

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "El usuario no existe",
  "timestamp": "2026-12-03T00:00:00.000Z",
  "path": "/auth/login",
  "method": "GET",
  "details": {
    "message": "El usuario no existe",
    "error": "Unauthorized",
    "statusCode": 401
  }
}
```

El 400 de validación usa la misma forma; `message` es la unión de mensajes de `class-validator`.

### 3.7 Interacciones con otras piezas

- **Orden Nest:** middleware → guards → interceptores → pipes → handler → filtros. El guard corre antes del `ValidationPipe`, por eso ve `body.token` crudo.
- **Excepciones del guard:** las captura el `AllExceptionsFilter` global; mantienen la forma de error.
- **CORS preflight:** `enableCors` registra el middleware `cors`; un `OPTIONS` con `Access-Control-Request-Headers: authorization,x-jwt-secret` se responde antes del guard. `main.ts` ya incluye ambos headers; no requiere cambios.
- **Logs:** el filtro pasa a usar `request.path` (sin query) tanto en el JSON como en el log de errores 500. No hay logger en `AuthController`/`AuthService` que imprima la URL. `Cache-Control: no-store` evita cachear el login. Los proxies inversos externos quedan fuera de control y se documentan.
- **`@Public()`:** se evalúa antes de leer secreto/token. En login solo evita verificar token; el controller sigue exigiendo el secreto. En `POST /load` (si existiera) evitaría ambos, porque no firma ni verifica. El plan 03 no lo creó.
- **`GET /`:** se marca `@Public()` para conservar el estado público y el e2e existente.

### 3.8 Ruta de verificación y testabilidad

- `GET /auth/me` es una **adición mía**, no del enunciado. Ruta protegida mínima para probar el guard y para que el Front obtenga el usuario. `GET /` sigue público.
- `AuthService` depende de `UsersService` y `JwtService`; ambos se mockean con Vitest sin BD.
- `UsersService` envuelve `PrismaService`; en pruebas se mockea Prisma.
- `JwtAuthGuard` depende de `JwtService` y `Reflector`; ambos mockeables. La lógica de secretos/tokens vive en helpers puros exportados (`requireJwtSecret`, `parseBearer`, `readBodyToken`, `extractToken`, `toAuthenticatedUser`) para probarlos sin HTTP.
- No se planifican las pruebas de HU-E1; solo se deja el diseño listo. El proyecto ya usa Vitest.

---

## 4. Tabla de casos de error

| Situación                                       | Código | `message`                                                            |
| ----------------------------------------------- | -----: | -------------------------------------------------------------------- |
| Falta `username` o `password` en login          |    400 | Mensajes de `class-validator`, p. ej. `username should not be empty` |
| `username` vacío tras `trim`                    |    400 | Validación de `@IsNotEmpty()`                                        |
| Falta o vacío `X-Jwt-Secret`                    |    401 | `Falta el header X-Jwt-Secret`                                       |
| Usuario inexistente                             |    401 | `El usuario no existe`                                               |
| Contraseña incorrecta                           |    401 | `La contraseña es incorrecta`                                        |
| Ruta protegida sin token                        |    401 | `Token no proporcionado`                                             |
| `Authorization` no Bearer, vacío o mal formado  |    401 | `Token mal formado`                                                  |
| Token no JWT o payload ilegible                 |    401 | `Token mal formado`                                                  |
| Firma inválida por otro secreto                 |    401 | `Token inválido`                                                     |
| `alg: none` u otro algoritmo distinto de HS256  |    401 | `Token inválido`                                                     |
| Payload sin `sub`/`username`/`role` válidos     |    401 | `Token inválido`                                                     |
| Token expirado (no emitido por nosotros)        |    401 | `Token inválido`                                                     |
| Manager intenta crear/editar/eliminar (plan 06) |    403 | `Forbidden resource` (default de Nest)                               |
| Ruta inexistente                                |    404 | Default de Nest; el guard no corre si no hay handler                 |

---

## 5. Pasos

### Paso 0 — Documentar este plan

- **Qué:** crear `ia/planes/04-plan-auth.md` con este contenido.
- **Archivos:** `ia/planes/04-plan-auth.md`.
- **Verificación:** el archivo existe y contiene decisiones, diseño, tabla de errores, pasos, dependencias, riesgos, defensa y supuestos.
- **Commit:** `docs(ia): agregar plan de autenticación JWT`

---

### Paso 1 — Redactar query string en errores y logs

- **Qué:** el login lleva la contraseña en la URL. El filtro global actual usa `request.url` en el `path` de la respuesta y en el log de errores 500. Cambiar a `request.path` (sin query), con fallback a `request.url.split('?')[0]` para no romper el spec existente.
- **Archivos:**
  - `api/src/common/filters/all-exceptions.filter.ts`
  - `api/src/common/filters/all-exceptions.filter.spec.ts`

- **Detalle:** usar el mismo `path` redactado en el JSON y en `logger.error`. Añadir un caso de regresión con `url: '/auth/login?username=admin&password=Admin123!'` que espere `path: '/auth/login'` y un log sin la contraseña.
- **Verificación:**

  ```bash
  cd api
  npm run build
  npm run lint
  npx vitest run src/common/filters/all-exceptions.filter.spec.ts
  ```

- **Commit:** `fix(api): redactar query string en errores y logs`

> Este paso va antes del login para que ningún commit intermedio introduzca un log con contraseña.

---

### Paso 2 — Módulo `users` y `UsersService`

- **Qué:** crear `UsersModule` (sin controller) y `UsersService.findByUsername(username)`, que use `PrismaService.user.findUnique({ where: { username } })`. Importar `UsersModule` en `AppModule`.
- **Archivos:**
  - `api/src/users/users.service.ts`
  - `api/src/users/users.module.ts`
  - `api/src/app.module.ts`

- **Interfaz producida:** `findByUsername(username: string): Promise<User | null>`; devuelve `id`, `username`, `password`, `role`.
- **Verificación:**

  ```bash
  cd api
  npm run build
  npm run lint
  npm test
  ```

- **Commit:** `feat(users): agregar UsersService con búsqueda por username`

---

### Paso 3 — Login JWT con secreto por request

- **Dependencia:** `npm install @nestjs/jwt@12.0.5`.
- **Qué:**
  - Crear `LoginQueryDto` con `username` y `password` obligatorios y string; `username` con `@Transform` para `trim`; `password` sin transformar.
  - Crear `AuthService.login(dto, secret)`: normalizar username (`trim` + `toLowerCase`), buscar usuario, comparar contraseña en texto plano, firmar con `{ secret, algorithm: 'HS256' }` y devolver `{ accessToken }`.
  - Crear `AuthController` con `GET /auth/login`, `@Public()` a nivel de método, `@Header('Cache-Control', 'no-store')`, lectura de `X-Jwt-Secret` y delegación al service.
  - Crear `AuthModule` con `UsersModule` y `JwtModule.register({})`; **sin** `secret` ni `signOptions`.
  - Crear `common/auth/request-credentials.ts` con `requireJwtSecret` (para login y guard).
  - Crear `common/decorators/public.decorator.ts` con `IS_PUBLIC_KEY` y `@Public()`.
  - Importar `AuthModule` en `AppModule`.

- **Archivos:**
  - `api/src/auth/dto/login-query.dto.ts`
  - `api/src/auth/auth.service.ts`
  - `api/src/auth/auth.controller.ts`
  - `api/src/auth/auth.module.ts`
  - `api/src/common/auth/request-credentials.ts`
  - `api/src/common/decorators/public.decorator.ts`
  - `api/src/app.module.ts`
  - `api/package.json`, `api/package-lock.json`

- **Verificación:**

  ```bash
  cd api
  npm run build
  npm run lint
  npm test

  docker compose up -d db
  npm run prisma:deploy
  npm run load:csv
  npm run dev
  ```

  En otra terminal:

  ```bash
  BASE=http://localhost:3000
  SECRET='cambia-este-secreto'

  TOKEN=$(curl -s -G "$BASE/auth/login" \
    --data-urlencode 'username=admin@prueba.local' \
    --data-urlencode 'password=Admin123!' \
    -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)
  echo "$TOKEN"

  # Header y payload: alg HS256, sub/username/role, sin exp ni password
  node -e 'const t=process.argv[1].split("."); console.log(JSON.parse(Buffer.from(t[0],"base64url"))); console.log(JSON.parse(Buffer.from(t[1],"base64url")))' "$TOKEN"

  # Firma válida con el mismo secreto
  node -e 'const jwt=require("jsonwebtoken"); console.log(jwt.verify(process.argv[1], process.argv[2], {algorithms:["HS256"]}))' "$TOKEN" "$SECRET"

  # Usuario inexistente
  curl -i -s -G "$BASE/auth/login" --data-urlencode 'username=nadie@prueba.local' --data-urlencode 'password=x' -H "X-Jwt-Secret: $SECRET"

  # Contraseña incorrecta
  curl -i -s -G "$BASE/auth/login" --data-urlencode 'username=admin@prueba.local' --data-urlencode 'password=Mal' -H "X-Jwt-Secret: $SECRET"

  # Sin header de secreto
  curl -i -s -G "$BASE/auth/login" --data-urlencode 'username=admin@prueba.local' --data-urlencode 'password=Admin123!'

  # Falta username
  curl -i -s -G "$BASE/auth/login" --data-urlencode 'password=Admin123!' -H "X-Jwt-Secret: $SECRET"
  ```

  Esperado: login 200 con `{ accessToken }`; usuario inexistente 401 `"El usuario no existe"`; contraseña incorrecta 401 `"La contraseña es incorrecta"`; sin secreto 401 `"Falta el header X-Jwt-Secret"`; falta username 400.

- **Commit:** `feat(auth): agregar login JWT HS256 con secreto por request`

> Aún no hay guard global: en este paso solo se verifica el login.

---

### Paso 4 — Guard global, `@Public()` y `GET /auth/me`

- **Qué:**
  - Crear `AuthenticatedUser` (`id: number`, `username: string`, `role: Role`) y `AuthenticatedRequest = Request & { user?: AuthenticatedUser }`.
  - Completar `common/auth/request-credentials.ts` con `parseBearer`, `readBodyToken` y `extractToken`.
  - Crear `JwtAuthGuard` que:
    1. respete `@Public()`;
    2. exija `X-Jwt-Secret`;
    3. resuelva el token (`Authorization` primero; `body.token` si no hay header);
    4. verifique con `algorithms: ['HS256']`;
    5. valide el payload y asigne `request.user`.
  - Registrar `JwtAuthGuard` como `APP_GUARD` en `AuthModule`.
  - Añadir `GET /auth/me` a `AuthController` (protegido, sin `@Public()`), devolviendo `req.user`.
  - Marcar `GET /` con `@Public()` en `AppController`.

- **Archivos:**
  - `api/src/common/types/authenticated-user.ts`
  - `api/src/common/auth/request-credentials.ts`
  - `api/src/common/guards/jwt-auth.guard.ts`
  - `api/src/auth/auth.controller.ts`
  - `api/src/auth/auth.module.ts`
  - `api/src/app.controller.ts`

- **Verificación:**

  ```bash
  cd api
  npm run build
  npm run lint
  npm test
  npm run test:e2e   # requiere PostgreSQL arriba
  npm run dev
  ```

  En otra terminal:

  ```bash
  BASE=http://localhost:3000
  SECRET='cambia-este-secreto'

  TOKEN=$(curl -s -G "$BASE/auth/login" \
    --data-urlencode 'username=admin@prueba.local' \
    --data-urlencode 'password=Admin123!' \
    -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)

  # Ruta protegida sin token
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET"

  # Sin header de secreto
  curl -i -s "$BASE/auth/me" -H "Authorization: Bearer $TOKEN"

  # Token válido
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN"

  # Token firmado con otro secreto
  OTHER=$(curl -s -G "$BASE/auth/login" \
    --data-urlencode 'username=admin@prueba.local' \
    --data-urlencode 'password=Admin123!' \
    -H 'X-Jwt-Secret: otro-secreto' | jq -r .accessToken)
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $OTHER"

  # Token mal formado
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer no-es-un-jwt"

  # alg: none
  NONE_TOKEN=$(node -e 'const h=Buffer.from(JSON.stringify({alg:"none",typ:"JWT"})).toString("base64url"); const p=Buffer.from(JSON.stringify({sub:1,username:"admin@prueba.local",role:"admin"})).toString("base64url"); console.log(`${h}.${p}.`)')
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $NONE_TOKEN"

  # Firma HS512 con el mismo secreto (algoritmo no permitido)
  HS512=$(node -e 'const jwt=require("jsonwebtoken"); console.log(jwt.sign({sub:1,username:"admin@prueba.local",role:"admin"}, process.argv[1], {algorithm:"HS512"}))' "$SECRET")
  curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $HS512"

  # GET / sigue público
  curl -i -s "$BASE/"

  # Preflight CORS
  curl -i -s -X OPTIONS "$BASE/auth/login" \
    -H "Origin: http://localhost:3001" \
    -H "Access-Control-Request-Method: GET" \
    -H "Access-Control-Request-Headers: authorization,x-jwt-secret"

  # El login sigue funcionando pese al guard
  curl -i -s -G "$BASE/auth/login" --data-urlencode 'username=admin@prueba.local' --data-urlencode 'password=Admin123!' -H "X-Jwt-Secret: $SECRET"
  ```

  Esperado: `/auth/me` sin token 401 `"Token no proporcionado"`; sin secreto 401 `"Falta el header X-Jwt-Secret"`; token válido 200 `{ id, username, role }`; otro secreto/HS512/none 401 `"Token inválido"`; malformado 401 `"Token mal formado"`; `GET /` 200; preflight 204 con `Authorization` y `X-Jwt-Secret` permitidos; login 200.

  > El camino `body.token` no se puede probar por HTTP hasta que exista un POST protegido (plan 06). El guard ya lo implementa y los helpers puros permiten cubrirlo con una prueba unitaria.

- **Commit:** `feat(auth): proteger la API con guard global JWT y @Public`

---

### Paso 5 — README: autenticación y supuestos

- **Qué:** actualizar `README.md`:
  - estado actual: autenticación implementada;
  - sección de login con ejemplo `curl` y credenciales;
  - `GET /auth/me`;
  - supuestos intencionales del cliente;
  - quitar la autenticación de “Fuera de alcance”.
- **Archivos:** `README.md`.
- **Verificación:** revisar que el ejemplo de login funciona; `npm test` sigue en verde.
- **Commit:** `docs: documentar autenticación y supuestos`

---

## 6. Dependencias

```bash
cd api
npm install @nestjs/jwt@12.0.5
```

- `@nestjs/jwt@12.0.5` es compatible con Nest 12 (`peerDependencies` incluye `^12.0.0`).
- Trae `jsonwebtoken@9.0.3` y `@types/jsonwebtoken@9.0.10` como dependencias; no hace falta instalarlos por separado.
- `class-validator` y `class-transformer` ya están instalados.
- **No** se instala Passport, bcrypt ni un lector de `JWT_SECRET` en la API.
- **No** hay cambios en Prisma ni migraciones.

---

## 7. Supuestos para copiar al README

- El login es `GET /auth/login` con `username` y `password` en la query string; la contraseña puede quedar en historial y logs de proxies. Es una decisión intencional del cliente.
- El JWT se firma con HS256, incluye `role` y **no expira** (`exp` ausente; `iat` automático).
- El secreto se envía en `X-Jwt-Secret` en cada request, incluido el login; la API no guarda ni configura el secreto.
- En GET el token va en `Authorization: Bearer`; en crear/editar va en `body.token`. En `GET /products/:id/delete` irá en `Authorization` (se confirma en el plan 06). Si ambos vienen, gana `Authorization`.
- Las contraseñas se guardan y comparan en texto plano para que soporte pueda leerlas; es un riesgo consciente.
- Los 401 distinguen “el usuario no existe” de “la contraseña es incorrecta”; facilita la corrección pero permite enumerar usuarios.
- `X-Jwt-Secret` ausente o vacío devuelve 401 `"Falta el header X-Jwt-Secret"`.
- Faltan `username` o `password` devuelve 400 de validación.
- El guard confía en el payload firmado y **no** consulta la BD en cada request; un usuario borrado o un rol cambiado sigue vigente hasta que se rote el secreto o se emita otro token.
- `GET /auth/me` es una adición para verificación y Front; no está en el enunciado. `GET /` sigue público.
- El login responde con `Cache-Control: no-store`.
- CORS está abierto a cualquier origen y permite `Authorization` y `X-Jwt-Secret`.
- El username se normaliza con `trim` y minúsculas; la contraseña no se normaliza.
- `sub` es el id numérico de Prisma; no hay interoperabilidad JWT con terceros.
- No se implementa `POST /load`; si se añade después, debe llevar `@Public()`.
- Roles, `RolesGuard`, CRUD de productos, catálogo, Front y pruebas HU-E1 quedan fuera de este plan.

---

## 8. Fuera de alcance de este plan

- `RolesGuard`, `@Roles()` y los 403 por rol (plan 06).
- CRUD de productos y consultas de categorías/subcategorías.
- Front Next.js, login/logout visual y `localStorage`.
- `POST /load` y cualquier endpoint de carga.
- Pruebas automatizadas de HU-E1 (solo se deja el diseño testable).
- Cambios en el modelo Prisma, migraciones o contraseñas hasheadas.

---

## 9. Verificación end-to-end resumida

```bash
cp .env.example .env
docker compose up -d db
cd api
npm install
npm run prisma:deploy
npm run load:csv
npm run dev
```

En otra terminal:

```bash
BASE=http://localhost:3000
SECRET='cambia-este-secreto'
TOKEN=$(curl -s -G "$BASE/auth/login" \
  --data-urlencode 'username=admin@prueba.local' \
  --data-urlencode 'password=Admin123!' \
  -H "X-Jwt-Secret: $SECRET" | jq -r .accessToken)

curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN"
curl -i -s "$BASE/auth/me" -H "X-Jwt-Secret: $SECRET"
curl -i -s "$BASE/"
curl -i -s -X OPTIONS "$BASE/auth/login" \
  -H "Origin: http://localhost:3001" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization,x-jwt-secret"
```

Criterio de éxito:

- Login 200 con `{ accessToken }`.
- Token HS256, con `role`, sin `exp` ni `password`.
- `/auth/me` 401 sin token, 200 con token válido.
- 401 con otro secreto, HS512, `alg: none` y token malformado.
- `GET /` 200 sin token.
- Preflight 204 con `Authorization` y `X-Jwt-Secret`.
- Ningún log ni respuesta de error incluye `password=`.
