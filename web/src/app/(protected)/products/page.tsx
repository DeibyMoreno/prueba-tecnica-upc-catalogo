"use client";

import { useState } from "react";
import { useSession } from "@/components/session/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/role-badge";
import { isApiError } from "@/lib/api/client";
import type { Role } from "@/lib/api/types";

interface VerificationResult {
  variant: "success" | "error";
  title: string;
  message: string;
}

interface AuthenticatedUser {
  id: number;
  username: string;
  role: Role;
}

export default function ProductsPage() {
  const { user, logout, api } = useSession();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);

  if (!user) {
    return null;
  }

  async function verifySession() {
    setChecking(true);
    setResult(null);

    try {
      const data = await api.request<AuthenticatedUser>("/auth/me");
      setResult({
        variant: "success",
        title: "Sesión válida",
        message: `${data.username} (${data.role})`,
      });
    } catch (error) {
      if (isApiError(error) && error.status === 401) {
        return;
      }

      setResult({
        variant: "error",
        title:
          isApiError(error) && error.kind === "network"
            ? "No se pudo conectar"
            : "No se pudo verificar la sesión",
        message: isApiError(error)
          ? error.message
          : "No se pudo verificar la sesión.",
      });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Productos
        </h1>
        <p className="mt-2 text-sm text-slate">
          Vista temporal de verificación. El listado completo llega en el plan
          10.
        </p>
      </section>

      <section className="rounded-lg border border-mist bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Sesión activa</h2>
            <p className="mt-1 text-sm text-slate">
              Verifica que el token y el secreto llegan a la API.
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className="max-w-[220px] truncate font-mono text-sm text-ink"
              title={user.username}
            >
              {user.username}
            </span>
            <RoleBadge role={user.role} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={verifySession}
            isLoading={checking}
            loadingText="Verificando…"
          >
            Verificar sesión
          </Button>
          <Button variant="secondary" onClick={logout}>
            Cerrar sesión
          </Button>
        </div>

        {result ? (
          <div className="mt-4">
            <Alert variant={result.variant} title={result.title}>
              {result.message}
            </Alert>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-dashed border-mist bg-surface p-6">
        <h2 className="text-base font-semibold text-ink">Listado pendiente</h2>
        <p className="mt-1 text-sm text-slate">
          El listado de productos se implementará en el plan 10. Esta página
          solo comprueba el flujo de autenticación.
        </p>
      </section>
    </div>
  );
}
