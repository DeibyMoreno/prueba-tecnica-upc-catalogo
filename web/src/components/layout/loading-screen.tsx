export function LoadingScreen({
  message = "Cargando…",
}: {
  message?: string;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4">
      <div
        className="flex flex-col items-center gap-2 text-center"
        aria-live="polite"
      >
        <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-steel">
          CATÁLOGO UPC
        </p>
        <p className="text-sm text-slate">{message}</p>
      </div>
    </main>
  );
}
