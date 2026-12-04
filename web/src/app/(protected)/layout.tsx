import type { ReactNode } from "react";
import { ProtectedGate } from "@/components/session/protected-gate";
import { ProductsProvider } from "@/components/products/products-provider";
import { CategoriesProvider } from "@/components/products/categories-provider";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ProductsProvider>
      <CategoriesProvider>
        <ProtectedGate>{children}</ProtectedGate>
      </CategoriesProvider>
    </ProductsProvider>
  );
}
