# Plan 09b — UI y formularios del front web (shadcn/ui + Sonner + RHF + Zod)

> **Alcance:** incorporar shadcn/ui, Sonner, React Hook Form y Zod al Front ya construido y migrar **solo el login**. No incluye listado, detalle ni formulario de productos (planes 10 y 11).
> **Fecha:** 2026-12-03
> **Spec:** `ia/prompts/09b-planificacion-ui-forms-web.md`
> **Base:** planes 08 y 09 construidos. No se leyó ni modificó `api/`.
> **Cambio consciente:** el plan 09 decidió “sin librerías de UI”. Este plan lo sustituye por decisión del usuario y lo documenta en el README.

---

## 0. Regla de ejecución

1. Implementar un solo paso.
2. Verificar antes de continuar; si falla, no avanzar.
3. Mostrar archivos tocados y evidencia.
4. Preparar `git add` solo de los archivos del paso.
5. No ejecutar `git commit`; solo sugerir el mensaje.
6. Cada paso deja el proyecto arrancando.

Verificación base en Docker:

```bash
docker compose exec web pnpm lint
docker compose exec web pnpm build
```

---

## 1. Versiones verificadas y decisiones

### 1.1 Versiones del proyecto (fuente: `web/package.json`)

| Paquete | Versión | Nota |
|---|---:|---|
| Next.js | `16.5.0` | Última en npm; Node `>=20.9` |
| React / React DOM | `19.3.1` | Última en npm |
| Tailwind CSS | `4.3.3` | Última publicada `4.3.5`; no hace falta actualizar |
| pnpm | `12.26.0` | Ya configurado en Docker |

### 1.2 Versiones a instalar (verificadas en npm)

| Paquete | Versión | Compatibilidad comprobada |
|---|---:|---|
| `shadcn` (CLI) | `4.24.0` | Node `>=20.18.1`; el contenedor usa Node 22 |
| `zod` | `4.6.7` | Soporta Zod 4 |
| `react-hook-form` | `7.92.0` | Peer React `^19` |
| `@hookform/resolvers` | `7.0.10` | Peer `zod ^3.25 \|\| ^4` y `react-hook-form ^7.55` |
| `sonner` | `2.0.8` | Peer React `^19` |

**No hay incompatibilidades.** La única decisión técnica relevante: el registry actual de shadcn trae `form` basado en `radix-ui`; por eso inicializamos con **base Radix**, no Base UI, para que `button`, `label` y `form` sean coherentes.

### 1.3 Cambio respecto al plan 09

| Plan 09 | Plan 09b |
|---|---|
| Componentes propios, sin librerías | shadcn/ui (Radix) + Sonner |
| `Button`, `TextField`, `Alert` propios | `Button`, `Input`, `Form`, `Alert`, `Card` de shadcn |
| Validación manual del login | React Hook Form + Zod |
| Sin notificaciones | Toasts con Sonner |

---

## 2. shadcn/ui: inicialización sin pisar el diseño

### 2.1 Decisión

- CLI **`shadcn@4.24.0`**, estilo `new-york`, **base Radix**, CSS variables activadas.
- **No** usar `--defaults`/preset Nova: puede añadir fuentes y estética ajena.
- El `init` reescribe `globals.css`; por eso el mismo paso reescribe ese archivo con los tokens del plan 09 y el mapeo semántico de shadcn.

### 2.2 Comando no interactivo

```bash
docker compose exec web pnpm dlx shadcn@4.24.0 init \
  -t next \
  -b radix \
  -y \
  --css-variables \
  --no-monorepo \
  --no-rtl \
  --no-pointer
```

Si aun así pregunta por color base/preset, o si el proyecto no se detecta:

- Responder **neutral** y **sin preset**.
- Fallback determinista: crear `web/components.json` a mano y saltar `init`.

