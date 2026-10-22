import TablePagination from "../ui/TablePagination";
import { Page } from "../types";
import {
  Table,
  TableBody,
  TableHeader,
} from "../ui";

interface PageTableProps<T> {
  page: Page<T>;
  renderHeader: () => React.ReactNode;
  renderRow: (item: T) => React.ReactNode;
  onPageChange: (page: number) => void;
}

export function PageTable<T>({
  page,
  renderHeader,
  renderRow,
  onPageChange,
}: PageTableProps<T>) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>{renderHeader()}</TableHeader>
        <TableBody>{page.content.map(renderRow)}</TableBody>
      </Table>

      {!page.empty && <TablePagination page={page.number} totalPages={page.totalPages}
        total={page.totalElements} pageSize={page.size} onChange={onPageChange} />}

    </div>
  );
}
