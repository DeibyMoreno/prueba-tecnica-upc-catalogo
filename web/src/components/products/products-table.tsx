"use client";

import Link from "next/link";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import { CanWrite } from "@/lib/auth/can-write";
import { formatUtcIso } from "@/lib/format/date";
import { formatUpc } from "@/lib/format/upc";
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

export function ProductsTable({ list }: ProductsTableProps) {
  return (
    <Table>
      <TableCaption>{list.length} productos</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="font-mono tracking-[0.08em]">UPC</TableHead>
          <TableHead>Nombre</TableHead>
          <TableHead>Categoría</TableHead>
          <TableHead>Subcategoría</TableHead>
          <TableHead className="font-mono tracking-[0.08em]">Alta</TableHead>
          <TableHead className="font-mono tracking-[0.08em]">
            Modificación
          </TableHead>
          <TableHead className="text-right">Eliminar</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.map((product) => {
          const upc = formatUpc(product.upcCode) ?? product.upcCode;
          return (
            <TableRow key={product.id}>
              <TableCell className="font-mono">
                <Link
                  href={`/products/${product.id}`}
                  className="text-steel hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel"
                >
                  {formatCell(upc)}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/products/${product.id}`}
                  className="text-ink hover:text-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel"
                >
                  {formatCell(product.upcDescription)}
                </Link>
              </TableCell>
              <TableCell className="font-mono">
                {product.categoryCode}
              </TableCell>
              <TableCell className="font-mono">
                {product.subCategoryCode}
              </TableCell>
              <TableCell className="font-mono">
                {formatCell(formatUtcIso(product.dateAdded))}
              </TableCell>
              <TableCell className="font-mono">
                {formatCell(formatUtcIso(product.updatedDate))}
              </TableCell>
              <TableCell className="text-right">
                <CanWrite>
                  <DeleteProductDialog product={product} size="sm" />
                </CanWrite>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
