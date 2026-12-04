"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { LoadingScreen } from "@/components/layout/loading-screen";
import { NotFoundProduct } from "@/components/products/not-found-product";
import { ProductEditSkeleton } from "@/components/products/product-edit-skeleton";
import { ProductForm } from "@/components/products/product-form";
import { ProductsError } from "@/components/products/products-error";
import { useSession } from "@/components/session/session-provider";
import { ApiError, isApiError } from "@/lib/api/client";
import { getProduct } from "@/lib/api/products";
import type { Product } from "@/lib/api/types";
import { useCanWrite } from "@/lib/auth/can-write";
import { buildEditDefaults } from "@/lib/format/audit";

const ID_RE = /^\d+$/;

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const numericId = ID_RE.test(id) ? Number.parseInt(id, 10) : null;

  const router = useRouter();
  const { user } = useSession();
  const canWrite = useCanWrite();

  useEffect(() => {
    if (!canWrite) {
      router.replace("/products");
    }
  }, [canWrite, router]);

  if (!canWrite || !user) {
    return <LoadingScreen message="Redirigiendo…" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb />
      <section>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Editar producto
        </h1>
        <p className="mt-1 text-sm text-slate">
          Actualiza los datos del producto y guarda los cambios.
        </p>
      </section>
      {numericId == null ? (
        <NotFoundProduct description="El identificador del producto debe ser un número entero." />
      ) : (
        <EditProductInner key={numericId} productId={numericId} />
      )}
    </div>
  );
}

interface InnerProps {
  productId: number;
}

function EditProductInner({ productId }: InnerProps) {
  const { api, user } = useSession();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;

    getProduct(api, productId)
      .then((data) => {
        if (active) {
          setProduct(data);
        }
      })
      .catch((caught) => {
        if (!active) {
          return;
        }
        setError(
          isApiError(caught)
            ? caught
            : new ApiError("No se pudo cargar el producto.", {
                kind: "http",
                status: 500,
                code: "UnknownError",
              }),
        );
      });

    return () => {
      active = false;
    };
  }, [api, user, productId, reloadKey]);

  const initialValues = useMemo(
    () =>
      product && user
        ? buildEditDefaults(product, { username: user.username })
        : null,
    [product, user],
  );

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
          setReloadKey((current) => current + 1);
        }}
      />
    );
  }

  if (!product || !initialValues) {
    return <ProductEditSkeleton />;
  }

  return (
    <ProductForm
      mode="edit"
      initialValues={initialValues}
      currentProductId={product.id}
      submitLabel="Guardar cambios"
    />
  );
}

function Breadcrumb() {
  return (
    <nav
      aria-label="Ruta"
      className="flex items-center gap-2 text-sm text-slate"
    >
      <Link
        href="/products"
        className="rounded-sm text-steel hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Productos
      </Link>
      <span aria-hidden="true" className="text-slate/60">
        /
      </span>
      <span className="text-slate">Editar</span>
    </nav>
  );
}
