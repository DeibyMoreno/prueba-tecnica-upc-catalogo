"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { LoadingScreen } from "@/components/layout/loading-screen";
import { ProductForm } from "@/components/products/product-form";
import { useSession } from "@/components/session/session-provider";
import { Card, CardContent } from "@/components/ui/card";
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
        <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
          NUEVO PRODUCTO
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          Crear producto
        </h1>
        <p className="mt-2 text-sm text-slate">
          Completa los datos del producto. El UPC debe tener 12 dígitos.
        </p>
      </section>

      <Card>
        <CardContent>
          <ProductForm
            mode="create"
            initialValues={initialValues}
            submitLabel="Crear producto"
          />
        </CardContent>
      </Card>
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
        className="text-steel hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel"
      >
        Productos
      </Link>
      <span aria-hidden="true">›</span>
      <span className="font-mono text-xs tracking-[0.08em]">Nuevo</span>
    </nav>
  );
}
