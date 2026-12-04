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
