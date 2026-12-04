"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import type { Product } from "@/lib/api/types";
import { CanWrite } from "@/lib/auth/can-write";

interface ProductActionsProps {
  product: Product;
  onAfterDelete?: () => void;
}

export function ProductActions({ product, onAfterDelete }: ProductActionsProps) {
  return (
    <CanWrite>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="secondary" className="min-h-10">
          <Link href={`/products/${product.id}/edit`}>Editar</Link>
        </Button>
        <DeleteProductDialog
          product={product}
          size="default"
          onDeleted={onAfterDelete}
        />
      </div>
    </CanWrite>
  );
}
