"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCategories } from "@/components/products/categories-provider";
import { useProducts } from "@/components/products/products-provider";
import { useSession } from "@/components/session/session-provider";
import { isApiError } from "@/lib/api/client";
import {
  applyApiFieldError,
  toastApiError,
  toastSuccess,
} from "@/lib/api/feedback";
import type { Product, Subcategory } from "@/lib/api/types";
import { formatUpcGroups, isValidUpc } from "@/lib/format/upc";
import {
  productFormSchema,
  type ProductFormValues,
} from "@/lib/schemas/product";

const FIELDS = [
  "upcCode",
  "upcDescription",
  "categoryCode",
  "subCategoryCode",
  "dateAdded",
  "addedBy",
  "updatedDate",
  "modifiedBy",
] as const;

function toNullable(value: string | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length === 0 ? null : trimmed;
}

export interface ProductFormProps {
  mode: "create" | "edit";
  initialValues: ProductFormValues;
  currentProductId?: number;
  submitLabel: string;
}

export function ProductForm({
  mode,
  initialValues,
  currentProductId,
  submitLabel,
}: ProductFormProps) {
  const router = useRouter();
  const { api, user } = useSession();
  const { getCachedList, refresh } = useProducts();
  const {
    categories,
    loading: categoriesLoading,
    error: categoriesError,
    loadSubcategories,
    getCachedSubcategories,
  } = useCategories();

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initialValues,
    mode: "onSubmit",
  });

  const categoryCode = useWatch({
    control: form.control,
    name: "categoryCode",
  });
  const upcValue = useWatch({
    control: form.control,
    name: "upcCode",
  });
  const [subcategories, setSubcategories] = useState<Subcategory[]>(
    () => getCachedSubcategories(initialValues.categoryCode) ?? [],
  );
  const [subLoading, setSubLoading] = useState(
    () =>
      Boolean(initialValues.categoryCode) &&
      !getCachedSubcategories(initialValues.categoryCode),
  );
  const [subError, setSubError] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryCode) {
      return;
    }

    let active = true;
    loadSubcategories(categoryCode)
      .then((data) => {
        if (!active) {
          return;
        }
        setSubcategories(data);
        setSubError(null);
        setSubLoading(false);
      })
      .catch((caught) => {
        if (!active) {
          return;
        }
        setSubcategories([]);
        setSubError(
          isApiError(caught)
            ? caught.message
            : "No se pudieron cargar las subcategorías.",
        );
        setSubLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoryCode, loadSubcategories]);

  async function onSubmit(values: ProductFormValues) {
    const duplicate = getCachedList().some(
      (product) =>
        product.upcCode === values.upcCode && product.id !== currentProductId,
    );
    if (duplicate) {
      form.setError("upcCode", {
        type: "duplicate",
        message: "El UPC ya existe en el catálogo.",
      });
      return;
    }

    const payload = {
      upcCode: values.upcCode.trim(),
      upcDescription: toNullable(values.upcDescription),
      categoryCode: values.categoryCode.trim(),
      subCategoryCode: values.subCategoryCode.trim(),
      dateAdded: values.dateAdded,
      addedBy: toNullable(values.addedBy),
      updatedDate: values.updatedDate,
      modifiedBy: toNullable(values.modifiedBy) ?? user?.username ?? null,
    };

    try {
      if (mode === "edit") {
        if (currentProductId == null) {
          throw new Error("Falta el id del producto a editar.");
        }
        await api.request<Product>(`/products/${currentProductId}`, {
          method: "PUT",
          body: payload,
        });
        toastSuccess("Producto actualizado");
      } else {
        await api.request<Product>("/products", {
          method: "POST",
          body: payload,
        });
        toastSuccess("Producto creado");
      }

      await refresh();
      router.replace("/products");
    } catch (error) {
      if (applyApiFieldError(form, error, FIELDS)) {
        return;
      }
      toastApiError(error, "No se pudo guardar el producto.");
    }
  }

  const submitting = form.formState.isSubmitting;
  const upcPreview = isValidUpc(upcValue) ? formatUpcGroups(upcValue) : null;

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-8"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        {categoriesError ? (
          <Alert variant="destructive">
            <AlertTitle>No se pudieron cargar las categorías</AlertTitle>
            <AlertDescription>{categoriesError.message}</AlertDescription>
          </Alert>
        ) : null}

        <section className="flex flex-col gap-4">
          <header className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-ink">Identificación</h2>
            <span className="text-xs text-slate">
              Datos del producto en el catálogo
            </span>
          </header>

          <FormField
            control={form.control}
            name="upcCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>UPC *</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="000000000000"
                    className="font-mono tracking-[0.08em]"
                    disabled={submitting}
                    maxLength={12}
                  />
                </FormControl>
                <p className="text-xs text-slate">
                  {upcPreview
                    ? `Código agrupado: ${upcPreview}`
                    : "12 dígitos, sin espacios ni guiones."}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="upcDescription"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="text"
                    autoComplete="off"
                    disabled={submitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="categoryCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoría *</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("subCategoryCode", "");
                      form.clearErrors("subCategoryCode");
                      setSubcategories([]);
                      setSubError(null);
                      setSubLoading(true);
                    }}
                    disabled={submitting || categoriesLoading || !categories}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            categoriesLoading
                              ? "Cargando categorías…"
                              : "Selecciona una categoría"
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(categories ?? []).map((category) => (
                        <SelectItem key={category.code} value={category.code}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="subCategoryCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subcategoría *</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={submitting || !categoryCode || subLoading}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            !categoryCode
                              ? "Elige una categoría primero"
                              : subLoading
                                ? "Cargando subcategorías…"
                                : "Selecciona una subcategoría"
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {subcategories.map((subcategory) => (
                        <SelectItem
                          key={subcategory.code}
                          value={subcategory.code}
                        >
                          {subcategory.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {subError ? (
                    <p className="text-sm text-destructive" role="alert">
                      {subError}
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <header className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-ink">Auditoría</h2>
            <span className="text-xs text-slate">
              Registro automático de alta y modificación
            </span>
          </header>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="dateAdded"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha de alta</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      readOnly
                      aria-readonly="true"
                      className="cursor-default bg-surface-raised font-mono tabular text-slate"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="addedBy"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Alta por</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      readOnly
                      aria-readonly="true"
                      className="cursor-default bg-surface-raised text-slate"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="updatedDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Última modificación</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      readOnly
                      aria-readonly="true"
                      className="cursor-default bg-surface-raised font-mono tabular text-slate"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="modifiedBy"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Modificado por</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      readOnly
                      aria-readonly="true"
                      className="cursor-default bg-surface-raised text-slate"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
          <LoadingButton
            type="submit"
            isLoading={submitting}
            loadingText="Guardando…"
            className="sm:min-w-44"
          >
            {submitLabel}
          </LoadingButton>
          <Button asChild variant="secondary">
            <Link href="/products">Volver al listado</Link>
          </Button>
        </div>
      </form>
    </Form>
  );
}
