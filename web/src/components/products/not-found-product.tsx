import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface NotFoundProductProps {
  description?: string;
}

export function NotFoundProduct({ description }: NotFoundProductProps) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-col gap-2 px-6 py-6">
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
            PRODUCTO NO ENCONTRADO
          </p>
          <p className="text-base font-semibold tracking-tight text-ink">
            No hay un producto con ese identificador
          </p>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </Card>
      <div>
        <Button asChild variant="secondary">
          <Link href="/products">Volver al listado</Link>
        </Button>
      </div>
    </div>
  );
}
