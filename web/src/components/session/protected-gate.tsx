"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/app-header";
import { Container } from "@/components/layout/container";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { useSession } from "@/components/session/session-provider";

export function ProtectedGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { loading, token, user } = useSession();

  useEffect(() => {
    if (!loading && (!token || !user)) {
      router.replace("/login");
    }
  }, [loading, token, user, router]);

  if (loading) {
    return <LoadingScreen message="Cargando sesión…" />;
  }

  if (!token || !user) {
    return <LoadingScreen message="Redirigiendo al inicio de sesión…" />;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <AppHeader />
      <main className="flex-1">
        <Container className="py-6 sm:py-8">{children}</Container>
      </main>
      <footer className="border-t border-border">
        <Container className="flex items-center justify-between gap-3 py-4 text-xs text-slate">
          <span>Catálogo de productos UPC</span>
          <span className="font-mono tabular">Gestión de catálogo</span>
        </Container>
      </footer>
    </div>
  );
}
