"use client";

import Link from "next/link";

import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/api/types";
import { CanWrite } from "@/lib/auth/can-write";

interface ProductActionsProps {
  product: Product;
  onAfterDelete?: () => void;
}

export function ProductActions({ product, onAfterDelete }: ProductActionsProps) {
  return (
    <CanWrite>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild>
          <Link href={`/products/${product.id}/edit`}>Editar producto</Link>
        </Button>
        <DeleteProductDialog
          product={product}
          onDeleted={onAfterDelete}
          trigger={
            <Button
              variant="ghost"
              className="text-danger hover:bg-danger/10 hover:text-danger"
            >
              Eliminar
            </Button>
          }
        />
      </div>
    </CanWrite>
  );
}
