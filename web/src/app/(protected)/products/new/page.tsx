"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { LoadingScreen } from "@/components/layout/loading-screen";
import { ProductForm } from "@/components/products/product-form";
import { useSession } from "@/components/session/session-provider";
import { useCanWrite } from "@/lib/auth/can-write";
import { buildCreateDefaults } from "@/lib/format/audit";

export default function NewProductPage() {
  const router = useRouter();
  const { user } = useSession();
  const canWrite = useCanWrite();

  const initialValues = useMemo(
    () => (user ? buildCreateDefaults(user) : null),
    [user],
  );

  useEffect(() => {
    if (!canWrite) {
      router.replace("/products");
    }
  }, [canWrite, router]);

  if (!canWrite || !user || !initialValues) {
    return <LoadingScreen message="Redirigiendo…" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb />
      <section>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Nuevo producto
        </h1>
        <p className="mt-1 text-sm text-slate">
          Completa los datos del producto. El UPC debe tener 12 dígitos.
        </p>
      </section>

      <ProductForm
        mode="create"
        initialValues={initialValues}
        submitLabel="Crear producto"
      />
    </div>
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
      <span className="text-slate">Nuevo</span>
    </nav>
  );
}
