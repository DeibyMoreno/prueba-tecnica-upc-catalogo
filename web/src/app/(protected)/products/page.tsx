"use client";

import Link from "next/link";

import { ProductsEmpty } from "@/components/products/products-empty";
import { ProductsError } from "@/components/products/products-error";
import { useProducts } from "@/components/products/products-provider";
import { ProductsTable } from "@/components/products/products-table";
import { ProductsTableSkeleton } from "@/components/products/products-table-skeleton";
import { Button } from "@/components/ui/button";
import { CanWrite } from "@/lib/auth/can-write";

export default function ProductsPage() {
  const { list, loading, error, refresh } = useProducts();

  const initialLoading = loading && list === null;
  const refreshError = error && list !== null ? error : null;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Productos
          </h1>
          <p className="mt-2 text-sm text-slate">
            {list != null
              ? `Tabla con ${list.length} productos · primera carga`
              : "Cargando el catálogo…"}
          </p>
        </div>
        <CanWrite>
          <Button asChild className="min-h-10">
            <Link href="/products/new">Nuevo producto</Link>
          </Button>
        </CanWrite>
      </section>

      {refreshError ? (
        <ProductsError
          message={`${refreshError.message} (mostrando datos en caché)`}
          isRetrying={loading}
          onRetry={refresh}
        />
      ) : null}

      {error && list === null ? (
        <ProductsError
          message={error.message}
          isRetrying={loading}
          onRetry={refresh}
        />
      ) : null}

      {initialLoading ? <ProductsTableSkeleton /> : null}

      {!initialLoading && list !== null && list.length === 0 ? (
        <ProductsEmpty />
      ) : null}

      {!initialLoading && list !== null && list.length > 0 ? (
        <ProductsTable list={list} />
      ) : null}
    </div>
  );
}
