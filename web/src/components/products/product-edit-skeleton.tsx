import { Card, CardContent } from "@/components/ui/card";

export function ProductEditSkeleton() {
  return (
    <Card aria-busy="true">
      <CardContent>
        <div className="flex flex-col gap-5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={`edit-skeleton-${index}`} className="flex flex-col gap-2">
              <span className="block h-4 w-24 rounded bg-mist" />
              <span className="block h-10 w-full rounded bg-mist" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
