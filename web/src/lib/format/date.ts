const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function isUtcIsoDateString(value: unknown): value is string {
  return typeof value === "string" && ISO_DATE_RE.test(value);
}

export function formatUtcIso(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  return ISO_DATE_RE.test(value) ? value : null;
}
