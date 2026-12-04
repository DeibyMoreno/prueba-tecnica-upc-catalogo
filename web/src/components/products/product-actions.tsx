import type { Product } from "@/lib/api/types";
import { CanWrite } from "@/lib/auth/can-write";

interface ProductActionsProps {
  product: Product;
}

export function ProductActions(props: ProductActionsProps) {
  void props;
  return <CanWrite />;
}