`web/components.json` mínimo (fallback):

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks",
    "utils": "@/lib/utils"
  }
}
```

En el fallback también hay que instalar las dependencias que `init` habría añadido:

```bash
docker compose exec web pnpm add shadcn tw-animate-css
```

### 2.3 `components.json` y Docker

El servicio `web` **no monta** la raíz de `web/`, solo `src/` y archivos concretos. `components.json` se perdería al reconstruir. Solución acordada:

1. Ejecutar `init` en el contenedor actual.
2. Copiarlo al host:
   ```bash
   docker cp prueba-upc-web:/app/components.json web/components.json
   ```
3. Añadir a `docker-compose.yml`, en `web.volumes`:
   ```yaml
   - ./web/components.json:/app/components.json
   ```
4. Recrear:
   ```bash
   docker compose up -d web
   ```

**Trampa:** no añadas la línea del volumen antes de que `web/components.json` exista en el host; Docker crearía un **directorio** con ese nombre y rompería el CLI. Primero `docker cp`, después el montaje.

---

## 3. Instalación dentro de Docker

### 3.1 Dependencias de formularios y notificaciones

```bash
docker compose exec web pnpm add \
  react-hook-form@7.92.0 \
  @hookform/resolvers@7.0.10 \
  zod@4.6.7 \
  sonner@2.0.8

docker compose up -d --build web
```

### 3.2 Componentes

```bash
# Paso 3
docker compose exec web pnpm dlx shadcn@4.24.0 add input label card -y

# Paso 4
docker compose exec web pnpm dlx shadcn@4.24.0 add sonner -y

# Paso 5 (reemplaza el Button propio)
docker compose exec web pnpm dlx shadcn@4.24.0 add button -y -o

# Paso 6 (reemplaza el Alert propio)
docker compose exec web pnpm dlx shadcn@4.24.0 add form alert -y -o
```

### 3.3 Regla de reconstrucción

- `node_modules` vive **en la imagen**, no en un volumen.
- `package.json` y `pnpm-lock.yaml` sí están montados, así que `pnpm add` actualiza el host.
- Tras cualquier cambio de dependencias: `docker compose up -d --build web`.
- **No** hace falta borrar el volumen `web-next` salvo que `.next` quede corrupto; en ese caso:
  ```bash
  docker compose rm -sf web
  docker volume rm prueba-upc_web-next
  docker compose up -d web
  ```
  Nunca `docker compose down -v` (borra PostgreSQL).

### 3.4 Propiedad de archivos

El CLI y `pnpm add` corren como root dentro del contenedor. Pueden dejar `package.json`, `pnpm-lock.yaml`, `components.json` o archivos nuevos como root en el host. Revisar con `ls -l` y corregir con `chown` si impide editar.

---

## 4. Mapeo de tokens del plan 09 a shadcn

### 4.1 Regla de oro

**No borrar** el `@theme` actual. Los tokens propios (`bg-paper`, `text-ink`, `bg-surface`, `border-mist`, `text-steel`, `text-slate`, `text-danger`, `text-success`, `font-mono`) siguen usándose en `role-badge`, `app-header`, `container` y `protected-gate`. Se **añaden** encima las variables semánticas de shadcn.

### 4.2 Tabla de mapeo

| Variable shadcn | Token plan 09 | Hex |
|---|---|---|
| `--background` | `paper` | `#F7F8FA` |
| `--foreground` | `ink` | `#1B2430` |
| `--card` | `surface` | `#FFFFFF` |
| `--card-foreground` | `ink` | `#1B2430` |
| `--popover` | `surface` | `#FFFFFF` |
| `--popover-foreground` | `ink` | `#1B2430` |
| `--primary` | `steel` | `#3E5C76` |
| `--primary-foreground` | blanco | `#FFFFFF` |
| `--secondary` | `mist` | `#E3E8EF` |
| `--secondary-foreground` | `ink` | `#1B2430` |
| `--muted` | `mist` | `#E3E8EF` |
| `--muted-foreground` | `slate` | `#667085` |
| `--accent` | `mist` | `#E3E8EF` |
| `--accent-foreground` | `ink` | `#1B2430` |
| `--destructive` | `danger` | `#B42318` |
| `--destructive-foreground` | blanco | `#FFFFFF` |
| `--border` | `mist` | `#E3E8EF` |
| `--input` | `mist` | `#E3E8EF` |
| `--ring` | `steel` | `#3E5C76` |
| `--radius` | tarjetas 8 px | `0.5rem` |

- `--radius: 0.5rem` produce controles `rounded-md` ≈ 6,4 px y tarjetas `rounded-lg` = 8 px.
- `chart-*` y `sidebar-*`: se conservan si `init` los genera, pero no se usan. Si se eliminan, no afecta.
- **Sin modo oscuro:** se elimina el bloque `.dark` y no se añade toggle. El `@custom-variant dark` puede quedarse; sin `.dark`, las clases `dark:` quedan inertes.

