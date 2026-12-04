export const TOKEN_STORAGE_KEY = "upc.accessToken";

export interface TokenSnapshot {
  token: string | null;
  initialized: boolean;
}

const SERVER_SNAPSHOT: TokenSnapshot = { token: null, initialized: false };
const listeners = new Set<() => void>();
let snapshot: TokenSnapshot = SERVER_SNAPSHOT;
let initialized = false;

function removeStoredToken(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function readToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    initialized = true;
    snapshot = { token, initialized: true };
    emit();
    return true;
  } catch {
    return false;
  }
}

export function clearToken(): void {
  if (typeof window === "undefined") {
    return;
  }

  removeStoredToken();
  initialized = true;
  snapshot = { token: null, initialized: true };
  emit();
}

export function subscribeToken(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTokenSnapshot(): TokenSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }

  if (!initialized) {
    initialized = true;
    snapshot = { token: readToken(), initialized: true };
  }

  return snapshot;
}

export function getTokenServerSnapshot(): TokenSnapshot {
  return SERVER_SNAPSHOT;
}
