import { formatUpcGroups, isValidUpc } from "@/lib/format/upc";

type UpcSize = "sm" | "md" | "lg";

const sizeClasses: Record<UpcSize, string> = {
  sm: "text-xs tracking-[0.08em]",
  md: "text-sm tracking-[0.08em]",
  lg: "text-2xl tracking-[0.12em] sm:text-3xl",
};

interface UpcCodeProps {
  value: string | null | undefined;
  size?: UpcSize;
  showStatus?: boolean;
  className?: string;
}

/**
 * Firma del producto: el UPC como identificador canónico.
 * Se muestra agrupado con la estructura real del estándar UPC-A
 * (1 · 5 · 5 · 1) y una marca de validez de formato.
 */
export function UpcCode({
  value,
  size = "md",
  showStatus = false,
  className = "",
}: UpcCodeProps) {
  const valid = isValidUpc(value);
  const formatted = formatUpcGroups(value);
  const display = formatted ?? "—";
  const statusTitle = valid
    ? "UPC válido: 12 dígitos"
    : "Formato de UPC no canónico (no son 12 dígitos)";

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {showStatus ? (
        <span
          aria-hidden="true"
          title={statusTitle}
          className={`size-1.5 shrink-0 rounded-[1px] ${
            valid ? "bg-success" : "bg-warning"
          }`}
        />
      ) : null}
      <span
        title={value ?? undefined}
        className={`font-mono tabular ${sizeClasses[size]} ${
          valid ? "text-ink" : "text-warning"
        }`}
      >
        {display}
      </span>
    </span>
  );
}
