const shimmer = "block animate-pulse rounded-sm bg-mist";

export function ProductEditSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando producto" className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="border-b border-border pb-2">
          <span className={`${shimmer} h-4 w-32`} />
        </div>
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={`edit-skeleton-${index}`} className="flex flex-col gap-2">
            <span className={`${shimmer} h-3 w-20`} />
            <span className={`${shimmer} h-10 w-full`} />
          </div>
        ))}
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={`edit-grid-skeleton-${index}`} className="flex flex-col gap-2">
              <span className={`${shimmer} h-3 w-24`} />
              <span className={`${shimmer} h-10 w-full`} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="border-b border-border pb-2">
          <span className={`${shimmer} h-4 w-24`} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={`edit-audit-skeleton-${index}`} className="flex flex-col gap-2">
              <span className={`${shimmer} h-3 w-24`} />
              <span className={`${shimmer} h-10 w-full`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
