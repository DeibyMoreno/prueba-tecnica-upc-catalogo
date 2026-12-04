"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ApiError, isApiError } from "@/lib/api/client";
import { getProducts } from "@/lib/api/products";
import type { Product } from "@/lib/api/types";
import { useSession } from "@/components/session/session-provider";

export interface ProductsContextValue {
  list: Product[] | null;
  loading: boolean;
  error: ApiError | null;
  isStale: boolean;
  refresh: () => Promise<void>;
  getCachedList: () => Product[];
  removeFromCache: (id: number) => void;
}

const ProductsContext = createContext<ProductsContextValue | null>(null);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const { api, token, user } = useSession();
  const [list, setList] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [isStale, setIsStale] = useState(false);
  const fetchedOnce = useRef(false);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProducts(api);
      setList(data);
      setError(null);
      setIsStale(false);
    } catch (caught) {
      const apiErr = isApiError(caught)
        ? caught
        : new ApiError("No se pudo cargar el catálogo.", {
            kind: "http",
            status: 500,
            code: "UnknownError",
          });
      setError(apiErr);
      setIsStale((current) => current || true);
      setList((current) => current);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (!token || !user) {
      return;
    }
    if (fetchedOnce.current) {
      return;
    }
    fetchedOnce.current = true;
    void fetchList();
  }, [token, user, fetchList]);

  const refresh = useCallback(async () => {
    await fetchList();
  }, [fetchList]);

  const getCachedList = useCallback(() => list ?? [], [list]);

  /**
   * Quita un producto del listado en memoria tras un borrado confirmado por
   * la API. No hace petición ni toca `loading`/`error`.
   */
  const removeFromCache = useCallback((id: number) => {
    setList((current) =>
      current ? current.filter((product) => product.id !== id) : current,
    );
    setIsStale(false);
  }, []);

  const value = useMemo<ProductsContextValue>(
    () => ({
      list,
      loading,
      error,
      isStale,
      refresh,
      getCachedList,
      removeFromCache,
    }),
    [list, loading, error, isStale, refresh, getCachedList, removeFromCache],
  );

  return (
    <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
  );
}

export function useProducts(): ProductsContextValue {
  const ctx = useContext(ProductsContext);
  if (!ctx) {
    throw new Error("useProducts debe usarse dentro de ProductsProvider");
  }
  return ctx;
}