### 4.3 Esqueleto de `globals.css`

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme {
  /* tokens plan 09 intactos */
  --color-paper: #f7f8fa;
  --color-surface: #ffffff;
  --color-ink: #1b2430;
  --color-steel: #3e5c76;
  --color-mist: #e3e8ef;
  --color-slate: #667085;
  --color-danger: #b42318;
  --color-success: #067647;
  --font-sans: system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
}

:root {
  color-scheme: light;
  --radius: 0.5rem;
  --background: #f7f8fa;
  --foreground: #1b2430;
  --card: #ffffff;
  --card-foreground: #1b2430;
  --popover: #ffffff;
  --popover-foreground: #1b2430;
  --primary: #3e5c76;
  --primary-foreground: #ffffff;
  --secondary: #e3e8ef;
  --secondary-foreground: #1b2430;
  --muted: #e3e8ef;
  --muted-foreground: #667085;
  --accent: #e3e8ef;
  --accent-foreground: #1b2430;
  --destructive: #b42318;
  --destructive-foreground: #ffffff;
  --border: #e3e8ef;
  --input: #e3e8ef;
  --ring: #3e5c76;
}

body {
  background-color: var(--background);
  color: var(--foreground);
  font-family: var(--font-sans);
}
```

### 4.4 Ajustes locales a componentes generados

Para conservar la dirección visual sin reescribir shadcn:

- `input.tsx`: `h-9` → `min-h-10` (40 px táctil).
- `card.tsx`: `rounded-xl` → `rounded-lg`; `shadow-sm` → `shadow-none` (plan 09 prefiere borde).
- `button.tsx`: no cambiar el default; usar `size="lg"` o `className="min-h-10"` en el login.
- Foco: shadcn usa `ring` de 3 px con `--ring` = steel. Es una adaptación del outline de 2 px del plan 09; mismo acento. Se documenta; no se parchea salvo que se quiera idéntico.

---

## 5. Componentes: ahora y diferidos

### 5.1 Ahora

`button`, `input`, `label`, `form`, `sonner`, `alert`, `card`.

### 5.2 Diferidos a planes 10 y 11

`table`, `dialog` o `alert-dialog` para confirmar borrado, `select` y `badge`.

`role-badge.tsx` se conserva porque `badge` está diferido.

### 5.3 Duplicados y migración

| Archivo actual | Componente shadcn | Acción | Consumidores |
|---|---|---|---|
| `components/ui/button.tsx` | `button` | Reemplazar. Crear `loading-button.tsx` para `isLoading`/`loadingText` | `app-header`, `products`, `login-form` |
| `components/ui/text-field.tsx` | `input` + `label` + `form` | Eliminar tras migrar el login | `login-form` |
| `components/ui/alert.tsx` | `alert` | Reemplazar por `Alert` + `AlertTitle` + `AlertDescription`; errores con `variant="destructive"` | `login-form`, `products` |
| `components/ui/role-badge.tsx` | `badge` (diferido) | Conservar | `app-header`, `products` |
| `components/ui/card.tsx` (no existe) | `card` | Añadir; usarlo en el login | `login-form` |

**Imports a actualizar:**

- `@/components/ui/button` se mantiene, pero `isLoading`/`loadingText` pasan a `@/components/ui/loading-button`.
- `@/components/ui/alert` cambia a exports nombrados de shadcn.
- `@/components/ui/text-field` desaparece.
- Nuevos: `@/components/ui/input`, `label`, `form`, `card`, `sonner`.

**Criterio:** shadcn cubre el botón, el campo, la alerta y la tarjeta. Solo se conserva un wrapper propio, `LoadingButton`, porque shadcn no modela el estado de carga con `aria-busy` y texto alternativo.

---

## 6. Sonner: montaje y política de toasts

### 6.1 Montaje

- Un único `<Toaster />` en `web/src/app/layout.tsx`, dentro de `<body>` y después de `SessionProvider` (o dentro; solo debe haber uno).
- `theme="light"`, `richColors`, `closeButton`, `position="top-right"`.
- El wrapper `components/ui/sonner.tsx` se simplifica: **sin `next-themes` y sin `lucide-react`**; se usan los iconos por defecto de Sonner y se mapean las variables:

```tsx
<Sonner
  theme="light"
  className="toaster group"
  style={{
    "--normal-bg": "var(--popover)",
    "--normal-text": "var(--popover-foreground)",
    "--normal-border": "var(--border)",
    "--border-radius": "var(--radius)",
  } as React.CSSProperties}
  {...props}
