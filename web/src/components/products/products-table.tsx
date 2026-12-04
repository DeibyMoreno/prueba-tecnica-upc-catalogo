"use client";

import Link from "next/link";

import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UpcCode } from "@/components/ui/upc-code";
import { formatUtcIso } from "@/lib/format/date";
import { CanWrite } from "@/lib/auth/can-write";
import type { Product } from "@/lib/api/types";

interface ProductsTableProps {
  list: Product[];
}

function formatCell(value: string | null | undefined): string {
  if (value == null || value === "") {
    return "—";
  }
  return value;
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

export function ProductsTable({ list }: ProductsTableProps) {
  return (
    <Table>
      <TableCaption className="sr-only">
        {list.length} productos en el catálogo
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[150px] sm:w-[190px]">UPC</TableHead>
          <TableHead>Nombre</TableHead>
          <TableHead className="hidden w-[120px] md:table-cell">
            Categoría
          </TableHead>
          <TableHead className="hidden w-[140px] md:table-cell">
            Subcategoría
          </TableHead>
          <TableHead className="hidden w-[170px] lg:table-cell">
            Alta
          </TableHead>
          <TableHead className="hidden w-[170px] lg:table-cell">
            Modificación
          </TableHead>
          <TableHead className="hidden w-[56px] text-right sm:table-cell">
            Acciones
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.map((product) => (
          <TableRow key={product.id}>
            <TableCell>
              <Link
                href={`/products/${product.id}`}
                className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <UpcCode value={product.upcCode} size="sm" showStatus />
              </Link>
            </TableCell>
            <TableCell>
              <Link
                href={`/products/${product.id}`}
                className="block max-w-[38vw] truncate font-medium text-ink hover:text-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:max-w-none"
              >
                {formatCell(product.upcDescription)}
              </Link>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <span className="font-mono text-xs text-slate">
                {formatCell(product.categoryCode)}
              </span>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <span className="font-mono text-xs text-slate">
                {formatCell(product.subCategoryCode)}
              </span>
            </TableCell>
            <TableCell className="hidden lg:table-cell">
              <span className="font-mono tabular text-xs text-slate">
                {formatCell(formatUtcIso(product.dateAdded))}
              </span>
            </TableCell>
            <TableCell className="hidden lg:table-cell">
              <span className="font-mono tabular text-xs text-slate">
                {formatCell(formatUtcIso(product.updatedDate))}
              </span>
            </TableCell>
            <TableCell className="hidden text-right sm:table-cell">
              <CanWrite>
                <DeleteProductDialog
                  product={product}
                  size="sm"
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Eliminar producto"
                      className="ml-auto text-slate hover:bg-danger/10 hover:text-danger"
                    >
                      <TrashIcon />
                    </Button>
                  }
                />
              </CanWrite>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
