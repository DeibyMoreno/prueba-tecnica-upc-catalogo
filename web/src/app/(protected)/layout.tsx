import type { ReactNode } from "react";
import { ProtectedGate } from "@/components/session/protected-gate";
import { ProductsProvider } from "@/components/products/products-provider";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ProductsProvider>
      <ProtectedGate>{children}</ProtectedGate>
    </ProductsProvider>
  );
}
