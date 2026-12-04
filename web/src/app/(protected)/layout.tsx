import type { ReactNode } from "react";
import { ProtectedGate } from "@/components/session/protected-gate";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <ProtectedGate>{children}</ProtectedGate>;
}
