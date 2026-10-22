import React from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import TablePagination from "./TablePagination";
import {
  InteractiveTableRow,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./shadcn/Table";
import { cn } from "./utils";

type DataTablePagination = {
  pageIndex: number;
  totalPages: number;
  totalElements?: number;
  pageSize?: number;
  pageSizeControl?: React.ReactNode;
  onPageChange: (page: number) => void;
};

type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  getRowId?: (row: TData) => string;
  onRowOpen?: (row: TData) => void;
  emptyState?: React.ReactNode;
  pagination?: DataTablePagination;
  className?: string;
  tableClassName?: string;
};

const DataTable = <TData, TValue>({
  columns,
  data,
  getRowId,
  onRowOpen,
  emptyState,
  pagination,
  className,
  tableClassName,
}: DataTableProps<TData, TValue>) => {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
  });

  const rows = table.getRowModel().rows;

  return (
    <section className={cn("overflow-hidden rounded-xl border border-border bg-background", className)}>
      <Table className={tableClassName}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} style={{ width: header.getSize() }}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length ? rows.map((row) => {
            const cells = row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ));

            return onRowOpen ? (
              <InteractiveTableRow key={row.id} onOpen={() => onRowOpen(row.original)}>{cells}</InteractiveTableRow>
            ) : (
              <TableRow key={row.id}>{cells}</TableRow>
            );
          }) : (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="h-40 text-center">
                {emptyState ?? <span className="text-sm text-slate-500">Нет данных</span>}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {pagination && <TablePagination page={pagination.pageIndex} totalPages={pagination.totalPages}
        total={pagination.totalElements} pageSize={pagination.pageSize} onChange={pagination.onPageChange}
        previousLabel="Предыдущая страница" nextLabel="Следующая страница">
        {pagination.pageSizeControl}
      </TablePagination>}

    </section>
  );
};

export default DataTable;
