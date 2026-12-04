import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function ProductsTableSkeleton() {
  return (
    <div aria-busy="true">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-mono">UPC</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Categoría</TableHead>
            <TableHead>Subcategoría</TableHead>
            <TableHead className="font-mono">Alta</TableHead>
            <TableHead className="font-mono">Modificación</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 5 }).map((_, index) => (
            <TableRow key={`skeleton-${index}`}>
              <TableCell>
                <span className="block h-4 w-32 rounded bg-mist" />
              </TableCell>
              <TableCell>
                <span className="block h-4 w-48 rounded bg-mist" />
              </TableCell>
              <TableCell>
                <span className="block h-4 w-14 rounded bg-mist" />
              </TableCell>
              <TableCell>
                <span className="block h-4 w-20 rounded bg-mist" />
              </TableCell>
              <TableCell>
                <span className="block h-4 w-32 rounded bg-mist" />
              </TableCell>
              <TableCell>
                <span className="block h-4 w-32 rounded bg-mist" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