/>
```

Tras simplificarlo, `pnpm remove next-themes` (y `lucide-react` si no se usa en otro sitio).

### 6.2 Política

| Caso | Dónde se muestra |
|---|---|
| Login 401 (`El usuario no existe` / `La contraseña es incorrecta`) | **Inline**, `Alert variant="destructive"` con `role="alert"`, `aria-live="assertive"` |
| Campos vacíos o inválidos del login | **Inline**, `FormMessage` bajo el campo, `aria-live="polite"` + `aria-describedby` |
| 400 de validación de producto con campo identificable | **Inline**, `form.setError("<campo>")` |
| 409 UPC duplicado | **Inline**, `form.setError("upcCode")` |
| 400 sin campo, 403, 404 | **Inline** en la vista si hay un lugar natural; si no, toast |
| Red caída, configuración incompleta, 500 inesperado | **Toast** `toast.error` con el mensaje exacto |
| Producto creado / editado / eliminado | **Toast** `toast.success` |
| “Sesión válida” de la página temporal | **Toast** `toast.success` |

### 6.3 Integración con el cliente de API

Crear `web/src/lib/api/feedback.ts`:

- `apiErrorMessage(error, fallback)` → `isApiError(error) ? error.message : fallback`.
- `toastApiError(error, fallback)` → título según `ApiError.kind/status` y descripción con el `message` exacto.
- `toastSuccess(title, description?)`.
- `applyApiFieldError(form, error, map)` para el plan 11: si `status` es 400/409 y el mensaje empieza por `upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy` o `modifiedBy`, hace `setError` en ese campo y devuelve `true`; si no, devuelve `false` para que el llamador decida toast o alerta.

El login **no** usa `toastApiError` para el 401: guarda el `ApiError` en estado y pinta el `Alert` inline.

---

## 7. React Hook Form + Zod

### 7.1 Estructura

```text
web/src/lib/schemas/
├── auth.ts        # loginSchema
└── product.ts     # plan 11, no se crea ahora
```

- Nombres: `loginSchema`, `LoginValues = z.infer<typeof loginSchema>`; en el plan 11, `productFormSchema`, `ProductFormValues`.
- Un esquema por formulario; los tipos se derivan del esquema, no se duplican.

### 7.2 Conexión con shadcn

- `useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues, mode: "onSubmit" })`.
- `Form` = `FormProvider`; cada campo con `FormField` → `FormItem` → `FormLabel` → `FormControl` → `Input` → `FormMessage`.
- `FormControl` ya aplica `aria-invalid` y `aria-describedby`; `FormMessage` se parchea para añadir `aria-live="polite"` y `aria-atomic="true"`.
- El error de API de nivel formulario se muestra con `Alert` fuera del `FormField`, no con `FormMessage`.

### 7.3 Esquema del login

`web/src/lib/schemas/auth.ts`:

```ts
import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Ingresa tu usuario."),
  password: z.string().min(1, "Ingresa tu contraseña."),
});

