import Link from "next/link";

import { ProductActions } from "@/components/products/product-actions";
import { Button } from "@/components/ui/button";
import { UpcCode } from "@/components/ui/upc-code";
import { formatUtcIso } from "@/lib/format/date";
import type { Product } from "@/lib/api/types";

interface DetailRow {
  label: string;
  value: string;
  monospace?: boolean;
  title?: string;
}

function valueOrDash(value: string | null | undefined): string {
  if (value == null || value === "") {
    return "—";
  }
  return value;
}

export function ProductsDetail({
  product,
  onAfterDelete,
}: {
  product: Product;
  onAfterDelete?: () => void;
}) {
  const name =
    product.upcDescription && product.upcDescription.length > 0
      ? product.upcDescription
      : "Producto sin descripción";

  const spec: DetailRow[] = [
    {
      label: "Descripción",
      value: valueOrDash(product.upcDescription),
    },
    {
      label: "Categoría",
      value: valueOrDash(product.categoryCode),
      monospace: true,
    },
    {
      label: "Subcategoría",
      value: valueOrDash(product.subCategoryCode),
      monospace: true,
    },
  ];

  const audit: DetailRow[] = [
    {
      label: "Alta",
      value: valueOrDash(formatUtcIso(product.dateAdded)),
      monospace: true,
    },
    {
      label: "Modificación",
      value: valueOrDash(formatUtcIso(product.updatedDate)),
      monospace: true,
    },
    { label: "Alta por", value: valueOrDash(product.addedBy) },
    { label: "Modificado por", value: valueOrDash(product.modifiedBy) },
    {
      label: "Id origen",
      value: product.sourceId == null ? "—" : String(product.sourceId),
      monospace: true,
      title:
        product.sourceId == null
          ? "El producto fue creado desde el front; no tiene Id del CSV de origen."
          : "Identificador del archivo CSV de origen (no único, solo trazabilidad).",
    },
  ];

  function rows(items: DetailRow[], stacked = false) {
    return items.map((row) => (
      <div
        key={row.label}
        className={
          stacked
            ? "flex flex-col gap-0.5 px-5 py-3"
            : "grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-baseline"
        }
      >
        <dt className="text-xs font-medium text-slate">{row.label}</dt>
        <dd
          title={row.title}
          className={
            row.monospace
              ? "break-words font-mono tabular text-sm text-ink"
              : "break-words text-sm text-ink"
          }
        >
          {row.value}
        </dd>
      </div>
    ));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {name}
          </h1>
          <div className="mt-3">
            <UpcCode value={product.upcCode} size="lg" showStatus />
          </div>
        </div>
        <ProductActions product={product} onAfterDelete={onAfterDelete} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="overflow-hidden rounded-lg border border-border bg-surface">
          <header className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-ink">
              Datos del producto
            </h2>
          </header>
          <dl className="divide-y divide-border">{rows(spec)}</dl>
        </section>

        <aside className="overflow-hidden rounded-lg border border-border bg-surface">
          <header className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-ink">Auditoría</h2>
          </header>
          <dl className="divide-y divide-border">{rows(audit, true)}</dl>
        </aside>
      </div>

      <div>
        <Button asChild variant="secondary">
          <Link href="/products">Volver al listado</Link>
        </Button>
      </div>
    </div>
  );
}
