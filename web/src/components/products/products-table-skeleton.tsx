import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const shimmer = "block animate-pulse rounded-sm bg-mist";

export function ProductsTableSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando productos">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[150px] sm:w-[190px]">UPC</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead className="hidden w-[120px] md:table-cell">
              Categoría
            </TableHead>
            <TableHead className="hidden w-[140px] md:table-cell">
              Subcategoría
            </TableHead>
            <TableHead className="hidden w-[170px] lg:table-cell">
              Alta
            </TableHead>
            <TableHead className="hidden w-[170px] lg:table-cell">
              Modificación
            </TableHead>
            <TableHead className="w-[56px] text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 6 }).map((_, index) => (
            <TableRow key={`skeleton-${index}`}>
              <TableCell>
                <span className={`${shimmer} h-3 w-32`} />
              </TableCell>
              <TableCell>
                <span className={`${shimmer} h-3 w-48`} />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <span className={`${shimmer} h-3 w-14`} />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <span className={`${shimmer} h-3 w-20`} />
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <span className={`${shimmer} h-3 w-32`} />
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <span className={`${shimmer} h-3 w-32`} />
              </TableCell>
              <TableCell className="text-right">
                <span className={`${shimmer} ml-auto h-3 w-4`} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
