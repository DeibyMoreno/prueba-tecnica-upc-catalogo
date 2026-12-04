interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = "Cargando…" }: LoadingScreenProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-4">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex size-8 items-center justify-center rounded-md bg-brand font-mono text-[11px] font-semibold tracking-[0.06em] text-white"
        >
          UPC
        </span>
        <span className="text-sm font-semibold tracking-tight text-ink">
          Catálogo de productos
        </span>
      </div>
      <div
        className="w-40 overflow-hidden rounded-full bg-mist"
        role="progressbar"
        aria-label={message}
      >
        <span className="block h-1 w-1/3 animate-pulse rounded-full bg-steel" />
      </div>
      <p className="text-sm text-slate" aria-live="polite">
        {message}
      </p>
    </main>
  );
}