export type LoginValues = z.infer<typeof loginSchema>;
```

- `trim()` en usuario reproduce el comportamiento actual; la contraseña no se recorta.
- No se validan credenciales en el esquema; eso es de la API.

### 7.4 Pautas para los esquemas del plan 11 (no construirlos ahora)

- `upcCode`: `z.string().trim().regex(/^\d{12}$/, "El UPC debe tener exactamente 12 dígitos.")`. **Nunca** `z.coerce.number()` ni `Number()`: se pierden ceros iniciales.
- `categoryCode` y `subCategoryCode`: `z.string().trim().min(1, "...")`; obligatorios. La pertenencia subcategoría→categoría se valida con las opciones cargadas y, en último término, con el 400 de la API.
- `upcDescription`: `z.string().trim().max(255).optional()`; al enviar, `""` → `null`.
- Fechas: `z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, "...")` más un `refine` que compruebe fecha real (rechaza `2026-02-30`) comparando el round-trip ISO sin milisegundos. No usar `z.coerce.date()`: la API exige string con formato exacto, sin milisegundos y con `Z`.
- Auditoría (`addedBy`, `modifiedBy`): string opcional; vacío → `null`; prefill con el usuario de sesión si aplica.
- El formulario enviará solo los campos de escritura del contrato 07; `id`, `sourceId` y `token` no se modelan en el formulario.

---

## 8. Migración del login

### 8.1 Comportamiento que se conserva

- 401 con `El usuario no existe` o `La contraseña es incorrecta` → **Alert inline**, sin redirigir.
- `encodeURIComponent` sigue en `client.login`; no se duplica en el formulario.
- Estado de carga con `aria-busy`, botón deshabilitado y texto “Ingresando…”.
- Redirección a `/products` tras login; si ya hay sesión al montar, redirección y `LoadingScreen`.
- `autoComplete="username"` y `autoComplete="current-password"`.
- `noValidate` en el formulario.
- Ni usuario ni contraseña se guardan ni se registran; solo el token en `localStorage` vía `writeToken`.
- Mensajes exactos de la API; sin inventar `field`.

### 8.2 Archivos

- `web/src/lib/schemas/auth.ts` (nuevo).
- `web/src/components/auth/login-form.tsx` (reescrito con RHF + Zod + `Form` + `Input` + `Card` + `Alert`).
- `web/src/components/ui/form.tsx` (parche de `FormMessage`).
- `web/src/components/ui/{input,label,card,alert}.tsx` (generados/ajustados).
- `web/src/components/ui/loading-button.tsx`.
- Se elimina `web/src/components/ui/text-field.tsx`.

### 8.3 Estructura visual

- `main` centrado, `Card` `w-full max-w-[420px]`.
- Eyebrow monoespaciado `CATÁLOGO UPC`, título, descripción.
- `FormField` para usuario y contraseña.
- `Alert` de error entre los campos y el botón.
- Botón primario a ancho completo.

---

## 9. Pasos numerados (cada uno commiteable)

### Paso 0 — Registrar el plan

- **Qué:** guardar este documento en `ia/planes/09b-plan-ui-forms-web.md`.
- **Archivos:** `ia/planes/09b-plan-ui-forms-web.md`.
- **Verificación:** el archivo existe; `git diff --check`.
- **Commit:** `docs(ia): agregar plan de UI y formularios del front web`

### Paso 1 — Dependencias de formularios y notificaciones

- **Qué:** instalar RHF, resolvers, Zod y Sonner dentro del contenedor; reconstruir.
- **Archivos:** `web/package.json`, `web/pnpm-lock.yaml`.
- **Comandos:**
  ```bash
  docker compose exec web pnpm add \
    react-hook-form@7.92.0 @hookform/resolvers@7.0.10 zod@4.6.7 sonner@2.0.8
  docker compose up -d --build web
  docker compose exec web pnpm list react-hook-form @hookform/resolvers zod sonner
  ```
- **Verificación:** las versiones listadas coinciden; `pnpm lint`; `pnpm build`; `curl -I http://localhost:3001`.
- **Commit:** `build(web): agregar react-hook-form, zod, resolvers y sonner`

### Paso 2 — Init de shadcn y mapeo de tokens

- **Qué:** ejecutar `init` con base Radix, copiar `components.json` al host, añadir el montaje en Compose y reescribir `globals.css` con el mapeo.
- **Archivos:** `web/components.json`, `web/src/app/globals.css`, `docker-compose.yml`, `web/package.json`, `web/pnpm-lock.yaml` (deps de shadcn), `web/src/lib/utils.ts` si se genera.
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 init \
    -t next -b radix -y --css-variables --no-monorepo --no-rtl --no-pointer
  docker cp prueba-upc-web:/app/components.json web/components.json
  # editar docker-compose.yml: añadir ./web/components.json:/app/components.json
  docker compose up -d web
  ```
- **Verificación:** `cat web/components.json`; `pnpm lint`; `pnpm build`; el login sigue viéndose igual (paper/ink/steel); `grep -n -- "--background" web/src/app/globals.css`; no hay bloque `.dark`; tras `docker compose up -d --build web`, `docker compose exec web test -f /app/components.json`.
- **Commit:** `feat(web): inicializar shadcn con base radix y mapear los tokens`

### Paso 3 — Componentes base no conflictivos

- **Qué:** añadir `input`, `label`, `card`; ajustar altura del input y radio/sombra de la tarjeta.
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 add input label card -y
  docker compose up -d --build web
  ```
- **Archivos:** `web/src/components/ui/{input,label,card}.tsx`, `web/package.json`, `web/pnpm-lock.yaml`.
- **Verificación:** `pnpm lint`; `pnpm build`; `docker compose exec web pnpm list cn radix-ui` (si aplica).
- **Commit:** `feat(web): agregar input, label y card de shadcn`

