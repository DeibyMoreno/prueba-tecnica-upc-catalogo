# Catálogo UPC — Sistema de diseño

## Dirección
Herramienta de administración institucional. Densa, eficiente y sobria.
Herramienta de catálogo (Vercel/Linear) con identidad propia del dominio UPC.
Evita: crema+serif+terracota, negro+neón, cards idénticas con sombra, eyebrows
en mayúsculas, meta con "·".

## Tipografía
- **IBM Plex Sans** (texto, UI, títulos) — vía `next/font/google`, `--font-plex-sans`.
- **IBM Plex Mono** (UPC, códigos de categoría, fechas) — `--font-plex-mono`.
- Jerarquía por peso + color, no solo tamaño. Escala base 14px, ratio ~1.25.
- Números dinámicos y fechas: `font-variant-numeric: tabular-nums` (utilidad `.tabular`).

## Firma
El **UPC** como identificador canónico: mono, tabular, agrupado 1·5·5·1
(ej. `7 62389 56866 2`) con marca de validez (dot verde = 12 dígitos, ámbar =
formato no canónico). Componente: `components/ui/upc-code.tsx`.

## Color (tokens en `src/app/globals.css`)
Light: paper `#eef1f5`, surface `#ffffff`, surface-raised `#f6f8fb`, ink `#111820`,
slate `#59616e`, steel (acento) `#2b5672`, mist (borde) `#d8dee7`, brand `#163a52`.
Dark: paper `#0b0f14`, surface `#121821`, surface-raised `#18202b`, ink `#e7ecf3`,
slate `#93a0b3`, steel `#82b0da`, mist `#26313e`, brand `#102a3d`.
Semánticos: danger/success/warning. Un solo acento (steel); color = significado.

## Profundidad y forma
- **Solo bordes** (borders-only). Sin sombras en superficies; overlays con `shadow-md`.
- Radios: controles 8px (`rounded-md`), contenedores 10px (`rounded-lg`), chips 6px.
- Inputs ligeramente más oscuros que su superficie (`bg-background`), inset.
- Header sticky con `bg-surface/90 backdrop-blur`; sidebar/canvas mismo color + hairline.

## Espaciado
Base 4px. Densidad de herramienta: controles h-9/h-10, celdas `px-3 py-2.5`,
secciones `gap-8`, headers de sección con `border-b` hairline.

## Patrones
- **Botón**: primario `bg-primary`; secundario `border` + `bg-secondary`; ghost;
  destructive; outline. `active:scale-[0.985]`, foco `ring-2 ring-ring/50`.
- **Tabla**: contenedor con borde + radio; header `bg-surface-raised` text-xs slate;
  filas hairline + hover `surface-raised/70`. Responsive: oculta categoría/subcat
  `< md` y fechas/acciones `< lg`/`< sm`.
- **Formulario**: secciones con título + hint a la derecha + hairline; sin cards anidadas.
  Campos de auditoría read-only en `bg-surface-raised`.
- **Estados**: empty con acción; error con retry; skeletons con shape fidelity (`animate-pulse`).
- **Login**: split. Panel de marca `bg-brand` (fijo, oscuro en ambos temas) con specimen UPC;
  formulario sobre `bg-surface`.

## Tema
Light + dark desde el inicio. `.dark` en `<html>`, script inline anti-FOUC en
`layout.tsx`, toggle CSS-only en `components/layout/theme-toggle.tsx`, preferencia en
`localStorage['upc-theme']` con fallback a `prefers-color-scheme`.
