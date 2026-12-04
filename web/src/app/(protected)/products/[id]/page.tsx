"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { NotFoundProduct } from "@/components/products/not-found-product";
import { ProductActions } from "@/components/products/product-actions";
import { ProductsDetail } from "@/components/products/products-detail";
import { ProductsDetailSkeleton } from "@/components/products/products-detail-skeleton";
import { ProductsError } from "@/components/products/products-error";
import { useSession } from "@/components/session/session-provider";
import { ApiError, isApiError } from "@/lib/api/client";
import { getProduct } from "@/lib/api/products";
import type { Product } from "@/lib/api/types";

const ID_RE = /^\d+$/;

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const numericId = ID_RE.test(id) ? Number.parseInt(id, 10) : null;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb />
      {numericId == null ? (
        <NotFoundProduct description="El identificador del producto debe ser un número entero." />
      ) : (
        <ProductDetailInner key={numericId} productId={numericId} />
      )}
    </div>
  );
}

interface InnerProps {
  productId: number;
}

function ProductDetailInner({ productId }: InnerProps) {
  const { api, user } = useSession();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;
    getProduct(api, productId)
      .then((data) => {
        if (!active) return;
        setProduct(data);
      })
      .catch((caught) => {
        if (!active) return;
        const apiErr = isApiError(caught)
          ? caught
          : new ApiError("No se pudo cargar el producto.", {
              kind: "http",
              status: 500,
              code: "UnknownError",
            });
        setError(apiErr);
      });

    return () => {
      active = false;
    };
  }, [api, user, productId]);

  const loading = !product && !error;

  if (error && error.status === 404) {
    return <NotFoundProduct description={error.message} />;
  }

  if (error && !product) {
    return (
      <ProductsError
        message={error.message}
        isRetrying={false}
        onRetry={() => {
          setError(null);
          getProduct(api, productId)
            .then((data) => {
              setProduct(data);
            })
            .catch((caught) => {
              const apiErr = isApiError(caught)
                ? caught
                : new ApiError("No se pudo cargar el producto.", {
                    kind: "http",
                    status: 500,
                    code: "UnknownError",
                  });
              setError(apiErr);
            });
        }}
      />
    );
  }

  if (loading) {
    return <ProductsDetailSkeleton />;
  }

  if (product) {
    return (
      <>
        <ProductsDetail product={product} />
        <ProductActions
          product={product}
          onAfterDelete={() => router.replace("/products")}
        />
      </>
    );
  }

  return null;
}

function Breadcrumb() {
  return (
    <nav
      aria-label="Ruta"
      className="flex items-center gap-2 text-sm text-slate"
    >
      <Link
        href="/products"
        className="text-steel hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel"
      >
        Productos
      </Link>
      <span aria-hidden="true">›</span>
      <span className="font-mono text-xs tracking-[0.08em]">Detalle</span>
    </nav>
  );
}
