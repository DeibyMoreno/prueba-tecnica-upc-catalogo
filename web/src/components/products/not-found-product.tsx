import Link from "next/link";

import { Button } from "@/components/ui/button";

interface NotFoundProductProps {
  description?: string;
}

export function NotFoundProduct({ description }: NotFoundProductProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-6 py-14 text-center">
      <span
        aria-hidden="true"
        className="inline-flex size-10 items-center justify-center rounded-md border border-border bg-surface-raised font-mono text-[11px] font-semibold tracking-[0.06em] text-slate"
      >
        UPC
      </span>
      <p className="text-sm font-semibold text-ink">
        No hay un producto con ese identificador
      </p>
      {description ? (
        <p className="max-w-sm text-sm text-slate">{description}</p>
      ) : null}
      <Button asChild variant="secondary" className="mt-1">
        <Link href="/products">Volver al listado</Link>
      </Button>
    </div>
  );
}
