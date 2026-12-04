const shimmer = "block animate-pulse rounded-sm bg-mist";

export function ProductsDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando producto" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <span className={`${shimmer} h-7 w-2/3 max-w-md`} />
        <span className={`${shimmer} h-8 w-64`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-5 py-3">
            <span className={`${shimmer} h-4 w-32`} />
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`detail-skeleton-${index}`}
                className="grid grid-cols-1 gap-2 px-5 py-3 sm:grid-cols-[150px_1fr]"
              >
                <span className={`${shimmer} h-3 w-24`} />
                <span className={`${shimmer} h-3 w-44`} />
              </div>
            ))}
          </div>
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-5 py-3">
            <span className={`${shimmer} h-4 w-24`} />
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={`audit-skeleton-${index}`}
                className="grid grid-cols-1 gap-2 px-5 py-3 sm:grid-cols-[110px_1fr]"
              >
                <span className={`${shimmer} h-3 w-16`} />
                <span className={`${shimmer} h-3 w-28`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
