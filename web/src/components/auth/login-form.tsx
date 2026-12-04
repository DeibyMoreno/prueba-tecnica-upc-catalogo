"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSession } from "@/components/session/session-provider";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/ui/loading-button";
import { isApiError } from "@/lib/api/client";
import { loginSchema, type LoginValues } from "@/lib/schemas/auth";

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
  const [formError, setFormError] = useState<unknown>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
    mode: "onSubmit",
  });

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

  async function onSubmit(values: LoginValues) {
    setFormError(null);

    try {
      await login({
        username: values.username.trim(),
        password: values.password,
      });
      router.replace("/products");
    } catch (error) {
      setFormError(error);
    }
  }

  const errorTitle = formError ? loginErrorTitle(formError) : undefined;
  const errorMessage = isApiError(formError)
    ? formError.message
    : formError
      ? "No se pudo iniciar sesión."
      : null;

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-md border border-white/25 font-mono text-[11px] font-semibold tracking-[0.06em] text-white">
            UPC
          </span>
          <span className="text-sm font-semibold tracking-tight">
            Catálogo de productos
          </span>
        </div>

        <div className="max-w-md">
          <p className="text-sm text-white/60">Identificador del catálogo</p>
          <p className="mt-3 font-mono tabular text-4xl tracking-[0.14em] text-white">
            0 12345 67890 5
          </p>
          <p className="mt-6 text-base leading-relaxed text-white/75">
            Consulta y administra los productos del catálogo. Cada producto se
            identifica por su código UPC de 12 dígitos.
          </p>
        </div>

        <p className="text-xs text-white/45">Acceso restringido · uso interno</p>
      </aside>

      <div className="flex min-h-dvh items-center justify-center bg-surface px-5 py-12 sm:px-8">
        <div className="w-full max-w-[360px]">
          <div className="mb-8 flex items-center justify-between">
            <div className="inline-flex items-center gap-2.5 lg:hidden">
              <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand font-mono text-[11px] font-semibold tracking-[0.06em] text-white">
                UPC
              </span>
              <span className="text-sm font-semibold tracking-tight text-ink">
                Catálogo de productos
              </span>
            </div>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Iniciar sesión
          </h1>
          <p className="mt-1.5 text-sm text-slate">
            Accede con tu cuenta para consultar y administrar el catálogo.
          </p>

          <Form {...form}>
            <form
              className="mt-8 flex flex-col gap-4"
              onSubmit={form.handleSubmit(onSubmit)}
              noValidate
            >
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Usuario</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        autoComplete="username"
                        disabled={form.formState.isSubmitting}
                        onChange={(event) => {
                          field.onChange(event);
                          if (formError) {
                            setFormError(null);
                          }
                        }}
                        required
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contraseña</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        autoComplete="current-password"
                        disabled={form.formState.isSubmitting}
                        onChange={(event) => {
                          field.onChange(event);
                          if (formError) {
                            setFormError(null);
                          }
                        }}
                        required
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {formError ? (
                <Alert
                  variant="destructive"
                  aria-live="assertive"
                  aria-atomic="true"
                >
                  <AlertTitle>{errorTitle}</AlertTitle>
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              ) : null}

              <LoadingButton
                type="submit"
                isLoading={form.formState.isSubmitting}
                loadingText="Ingresando…"
                className="mt-2 w-full"
              >
                Iniciar sesión
              </LoadingButton>
            </form>
          </Form>
        </div>
      </div>
    </main>
  );
}
