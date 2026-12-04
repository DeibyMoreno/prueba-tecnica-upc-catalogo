"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { useSession } from "@/components/session/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { isApiError } from "@/lib/api/client";

interface FieldErrors {
  username?: string;
  password?: string;
}

function loginErrorTitle(error: unknown): string {
  if (isApiError(error)) {
    if (error.kind === "network") {
      return "No se pudo conectar";
    }
    if (error.kind === "config") {
      return "Configuración incompleta";
    }
    if (error.kind === "storage") {
      return "No se pudo guardar la sesión";
    }
  }
  return "No se pudo iniciar sesión";
}

export function LoginForm() {
  const router = useRouter();
  const { login, loading, token, user } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && token && user) {
      router.replace("/products");
    }
  }, [loading, token, user, router]);

  if (loading) {
    return <LoadingScreen message="Cargando sesión…" />;
  }

  if (token && user) {
    return <LoadingScreen message="Redirigiendo al catálogo…" />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};

    if (!username.trim()) {
      nextErrors.username = "Ingresa tu usuario.";
    }
    if (!password) {
      nextErrors.password = "Ingresa tu contraseña.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      await login({ username: username.trim(), password });
      router.replace("/products");
    } catch (error) {
      setFormError(error);
    } finally {
      setSubmitting(false);
    }
  }

  const errorTitle = formError ? loginErrorTitle(formError) : undefined;
  const errorMessage = isApiError(formError)
    ? formError.message
    : formError
      ? "No se pudo iniciar sesión."
      : null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-10">
      <section className="w-full max-w-[420px] rounded-lg border border-mist bg-surface p-6 sm:p-8">
        <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
          CATÁLOGO UPC
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
          Iniciar sesión
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate">
          Accede con tu cuenta para consultar y administrar el catálogo.
        </p>

        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={handleSubmit}
          noValidate
        >
          <TextField
            id="username"
            label="Usuario"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            error={fieldErrors.username}
            disabled={submitting}
            required
          />
          <TextField
            id="password"
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            disabled={submitting}
            required
          />

          {formError ? (
            <Alert variant="error" title={errorTitle}>
              {errorMessage}
            </Alert>
          ) : null}

          <Button
            type="submit"
            isLoading={submitting}
            loadingText="Ingresando…"
            className="w-full"
          >
            Iniciar sesión
          </Button>
        </form>
      </section>
    </main>
  );
}
