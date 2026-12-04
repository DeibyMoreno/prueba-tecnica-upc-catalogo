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
import { getCategories, getSubcategories } from "@/lib/api/categories";
import type { Category, Subcategory } from "@/lib/api/types";
import { useSession } from "@/components/session/session-provider";

export interface CategoriesContextValue {
  categories: Category[] | null;
  loading: boolean;
  error: ApiError | null;
  refresh: () => Promise<void>;
  loadSubcategories: (categoryCode: string) => Promise<Subcategory[]>;
  getCachedSubcategories: (
    categoryCode: string | null,
  ) => Subcategory[] | undefined;
}

const CategoriesContext = createContext<CategoriesContextValue | null>(null);

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function unknownError(message: string): ApiError {
  return new ApiError(message, {
    kind: "http",
    status: 500,
    code: "UnknownError",
  });
}

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const { api, token, user } = useSession();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const fetchedOnce = useRef(false);
  const subcategoriesCache = useRef<Map<string, Subcategory[]>>(new Map());
  const inFlight = useRef<Map<string, Promise<Subcategory[]>>>(new Map());

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCategories(api);
      setCategories(data);
      setError(null);
    } catch (caught) {
      setError(
        isApiError(caught)
          ? caught
          : unknownError("No se pudieron cargar las categorías."),
      );
      setCategories((current) => current);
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
    void fetchCategories();
  }, [token, user, fetchCategories]);

  const refresh = useCallback(async () => {
    subcategoriesCache.current.clear();
    await fetchCategories();
  }, [fetchCategories]);

  const loadSubcategories = useCallback(
    async (categoryCode: string): Promise<Subcategory[]> => {
      const key = normalizeCode(categoryCode);
      const cached = subcategoriesCache.current.get(key);
      if (cached) {
        return cached;
      }

      const pending = inFlight.current.get(key);
      if (pending) {
        return pending;
      }

      const promise = getSubcategories(api, categoryCode)
        .then((data) => {
          subcategoriesCache.current.set(key, data);
          return data;
        })
        .finally(() => {
          inFlight.current.delete(key);
        });

      inFlight.current.set(key, promise);
      return promise;
    },
    [api],
  );

  const getCachedSubcategories = useCallback(
    (categoryCode: string | null): Subcategory[] | undefined => {
      if (!categoryCode) {
        return undefined;
      }
      return subcategoriesCache.current.get(normalizeCode(categoryCode));
    },
    [],
  );

  const value = useMemo<CategoriesContextValue>(
    () => ({
      categories,
      loading,
      error,
      refresh,
      loadSubcategories,
      getCachedSubcategories,
    }),
    [
      categories,
      loading,
      error,
      refresh,
      loadSubcategories,
      getCachedSubcategories,
    ],
  );

  return (
    <CategoriesContext.Provider value={value}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories(): CategoriesContextValue {
  const ctx = useContext(CategoriesContext);
  if (!ctx) {
    throw new Error("useCategories debe usarse dentro de CategoriesProvider");
  }
  return ctx;
}
