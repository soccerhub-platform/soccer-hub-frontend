import { CalendarDays, CircleUserRound, ClipboardCheck, CreditCard, FileText, GraduationCap, House, LayoutDashboard, MoreHorizontal, Users } from "lucide-react";

export const ADMIN_NAV_GROUPS = [
  { label: "Главная", icon: House, items: [{ to: "/admin/dashboard", label: "Главная" }] },
  { label: "Заявки", icon: LayoutDashboard, items: [{ to: "/admin/leads", label: "Заявки" }, { to: "/admin/trials", label: "Пробные" }] },
  { label: "Ученики и клиенты", icon: GraduationCap, items: [{ to: "/admin/students", label: "Ученики" }, { to: "/admin/clients", label: "Клиенты" }] },
  { label: "Расписание", icon: CalendarDays, items: [{ to: "/admin/schedule", label: "Расписание" }, { to: "/admin/sessions", label: "Занятие", hidden: true }] },
  { label: "Оплаты", icon: CreditCard, items: [{ to: "/admin/payments", label: "Платежи" }, { to: "/admin/debts", label: "Задолженность" }] },
];

export const ADMIN_MORE_ITEMS = [
  { to: "/admin/tasks", label: "Задачи", description: "Контакты с клиентами и контроль сроков", icon: ClipboardCheck },
  { to: "/admin/groups", label: "Группы", description: "Состав, тренеры и расписание групп", icon: Users },
  { to: "/admin/coaches", label: "Тренеры", description: "Команда и занятия тренеров", icon: CircleUserRound },
  { to: "/admin/contracts", label: "Договоры", description: "Оформление, продление и приём оплаты", icon: FileText },
  { to: "/admin/capacity", label: "Загрузка групп", description: "Свободные места и наполняемость", icon: Users },
  { to: "/admin/reports", label: "Отчёты", description: "Результаты филиала и динамика", icon: LayoutDashboard },
];

export const ADMIN_MORE_NAV = { to: "/admin/more", label: "Ещё", icon: MoreHorizontal };

export function adminRouteMatches(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}
