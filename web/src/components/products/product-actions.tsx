import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/api/types";
import { CanWrite } from "@/lib/auth/can-write";

interface ProductActionsProps {
  product: Product;
}

export function ProductActions({ product }: ProductActionsProps) {
  return (
    <CanWrite>
      <Button asChild variant="secondary" className="min-h-10">
        <Link href={`/products/${product.id}/edit`}>Editar</Link>
      </Button>
    </CanWrite>
  );
}
