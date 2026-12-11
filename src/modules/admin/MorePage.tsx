import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useEmployeeAccess } from "../../shared/useEmployeeAccess";
import { PageHeader, PageShell } from "./AdminPresentation";
import { ADMIN_MORE_ITEMS } from "./admin-navigation";

export default function MorePage() {
  const access = useEmployeeAccess();
  const items = ADMIN_MORE_ITEMS.filter(item => access.canVisit(item.to));
  return <PageShell>
    <PageHeader title="Ещё" description="Управление филиалом и отчёты" />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(item => <Link key={item.to} to={item.to} className="group flex gap-4 rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600"><item.icon className="size-5" /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">{item.label}</span><span className="mt-1 block text-sm text-slate-500">{item.description}</span></span>
        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
      </Link>)}
    </div>
    {!items.length && <p className="text-sm text-slate-500">Дополнительные разделы вам пока не назначены.</p>}
  </PageShell>;
}
