export type Role = "admin" | "manager";

export interface AuthUser {
  username: string;
  role: Role;
}

export interface JwtPayload {
  username?: unknown;
  email?: unknown;
  sub?: unknown;
  id?: unknown;
  role?: unknown;
  [key: string]: unknown;
}

function toBase64(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const remainder = normalized.length % 4;
  return remainder === 0 ? normalized : normalized + "=".repeat(4 - remainder);
}

function decodeBase64Url(value: string): string | null {
  try {
    const binary = atob(toBase64(value));
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function asIdentifier(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

export function decodeJwtPayload(token: string): JwtPayload | null {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    const payload: unknown = JSON.parse(decoded);
    if (
      typeof payload !== "object" ||
      payload === null ||
      Array.isArray(payload)
    ) {
      return null;
    }
    return payload as JwtPayload;
  } catch {
    return null;
  }
}

export function userFromToken(token: string): AuthUser | null {
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return null;
  }

  const role = payload.role;
  if (role !== "admin" && role !== "manager") {
    return null;
  }

  const username =
    asIdentifier(payload.username) ??
    asIdentifier(payload.email) ??
    asIdentifier(payload.sub) ??
    asIdentifier(payload.id);

  if (!username) {
    return null;
  }

  return { username, role };
}
