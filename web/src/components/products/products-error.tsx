import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { LoadingButton } from "@/components/ui/loading-button";

interface ProductsErrorProps {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export function ProductsError({
  message,
  isRetrying,
  onRetry,
}: ProductsErrorProps) {
  return (
    <div className="flex flex-col gap-4">
      <Alert variant="destructive">
        <AlertTitle>No se pudo cargar el catálogo</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <LoadingButton
        variant="secondary"
        onClick={onRetry}
        isLoading={isRetrying}
        loadingText="Reintentando…"
        className="self-start"
      >
        Reintentar
      </LoadingButton>
    </div>
  );
}
