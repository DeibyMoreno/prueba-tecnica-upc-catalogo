import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { formatUtcIso } from "@/lib/format/date";
import { formatUpc } from "@/lib/format/upc";
import type { Product } from "@/lib/api/types";

interface DetailRow {
  label: string;
  value: string;
  monospace?: boolean;
  title?: string;
}

function valueOrDash(value: string | null | undefined): string {
  if (value == null || value === "") {
    return "Sin valor";
  }
  return value;
}

export function ProductsDetail({ product }: { product: Product }) {
  const upc = formatUpc(product.upcCode) ?? product.upcCode;

  const rows: DetailRow[] = [
    { label: "UPC", value: valueOrDash(upc), monospace: true },
    {
      label: "Categoría",
      value: `${product.categoryCode} › ${product.subCategoryCode}`,
      monospace: true,
    },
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
      value: product.sourceId == null ? "Sin valor" : String(product.sourceId),
      monospace: true,
      title: product.sourceId == null
        ? "El producto fue creado desde el Front; no tiene Id del CSV de origen."
        : "Identificador del archivo CSV de origen (no único, solo trazabilidad).",
    },
    {
      label: "Descripción",
      value: valueOrDash(product.upcDescription),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
            PRODUCTO
          </p>
          <p className="text-xl font-semibold tracking-tight text-ink">
            {product.upcDescription && product.upcDescription.length > 0
              ? product.upcDescription
              : "Producto sin descripción"}
          </p>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[140px_1fr]">
            {rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-sm font-medium text-muted-foreground">
                  {row.label}
                </dt>
                <dd
                  title={row.title}
                  className={
                    row.monospace
                      ? "whitespace-nowrap font-mono text-sm text-ink"
                      : "text-sm text-ink"
                  }
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <div>
        <Button asChild variant="secondary">
          <Link href="/products">Volver al listado</Link>
        </Button>
      </div>
    </div>
  );
}
