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

export function isRealUtcIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  const roundTrip = date.toISOString().replace(/\.\d{3}Z$/, "Z");
  return roundTrip === value;
}
