"use client";

import { useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/components/products/products-provider";
import { useSession } from "@/components/session/session-provider";
import { toastApiError, toastSuccess } from "@/lib/api/feedback";
import { isApiError } from "@/lib/api/client";
import { deleteProduct } from "@/lib/api/products";
import type { Product } from "@/lib/api/types";
import { useCanWrite } from "@/lib/auth/can-write";

export interface DeleteProductDialogProps {
  product: Product;
  trigger?: ReactNode;
  onDeleted?: () => void;
  size?: "default" | "sm";
}

export function DeleteProductDialog({
  product,
  trigger,
  onDeleted,
  size = "sm",
}: DeleteProductDialogProps) {
  const { api } = useSession();
  const { removeFromCache } = useProducts();
  const canWrite = useCanWrite();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const description =
    product.upcDescription && product.upcDescription.trim().length > 0
      ? product.upcDescription
      : "Producto sin descripción";

  async function handleConfirm() {
    if (!canWrite || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      await deleteProduct(api, product.id);
      removeFromCache(product.id);
      toastSuccess("Producto eliminado");
      setOpen(false);
      onDeleted?.();
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        removeFromCache(product.id);
        toastSuccess("El producto ya no existía en el catálogo");
        setOpen(false);
        onDeleted?.();
      } else {
        toastApiError(error, "No se pudo eliminar el producto.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (submitting && !next) {
      return;
    }
    setOpen(next);
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        {trigger ?? (
          <Button
            variant="destructive"
            size={size === "sm" ? "sm" : "default"}
            className="min-h-10"
          >
            Eliminar
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent size={size}>
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminar producto</AlertDialogTitle>
          <AlertDialogDescription>
            Vas a eliminar &quot;{description}&quot;. UPC{" "}
            <span className="font-mono tracking-[0.08em]">
              {product.upcCode}
            </span>
            . Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={submitting}
            aria-busy={submitting || undefined}
            onClick={(event) => {
              event.preventDefault();
              void handleConfirm();
            }}
          >
            {submitting ? "Eliminando…" : "Eliminar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
