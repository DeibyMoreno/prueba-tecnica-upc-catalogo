"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { useSession } from "@/components/session/session-provider";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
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
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-10">
      <Card className="w-full max-w-[420px]">
        <CardHeader>
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
            CATÁLOGO UPC
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Iniciar sesión
          </h1>
          <CardDescription>
            Accede con tu cuenta para consultar y administrar el catálogo.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Form {...form}>
            <form
              className="flex flex-col gap-4"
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
                className="w-full min-h-10"
              >
                Iniciar sesión
              </LoadingButton>
            </form>
          </Form>
        </CardContent>
      </Card>
    </main>
  );
}
