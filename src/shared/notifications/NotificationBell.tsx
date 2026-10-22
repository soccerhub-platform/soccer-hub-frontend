import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, ArrowUpRight, Check, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { apiClient } from "../api";
import ModalShell from "../ui/ModalShell";
import { ShadcnButton as Button } from "../ui/shadcn/Button";
import { ToggleGroup, ToggleGroupItem } from "../ui/shadcn/toggle-group";
import { cn } from "../ui/utils";

type Role = "ADMIN" | "DISPATCHER" | "COACH";
interface Notification { id: string; branchId: string; title: string; message: string; href: string; createdAt: string; readAt: string | null }
interface Inbox { content: Notification[]; totalElements: number; totalPages: number; unreadCount: number }
interface Props { role: Role; onNavigate?: (branchId: string) => void | Promise<void> }
const quiet = { suppressErrorToast: true };
const dateFormat = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Almaty", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function NotificationBell({ role, onNavigate }: Props) {
 const { user } = useAuth();
 const reduceMotion = useReducedMotion();
 const navigate = useNavigate();
 const client = useQueryClient();
 const [open, setOpen] = useState(false);
 const [filter, setFilter] = useState("all");
 const [page, setPage] = useState(0);
 const [actionError, setActionError] = useState(false);
 const key = ["notifications", user?.email, role];
 const suffix = `role=${role}`;
 const count = useQuery([...key, "count"], () => apiClient.get<{count:number}>(`/notifications/unread-count?${suffix}`, quiet), { enabled: !!user, refetchInterval: 30000, retry: 1 });
 const inbox = useQuery([...key, filter, page], () => apiClient.get<Inbox>(`/notifications?${suffix}&page=${page}&size=20&unreadOnly=${filter === "unread"}`, quiet), { enabled: open && !!user, refetchInterval: 30000, retry: 1 });
 const refresh = () => client.invalidateQueries({ queryKey: key });
 const read = useMutation((id: string) => apiClient.patch(`/notifications/${id}/read?${suffix}`, undefined, quiet), { onSuccess: refresh });
 const readAll = useMutation(() => apiClient.post(`/notifications/read-all?${suffix}`, undefined, quiet), { onSuccess: () => { setPage(0); void refresh(); } });
 const busy = read.isLoading || readAll.isLoading;
 const unread = open && inbox.isSuccess ? inbox.data.unreadCount : count.data?.count;
 const act = async (action: () => Promise<unknown>) => { setActionError(false); try { await action(); } catch { setActionError(true); } };
 const follow = async (item: Notification) => {
  await act(async () => {
   if (!item.readAt) await read.mutateAsync(item.id);
   await onNavigate?.(item.branchId);
   // Links are server generated; never navigate outside the current cabinet.
   if (!item.href.startsWith(`/${role.toLowerCase()}/`)) throw new Error("Invalid notification link");
   setOpen(false); navigate(item.href);
  });
 };
 return <>
  <Button variant="ghost" size="icon" className="relative shrink-0" aria-label={count.isError ? "Уведомления: не удалось обновить" : `Уведомления${unread ? `, непрочитанных: ${unread}` : ""}`} onClick={() => { setOpen(true); setActionError(false); void refresh(); }}>
   <Bell aria-hidden="true" className="size-5" />
   {!!unread && <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-5 text-primary-foreground" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
   {count.isError && <span className="absolute right-1 top-1 size-2 rounded-full bg-destructive" aria-hidden="true" />}
  </Button>
  {open && <ModalShell title="Уведомления" description="События и напоминания за последние 90 дней" placement="right" maxWidthClassName="max-w-lg" onClose={() => setOpen(false)} footer={<div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page === 0 || busy} onClick={() => setPage(value => value - 1)}>Назад</Button><span className="text-xs text-muted-foreground">Страница {page + 1} из {Math.max(1, inbox.data?.totalPages ?? 1)}</span><Button variant="outline" size="sm" disabled={!inbox.data || page + 1 >= inbox.data.totalPages || busy} onClick={() => setPage(value => value + 1)}>Далее</Button></div>}>
   <div className="flex flex-col gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <ToggleGroup type="single" value={filter} onValueChange={value => { if(value) { setFilter(value); setPage(0); } }} aria-label="Фильтр уведомлений"><ToggleGroupItem value="all">Все</ToggleGroupItem><ToggleGroupItem value="unread">Непрочитанные</ToggleGroupItem></ToggleGroup>
     <Button variant="ghost" size="sm" disabled={busy || !unread || inbox.isError} onClick={() => void act(() => readAll.mutateAsync())}><CheckCheck className="size-4" />Прочитать все</Button>
    </div>
    {actionError && <p role="alert" className="text-sm text-destructive">Не удалось выполнить действие. Повторите попытку.</p>}
    {inbox.isLoading ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Загрузка уведомлений…</p> : inbox.isError ? <div role="alert" className="flex flex-col items-center gap-3 py-8"><p className="text-sm">Не удалось загрузить уведомления</p><Button variant="outline" size="sm" onClick={() => void inbox.refetch()}><RefreshCw className="size-4" />Повторить</Button></div> : inbox.data?.content.length === 0 ? <div role="status" className="flex flex-col items-center gap-3 py-12 text-center"><Bell className="size-8 text-muted-foreground" /><p className="text-sm font-medium">{filter === "unread" ? "Все уведомления прочитаны" : "Пока нет уведомлений"}</p><p className="max-w-xs text-xs text-muted-foreground">Здесь появятся события и напоминания, доступные вам по роли и филиалам.</p></div> : <ul className="flex flex-col divide-y divide-border">{inbox.data?.content.map((item, index) => <motion.li key={item.id} initial={reduceMotion ? false : { x: 20 }} animate={{ x: 0 }} transition={{ duration: reduceMotion ? 0 : 0.3, delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.2) }} className={cn("flex flex-col gap-2 py-4", !item.readAt && "border-l-2 border-l-primary pl-3")}>
     <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold">{item.title}</h3><time dateTime={item.createdAt} className="shrink-0 text-[11px] text-muted-foreground">{dateFormat.format(new Date(item.createdAt))}</time></div>
     <p className="text-sm leading-6 text-muted-foreground">{item.message}</p>
     <div className="flex flex-wrap items-center justify-between gap-2"><Button variant="link" size="sm" disabled={busy} onClick={() => void follow(item)}>Открыть<ArrowUpRight className="size-4" /></Button>{!item.readAt && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void act(() => read.mutateAsync(item.id))}><Check className="size-4" />Прочитано</Button>}</div>
    </motion.li>)}</ul>}
   </div>
  </ModalShell>}
 </>;
}
