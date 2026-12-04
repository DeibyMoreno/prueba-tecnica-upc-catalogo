"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { ApiError, createApiClient } from "@/lib/api/client";
import type { ApiClient, AuthUser, LoginParams } from "@/lib/api/types";
import { userFromToken } from "@/lib/auth/jwt";
import {
  clearToken,
  getTokenServerSnapshot,
  getTokenSnapshot,
  readToken,
  subscribeToken,
  writeToken,
} from "@/lib/auth/storage";

export interface SessionContextValue {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (params: LoginParams) => Promise<AuthUser>;
  logout: () => void;
  api: ApiClient;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { token, initialized } = useSyncExternalStore(
    subscribeToken,
    getTokenSnapshot,
    getTokenServerSnapshot,
  );
  const user = useMemo(() => (token ? userFromToken(token) : null), [token]);
  const loading = !initialized;

  useEffect(() => {
    if (token && !user) {
      clearToken();
    }
  }, [token, user]);

  const logout = useCallback(() => {
    clearToken();
    router.replace("/login");
  }, [router]);

  const api = useMemo(
    () =>
      createApiClient({
        getToken: () => readToken(),
        onUnauthorized: () => logout(),
      }),
    [logout],
  );

  const login = useCallback(
    async (params: LoginParams): Promise<AuthUser> => {
      const response = await api.login(params);

      if (!writeToken(response.accessToken)) {
        throw new ApiError(
          "No se pudo guardar la sesión en este navegador.",
          { kind: "storage", code: "StorageError" },
        );
      }

      const nextUser = userFromToken(response.accessToken);
      if (!nextUser) {
        clearToken();
        throw new ApiError("La sesión recibida no es válida.", {
          kind: "http",
          status: 401,
          code: "InvalidToken",
        });
      }

      return nextUser;
    },
    [api],
  );

  const value = useMemo(
    () => ({ token, user, loading, login, logout, api }),
    [token, user, loading, login, logout, api],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession debe usarse dentro de SessionProvider");
  }
  return context;
}
