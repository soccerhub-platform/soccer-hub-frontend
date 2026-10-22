import type { ReactNode } from "react";
import Button from "./Button";

type Props = {
 children?: ReactNode; page: number; totalPages: number; total?: number; pageSize?: number; pending?: boolean;
 onChange: (page: number) => void; maxPage?: number; previousLabel?: string; nextLabel?: string;
};
/** Common footer for all paged registers; server paging stays with the caller. */
export default function TablePagination({ page, totalPages, total, pageSize, pending = false, onChange, maxPage = 100000, previousLabel, nextLabel, children }: Props) {
 const pages = Math.max(1, totalPages);
 const summary = total === undefined ? null : pageSize && total ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, total)} из ${total}` : `${total} записей`;
 return <div data-slot="table-pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-4 py-3 text-xs text-muted-foreground">
  {summary !== null && <span>{summary}</span>}
  {children}
  <nav aria-label="Страницы таблицы" className="ml-auto flex flex-wrap items-center gap-3">
   <Button type="button" size="sm" variant="secondary" aria-label={previousLabel} disabled={page <= 0 || pending} onClick={() => onChange(page - 1)}>Назад</Button>
   <span>Страница {page + 1} из {pages}</span>
   <Button type="button" size="sm" variant="secondary" aria-label={nextLabel} disabled={pending || page + 1 >= pages || page >= maxPage} onClick={() => onChange(page + 1)}>Далее</Button>
  </nav>
  {page >= maxPage && totalPages > maxPage + 1 && <p className="w-full">Для дальнейшего просмотра выберите тип задач.</p>}
 </div>;
}
