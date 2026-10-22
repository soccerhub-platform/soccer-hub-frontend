import * as React from "react";
import { cn } from "../utils";

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & { scrollLabel?: string }>(({ className, scrollLabel, ...props }, ref) => <div data-slot="table-container" className="relative w-full overflow-auto focus-visible:outline-primary" tabIndex={0} role="region" aria-label={scrollLabel || "Прокрутка таблицы"}><table data-slot="table" ref={ref} className={cn("w-full caption-bottom text-[12px] leading-relaxed text-foreground", className)} {...props} /></div>);
Table.displayName = "Table";
const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => <thead data-slot="table-header" ref={ref} className={cn("bg-muted/40 [&_tr]:border-b [&_tr]:border-border [&_tr]:hover:bg-transparent", className)} {...props} />);
TableHeader.displayName = "TableHeader";
const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => <tbody data-slot="table-body" ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />);
TableBody.displayName = "TableBody";
const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => <tfoot ref={ref} className={cn("border-t border-border bg-muted/40 font-medium", className)} {...props} />);
TableFooter.displayName = "TableFooter";
const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(({ className, ...props }, ref) => <tr data-slot="table-row" ref={ref} className={cn("border-b border-border transition-colors hover:bg-muted/40 data-[selected=true]:bg-primary/5", className)} {...props} />);
TableRow.displayName = "TableRow";
const InteractiveTableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement> & { onOpen: () => void }>(({ className, onOpen, onKeyDown, ...props }, ref) => (
  <TableRow
    ref={ref}
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(event) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.target !== event.currentTarget) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onOpen();
      }
    }}
    className={cn("cursor-pointer focus-visible:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2", className)}
    {...props}
  />
));
InteractiveTableRow.displayName = "InteractiveTableRow";
const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(({ className, ...props }, ref) => <th data-slot="table-head" scope="col" ref={ref} className={cn("h-[40px] whitespace-nowrap px-4 py-2 text-left align-middle text-[11px] font-medium normal-case tracking-normal text-muted-foreground [&_button]:h-6 [&_button]:py-0", className)} {...props} />);
TableHead.displayName = "TableHead";
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(({ className, ...props }, ref) => <td data-slot="table-cell" ref={ref} className={cn("px-4 py-3 align-middle text-[12px] [&_.text-sm]:text-[12px] [&_.ui-card-title]:text-[13px] [&_.ui-section-title]:text-[13px]", className)} {...props} />);
TableCell.displayName = "TableCell";

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, InteractiveTableRow, TableCell };
