import { Card, CardContent } from "@/components/ui/card";

export function ProductsDetailSkeleton() {
  return (
    <Card aria-busy="true">
      <CardContent>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="block h-6 w-2/3 rounded bg-mist" />
            <span className="block h-4 w-1/3 rounded bg-mist" />
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[140px_1fr]">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={`detail-skeleton-${index}`}
                className="contents"
              >
                <span className="block h-4 w-24 rounded bg-mist" />
                <span className="block h-4 w-44 rounded bg-mist" />
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
