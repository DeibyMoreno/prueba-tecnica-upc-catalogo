export function ProductsEmpty() {
  return (
    <div
      role="status"
      className="rounded-lg border border-dashed border-mist bg-surface p-6 text-sm text-slate"
    >
      <p className="font-medium text-ink">No hay productos</p>
      <p className="mt-1">
        El catálogo está vacío. Ejecuta la carga inicial desde el CSV para
        empezar a registrar productos.
      </p>
    </div>
  );
}
