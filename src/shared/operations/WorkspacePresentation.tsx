import { MotionSection, MetricValue } from "../motion/WorkspaceMotion";
import { motion, useReducedMotion } from "motion/react";
import React from "react";
import { ArrowUpRight } from "lucide-react";
import * as UI from "../ui";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/shadcn/Card";
import { cn } from "../ui/utils";
import "./workspace.css";

/** Common presentation for staff workspaces; data and actions stay in each page. */
export function PageShell({ className, ...props }: React.ComponentProps<typeof UI.PageShell>) {
  return <UI.PageShell {...props} className={cn("staff-workspace admin-workspace min-w-0 max-w-[1540px] gap-3! sm:gap-5!", className)} />;
}
export function PageHeader({ className, ...props }: React.ComponentProps<typeof UI.PageHeader>) {
  return <UI.PageHeader {...props} className={cn("admin-page-header", className)} />;
}
export function SectionCard({ title, description, icon, children, id, className, bodyClassName, flush = false }: React.ComponentProps<typeof UI.SectionCard> & { flush?: boolean }) {
  const surfaceClass = className?.split(" ").filter(token => !/^p-[0-9]+$/.test(token)).join(" ");
  const edgeToEdge = flush || (className?.split(" ").includes("p-0") && !bodyClassName);
  return <MotionSection id={id} className={cn("admin-section min-w-0 overflow-hidden rounded-xl border border-border bg-background", surfaceClass)}><Card className="rounded-none border-0 bg-background">
    {title && <CardHeader className="staff-section-heading flex flex-row items-start gap-2 border-b border-border px-4 py-3">
      {icon && <span className="shrink-0 text-muted-foreground">{icon}</span>}
      <div className="min-w-0"><CardTitle className="text-sm">{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</div>
    </CardHeader>}
    <CardContent className={cn(edgeToEdge ? "p-0" : "p-4", bodyClassName)}>{children}</CardContent>
  </Card></MotionSection>;
}
export function SummaryStrip({ children, columns = 4, label = "Сводка", description }: { children: React.ReactNode; columns?: number; label?: string; description?: string }) {
  return <MotionSection className="admin-summary" aria-label={label}>
    <div className="admin-summary-heading"><h2>{label}</h2>{description && <p>{description}</p>}</div>
    <div className="admin-summary-grid" style={{ "--summary-columns": columns } as React.CSSProperties}>{children}</div>
  </MotionSection>;
}
export function MetricCard({ title, value, note, delta, tone, loading, onClick, progress, className, variant }: React.ComponentProps<typeof UI.MetricCard>) {
  const reduce = useReducedMotion();
  const content = <><span className="admin-metric-label">{title}{onClick && <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />}</span>
    <span className="admin-metric-value" data-attention={(tone === "danger" || tone === "warning") && (typeof value !== "number" || value > 0)}>{loading ? "—" : <MetricValue value={value} />}</span>
    {(note || delta) && <span className="admin-metric-note">{delta}{delta && note ? " · " : ""}{note}</span>}
    {progress !== undefined && <span className="admin-metric-progress" role="meter" aria-label={typeof title === "string" ? title : "Прогресс"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100, progress))}><span style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} /></span>}</>;
  const styles = cn("admin-metric", variant === "compact" && "admin-metric-compact", className);
  return onClick ? <motion.button type="button" className={styles} onClick={onClick} whileHover={reduce ? undefined : { y: -3 }} whileTap={reduce ? undefined : { scale: 0.98 }}>{content}</motion.button> : <div className={styles}>{content}</div>;
}
export function WorkspaceMetric({ label, ...props }: React.ComponentProps<typeof UI.WorkspaceMetric>) {
  return <MetricCard {...props} title={label} />;
}
export function WorkspaceHeader({ className, ...props }: React.ComponentProps<typeof UI.WorkspaceHeader>) {
  return <UI.WorkspaceHeader {...props} className={cn("admin-entity-header rounded-xl border-border p-4 sm:p-5", className)} />;
}
export function WorkspaceTabs({ className, ...props }: React.ComponentProps<typeof UI.WorkspaceTabs>) {
  return <UI.WorkspaceTabs {...props} className={cn("admin-workspace-tabs bg-transparent", className)} />;
}
export function FilterBar({ className, ...props }: React.ComponentProps<typeof UI.FilterBar>) {
  return <UI.FilterBar {...props} className={cn("admin-toolbar rounded-none border-0 border-b border-border p-4", className)} />;
}
export function Registry({ children, label }: { children: React.ReactNode; label: string }) {
  return <MotionSection className="admin-register" aria-label={label}>{children}</MotionSection>;
}

export { default as SearchInput } from "./WorkspaceSearchInput";
export const toolbarClass = "staff-toolbar flex flex-wrap items-center gap-2 border-b border-border px-4 py-3";
export const filtersClass = "staff-filters flex flex-wrap items-end gap-3 border-b border-border bg-muted/30 p-4 [&_label]:text-[11px] [&_input]:h-9 [&_select]:h-9 [&_input]:text-xs [&_select]:text-xs";
export const paginationClass = "flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground";
