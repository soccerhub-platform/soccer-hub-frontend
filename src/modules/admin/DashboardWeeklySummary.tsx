import { useQuery } from "@tanstack/react-query";
import { Button, ErrorState, LoadingState } from "../../shared/ui";
import { RefreshCw } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../shared/ui/shadcn/Table";
import { businessDate } from "../../shared/business-time";
import { PageShell, SectionCard } from "./AdminPresentation";
import { useAdminBranch } from "./BranchContext";
import { DashboardSummaryApi } from "./dashboard-summary.api";
import { dashboardDate, dashboardNumber } from "./dashboard.workspace";
import "./dashboard.workspace.css";

export default function DashboardWeeklySummary() {
  const { branchId } = useAdminBranch();
  const date = businessDate();
  const summary = useQuery({
    queryKey: ["admin-dashboard-weekly", branchId, date],
    queryFn: () => DashboardSummaryApi.weeklyDynamics({ branchId: branchId!, date, timezone: "Asia/Almaty" }),
    enabled: Boolean(branchId),
  });
  if (!branchId) return null;

  const dynamics = summary.data;
  const dates = [...new Set(dynamics?.series.flatMap(series => series.points.map(point => point.date)) ?? [])].sort();
  const value = (code: string, day: string) => dynamics?.series.find(series => series.code === code)?.points.find(point => point.date === day)?.value;

  return <PageShell className="dashboard-workspace dashboard-weekly-report">
    <SectionCard title="Последние 7 дней" description={dynamics ? `${dashboardDate(dynamics.period.from)} — ${dashboardDate(dynamics.period.to)}` : undefined}>
      <div className="mb-3 flex justify-end"><Button variant="secondary" size="sm" onClick={() => void summary.refetch()} disabled={summary.isFetching}><RefreshCw aria-hidden="true" className="size-4" />Обновить неделю</Button></div>
      {summary.isLoading ? <LoadingState label="Загрузка показателей за неделю…"/> : summary.isError ? <ErrorState message="Не удалось загрузить показатели за неделю." onRetry={() => void summary.refetch()}/> : dates.length ? <Table className="dashboard-week-table">
        <TableHeader><TableRow><TableHead>День</TableHead><TableHead>Заявки</TableHead><TableHead>Занятия</TableHead><TableHead>Оплаты, ₸</TableHead></TableRow></TableHeader>
        <TableBody>{dates.map(day => <TableRow key={day}><TableCell>{dashboardDate(day)}</TableCell><TableCell>{dashboardNumber(value("leads", day))}</TableCell><TableCell>{dashboardNumber(value("trainings", day))}</TableCell><TableCell>{dashboardNumber(value("payments", day))}</TableCell></TableRow>)}</TableBody>
      </Table> : <p className="dashboard-note">Показатели за неделю не получены.</p>}
    </SectionCard>
  </PageShell>;
}
