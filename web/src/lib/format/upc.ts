const UPC_RE = /^\d{12}$/;

export function isUpcString(value: unknown): value is string {
  return typeof value === "string" && UPC_RE.test(value);
}

export function formatUpc(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  return UPC_RE.test(value) ? value : null;
}

/**
 * Agrupa un UPC-A de 12 dígitos con la estructura real del estándar:
 * 1 dígito de sistema + 5 fabricante + 5 producto + 1 verificador.
 * Ej: 012345678905 -> "0 12345 67890 5".
 * Valores no canónicos (CSV sucio) se devuelven tal cual.
 */
export function formatUpcGroups(
  value: string | null | undefined,
): string | null {
  if (value == null || value === "") {
    return null;
  }
  if (!UPC_RE.test(value)) {
    return value;
  }
  return `${value.slice(0, 1)} ${value.slice(1, 6)} ${value.slice(6, 11)} ${value.slice(11)}`;
}

export function isValidUpc(value: string | null | undefined): boolean {
  return typeof value === "string" && UPC_RE.test(value);
}
