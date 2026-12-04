"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { CanWrite } from "@/lib/auth/can-write";

export function ProductsEmpty() {
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-surface px-6 py-14 text-center"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-10 items-center justify-center rounded-md border border-border bg-surface-raised font-mono text-[11px] font-semibold tracking-[0.06em] text-slate"
      >
        UPC
      </span>
      <p className="text-sm font-semibold text-ink">El catálogo está vacío</p>
      <p className="max-w-sm text-sm text-slate">
        Todavía no hay productos registrados. Crea el primero o ejecuta la carga
        inicial desde el CSV para empezar a administrar el catálogo.
      </p>
      <CanWrite>
        <Button asChild className="mt-1">
          <Link href="/products/new">Crear producto</Link>
        </Button>
      </CanWrite>
    </div>
  );
}