### Paso 4 — Toaster y política de toasts

- **Qué:** añadir `sonner`, simplificar el wrapper a light, montar `<Toaster />`, crear `feedback.ts` y probar un toast temporal.
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 add sonner -y
  docker compose exec web pnpm remove next-themes
  # si lucide-react quedó sin uso, quitarlo también
  docker compose up -d --build web
  ```
- **Archivos:** `web/src/components/ui/sonner.tsx`, `web/src/app/layout.tsx`, `web/src/lib/api/feedback.ts`, `web/src/app/(protected)/products/page.tsx` (botón temporal), `web/package.json`, `web/pnpm-lock.yaml`.
- **Verificación:** `pnpm lint`; `pnpm build`; abrir `/products`, pulsar el botón temporal y ver el toast; **eliminar el botón temporal** antes del commit; `grep -R "next-themes" web/src` sin resultados.
- **Commit:** `feat(web): montar Sonner y centralizar los toasts`

### Paso 5 — Adoptar el botón de shadcn

- **Qué:** reemplazar el `Button` propio por el de shadcn; crear `LoadingButton`; actualizar consumidores.
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 add button -y -o
  docker compose up -d --build web
  ```
- **Archivos:** `web/src/components/ui/button.tsx`, `web/src/components/ui/loading-button.tsx`, `web/src/components/layout/app-header.tsx`, `web/src/app/(protected)/products/page.tsx`, `web/src/components/auth/login-form.tsx`.
- **Verificación:** `pnpm lint`; `pnpm build`; login, header y botón “Verificar sesión” siguen funcionando; `isLoading` se comporta igual.
- **Commit:** `refactor(web): adoptar el botón de shadcn y conservar el estado de carga`

### Paso 6 — Migrar el login a RHF + Zod + shadcn

- **Qué:** añadir `form` y `alert`; crear `loginSchema`; reescribir `login-form.tsx`; parchear `FormMessage`; eliminar `text-field.tsx`; adaptar la alerta de `products`.
- **Comandos:**
  ```bash
  docker compose exec web pnpm dlx shadcn@4.24.0 add form alert -y -o
  docker compose up -d --build web
  ```
- **Archivos:** `web/src/components/ui/form.tsx`, `web/src/components/ui/alert.tsx`, `web/src/lib/schemas/auth.ts`, `web/src/components/auth/login-form.tsx`, `web/src/app/(protected)/products/page.tsx`, eliminar `web/src/components/ui/text-field.tsx`.
- **Verificación:**
  - admin y manager → `/products`;
  - usuario inexistente y contraseña incorrecta → mensajes distintos, sin redirigir;
  - campos vacíos → errores inline;
  - `encodeURIComponent` en la query;
  - sin credenciales en `localStorage` ni en consola;
  - `aria-invalid`, `aria-describedby`, `aria-live`;
  - `pnpm lint`; `pnpm build`.
- **Commit:** `refactor(web): migrar el login a react-hook-form, zod y shadcn`

### Paso 7 — Limpieza, README y verificación final

- **Qué:** confirmar que no quedan duplicados ni toasts temporales; pasar el éxito de “Sesión válida” a toast; documentar el cambio en el README.
- **Archivos:** `README.md`, `web/src/app/(protected)/products/page.tsx`, limpieza de `web/src/components/ui/` si quedó algún archivo sin uso.
- **Verificación final:**
  ```bash
  docker compose up -d --build db api web
  docker compose ps
  docker compose exec web pnpm lint
  docker compose exec web pnpm build
  curl -I http://localhost:3001
  ```
  - login admin/manager; 401 distintos; campos vacíos; toast; 360 px; escritorio; hot reload; `components.json` sobrevive al rebuild.
- **Commit:** `docs: documentar shadcn, formularios y toasts en el front`

---

## 10. Matriz de verificación manual

| Escenario | Resultado esperado |
|---|---|
| Login `admin@prueba.local` / `Admin123!` | Redirige a `/products`; rol ADMIN |
| Login `manager@prueba.local` / `Manager123!` | Redirige a `/products`; rol MANAGER |
| Usuario inexistente | Alert inline `El usuario no existe`; no redirige |
| Contraseña incorrecta | Alert inline `La contraseña es incorrecta`; no redirige |
| Campos vacíos | Mensajes inline bajo cada campo; no hay petición |
| Error de red (API detenida) | Alert inline con el mensaje de red; no redirige |
| Toast temporal | Aparece una vez; se elimina el botón de prueba |
| 360 px | Card y campos sin desbordar; labels visibles; foco visible |
| Network tab | `X-Jwt-Secret`, credenciales codificadas, `no-store` |
| `localStorage` | Solo `upc.accessToken`; nada de usuario/contraseña |
| Hot reload | Un cambio de texto se refleja sin reiniciar |
| Dark mode | No existe; `color-scheme: light`; sin `.dark` |

---

## 11. Riesgos y trampas

1. **shadcn 4.24 cambió de base por defecto.** Sin `-b radix`, `button`/`label` pueden salir con Base UI y `form` con Radix. Usar base Radix.
2. **`init` reescribe `globals.css`.** Reescribirlo en el mismo paso con el mapeo; no dejar que un preset imponga colores/fuentes.
3. **`components.json` no está montado.** Sin `docker cp` + volumen, se pierde al reconstruir. No crear el archivo vacío antes del montaje o Docker crea un directorio.
4. **`node_modules` está en la imagen.** `pnpm add` no sobrevive a `docker compose up` sin `--build`.
5. **`shadcn add` sobrescribe archivos.** Usar `-o` solo cuando se migra conscientemente (`button`, `alert`); no usar `-o` a ciegas en todos los pasos.
6. **Colisiones de nombres.** `form` depende de `button` y `label`; por eso el botón se adopta antes de añadir `form`. `alert` se añade en el paso del login.
7. **Sonner arrastra `next-themes` y `lucide-react`.** Simplificar el wrapper y eliminar `next-themes`; si no se usan iconos, quitar `lucide-react`.
8. **`FormMessage` no trae `aria-live`.** Parchearlo; sin eso no se cumple la accesibilidad pedida.
9. **Foco distinto.** shadcn usa `ring` de 3 px; el plan 09 usaba outline de 2 px. Mismo color steel; se documenta como adaptación.
10. **Alturas y radios.** `Input` mide 36 px y `Card` usa `rounded-xl`/sombra; ajustar a 40 px y `rounded-lg`/sin sombra.
11. **`app-header` y `products` usan la API antigua del botón.** Actualizarlos en el mismo commit que reemplaza `button.tsx`.
12. **Propiedad root.** El CLI puede escribir archivos como root en el host; revisar permisos.
13. **`pnpm build` con el dev server activo.** Puede tocar `.next`; si falla, reiniciar `web` o limpiar solo el volumen `web-next`.
14. **CSS de shadcn en Turbopack.** `next.config.ts` tiene una regla `*.css` con `@tailwindcss/turbopack`; si `@import "shadcn/tailwind.css"` o `tw-animate-css` falla, verificar que ambos paquetes estén instalados y reconstruir.
15. **Zod v4 + resolvers viejos.** Usar `@hookform/resolvers@7.0.10`; versiones anteriores no soportan Zod 4.
16. **No convertir `upcCode` a número.** Se perderían los ceros iniciales que el contrato 07 exige.

---

## 12. Supuestos para el README

- Se sustituye la decisión del plan 09 “sin librerías de UI”: ahora **shadcn/ui (Radix) + Sonner + React Hook Form + Zod**.
- shadcn `4.24.0`, estilo `new-york`, base Radix, CSS variables; sin Base UI y sin preset.
- **Sin modo oscuro**: `color-scheme: light`, sin bloque `.dark`; el `Toaster` usa `theme="light"`.
- `components.json` se versiona y se monta en `docker-compose.yml` para que el CLI persista.
- `node_modules` sigue en la imagen; tras cambiar dependencias hay que reconstruir `web`.
- Los tokens del plan 09 se conservan; las variables semánticas de shadcn se mapean encima.
- `LoadingButton` es el único componente propio que sobrevive porque shadcn no modela `isLoading`.
- `role-badge` se conserva hasta que se añada `badge` en el plan 10/11.
- Componentes diferidos: `table`, `dialog`/`alert-dialog`, `select`, `badge`.
- No se toca `api/` ni el contrato de autenticación.

## 13. Fuera de alcance

- Listado, detalle, tabla, formulario de productos, categorías/subcategorías y CRUD (planes 10 y 11).
- Modo oscuro, temas alternativos, fuentes externas.
- Tests automatizados (el proyecto sigue sin framework de tests en `web/`).
- Cambios en `api/`, en el contrato 07 o en la lógica de sesión del plan 09.
