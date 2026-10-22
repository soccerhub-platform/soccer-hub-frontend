import { SummaryStrip, PageShell, SectionCard, WorkspaceHeader, WorkspaceMetric, WorkspaceTabs } from "../AdminPresentation";
import React, { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CalendarDays,
  CheckCircle,
  FileText,
  Pencil,
  Plus,
  CircleUserRound,
  Users,
  CircleX,
} from "lucide-react";
import toast from "react-hot-toast";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getApiErrorMessage } from "../../../shared/api";
import { Button, DatePicker, DateTimePicker, EmptyState, EntitySheet, ErrorState, Input, LoadingState, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea, WorkspaceBreadcrumbs } from "../../../shared/ui";
import { ContractsApi } from "./contracts.api";
import type {
  CancelReasonCode,
  ContractDetails,
  ContractPaymentItem,
  ContractStatus,
  PaymentMethod,
} from "./contracts.types";

import {businessLocalDateTime,sessionTimestamp} from "../../../shared/business-time";
import FollowUpPanel from "../operations/FollowUpPanel";
import ContractInvoicesPanel from "../payments/ContractInvoicesPanel";
const sections = [
  {key:"follow-up",label:"Сопровождение"},
  { key: "overview", label: "Обзор" },
  { key: "payments", label: "Платежи" },
  { key: "history", label: "Изменения" },
] as const;

const statusLabels: Record<ContractStatus, string> = {
  DRAFT: "Черновик",
  UPCOMING: "Ожидает начала",
  ACTIVE: "Активный",
  EXPIRED: "Завершён",
  CANCELLED: "Отменён",
};

const money = (value?: number | null, currency = "KZT") =>
  `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Number(value ?? 0))} ${currency}`;
const date = (value?: string | null) => value ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" }).format(new Date(value)) : "Без срока";
const dateTime = (value?: string | null) => value ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short",timeZone:"Asia/Almaty" }).format(new Date(sessionTimestamp(value))) : "—";

const ContractDetailsPage: React.FC = () => {
  const { contractId, section } = useParams<{ contractId: string; section: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contract, setContract] = useState<ContractDetails | null>(null);
  const [payments, setPayments] = useState<ContractPaymentItem[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const activeSection = sections.some((item) => item.key === section) ? section : null;
  const drawer = searchParams.get("drawer");

  const load = useCallback(async () => {
    if (!contractId) return;
    setLoading(true);
    setError(null);
    try {
      const details = await ContractsApi.getById(contractId);
      setContract(details);
    } catch (reason) {
      setError(getApiErrorMessage(reason, "Не удалось загрузить договор"));
    } finally {
      setLoading(false);
    }
  }, [contractId]);

  const loadPayments = useCallback(async () => {
    if (!contractId) return;
    setPaymentsLoading(true);
    setPaymentsError(null);
    try {
      setPayments(await ContractsApi.listPayments(contractId));
    } catch (reason) {
      setPaymentsError(getApiErrorMessage(reason, "Не удалось загрузить платежи"));
    } finally {
      setPaymentsLoading(false);
    }
  }, [contractId]);

  useEffect(() => { void load(); void loadPayments(); }, [load, loadPayments]);

  const setDrawer = (value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("drawer", value); else next.delete("drawer");
    setSearchParams(next);
  };

  const returnTo = searchParams.get("returnTo");

  const closeDrawer = () => {
    if (returnTo) {
      navigate(returnTo);
      return;
    }

    setDrawer();
  };

  const activate = async () => {
    if (!contractId) return;
    setActing(true);
    try {
      setContract(await ContractsApi.activate(contractId));
      toast.success("Договор активирован");
    } catch (reason) {
      toast.error(getApiErrorMessage(reason, "Не удалось активировать договор"));
    } finally {
      setActing(false);
    }
  };

  if (section && !activeSection) return <Navigate to={`/admin/contracts/${contractId}/overview`} replace />;
  if (loading) return <PageShell><LoadingState label="Загрузка договора..." /></PageShell>;
  if (error || !contract) return <PageShell><ErrorState title="Договор недоступен" message={error || "Договор не найден"} onRetry={() => void load()} /></PageShell>;

  const paidPercent = contract.amount > 0 ? Math.min(100, Math.round((Number(contract.paidAmount ?? 0) / contract.amount) * 100)) : 0;

  return (
    <PageShell>
      <WorkspaceBreadcrumbs items={[{ label: "Договоры", to: "/admin/contracts" }, { label: contract.contractNumber }]} />
      <WorkspaceHeader
        actions={
          <>
            {contract.capabilities.canActivate ? <Button rounded="rounded-lg" isLoading={acting} onClick={() => void activate()}><CheckCircle className="h-4 w-4" /> Активировать</Button> : null}
            {contract.capabilities.canAddPayment ? <Button rounded="rounded-lg" onClick={() => setDrawer("payment")}><Banknote className="h-4 w-4" /> Добавить оплату</Button> : null}
            {contract.capabilities.canEdit ? <Button variant="secondary" rounded="rounded-lg" onClick={() => setDrawer("edit")}><Pencil className="h-4 w-4" /> Редактировать</Button> : null}
            {contract.capabilities.canExtend ? <Button variant="secondary" rounded="rounded-lg" onClick={() => setDrawer("extend")}><CalendarDays className="h-4 w-4" /> Продлить</Button> : null}
            {contract.capabilities.canCancel ? <Button variant="softDanger" rounded="rounded-lg" onClick={() => setDrawer("cancel")}><CircleX className="h-4 w-4" /> Отменить</Button> : null}
          </>
        }
      >
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-admin-600"><FileText className="h-7 w-7" /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="ui-detail-title truncate">Договор {contract.contractNumber}</h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{statusLabels[contract.status]}</span>
            </div>
            <p className="mt-2 text-sm text-slate-500">{contract.primaryContact.fullName} оплачивает обучение для {contract.participant.fullName}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500"><span>{date(contract.startDate)} — {date(contract.endDate)}</span><span>{money(contract.amount, contract.currency)}</span></div>
          </div>
        </div>
      </WorkspaceHeader>

      <SummaryStrip columns={4} label="Обзор"><WorkspaceMetric icon={<Banknote />} label="Стоимость" value={money(contract.amount, contract.currency)} note={contract.paymentStatus === "PAID" ? "Оплачено полностью" : "По условиям договора"} />
        <WorkspaceMetric icon={<CheckCircle />} label="Оплачено" value={money(contract.paidAmount, contract.currency)} progress={paidPercent} note={`${paidPercent}% от суммы`} />
        <WorkspaceMetric icon={<Banknote />} label="Остаток" value={money(contract.outstandingAmount, contract.currency)} note={Number(contract.outstandingAmount ?? 0) > 0 ? "Требует оплаты" : "Задолженности нет"} />
        <WorkspaceMetric icon={<CalendarDays />} label="Период" value={date(contract.endDate)} note={`Начало: ${date(contract.startDate)}`} />
      </SummaryStrip>

      <WorkspaceTabs items={sections.map((item) => ({ ...item, to: `/admin/contracts/${contract.id}/${item.key}` }))} />

      {activeSection === "follow-up" && <FollowUpPanel id={contract.id} branchId={contract.branchId} status={contract.status}/>}
      {activeSection === "overview" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
          <div className="space-y-4">
            <SectionCard title="Стороны договора">
              <div className="grid gap-3 sm:grid-cols-2">
                <Party label="Клиент · сторона договора" name={contract.primaryContact.fullName} meta={contract.primaryContact.phone || contract.primaryContact.email || "Контакты не указаны"} onOpen={() => navigate(`/admin/clients/${contract.primaryContact.id}/overview`)} />
                <Party label="Ученик · получатель услуги" name={contract.participant.fullName} meta={contract.participant.birthDate ? `Дата рождения: ${date(contract.participant.birthDate)}` : "Дата рождения не указана"} onOpen={() => navigate(`/admin/students/${contract.participant.id}/overview`)} />
              </div>
            </SectionCard>
            <SectionCard title="Условия">
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <Definition label="Период" value={`${date(contract.startDate)} — ${date(contract.endDate)}`} />
                <Definition label="Стоимость" value={money(contract.amount, contract.currency)} />
                <Definition label="Номер" value={contract.contractNumber} />
                <Definition label="Комментарий" value={contract.notes || "Нет комментария"} />
              </dl>
            </SectionCard>
          </div>
          <div className="space-y-4">
            <SectionCard title="Зачисление">
              <div>
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-admin-600"><Users className="h-5 w-5" /></span><div className="ui-section-title">Группы и история участия</div></div>
                {contract.capabilities.canEnrollStudent ? <Button className="mt-4" variant="secondary" rounded="rounded-lg" onClick={() => navigate(`/admin/students/${contract.participant.id}/groups`)}>Открыть группы ученика</Button> : null}
              </div>
            </SectionCard>
            <SectionCard title="Следующий шаг">
              <div className="text-sm text-slate-700">{contract.status === "DRAFT" ? "Проверьте условия и активируйте договор." : Number(contract.outstandingAmount ?? 0) > 0 ? "Зафиксируйте оплату клиента." : "Договор оплачен. Проверьте актуальность зачисления ученика."}</div>
            </SectionCard>
          </div>
        </div>
      ) : null}

      {activeSection === "payments" ? (
        <div className="flex flex-col gap-4">
        <ContractInvoicesPanel contract={contract} onPaymentConfirmed={() => { void load(); void loadPayments(); }} />
        <SectionCard title="Платежи" description="Проведённые операции не редактируются; исправления оформляются отменой или новой операцией.">
          {paymentsLoading ? <LoadingState label="Загрузка платежей..." /> : paymentsError ? <ErrorState title="Платежи недоступны" message={paymentsError} onRetry={() => void loadPayments()} /> : payments.length ? <div className="divide-y divide-slate-100">{payments.map((payment) => <div key={payment.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_160px_160px] sm:items-center"><div><div className="ui-section-title">{money(payment.amount, payment.currency)}</div><div className="mt-1 text-xs text-slate-500">{payment.comment || "Без комментария"}</div></div><div className="text-sm text-slate-700">{payment.method}</div><div className="text-sm text-slate-500">{dateTime(payment.paidAt)}</div></div>)}</div> : <EmptyState title="Платежей пока нет" description="Добавьте первую оплату из действий договора." />}
        </SectionCard>
        </div>
      ) : null}

      {activeSection === "history" ? (
        <SectionCard title="История изменений">
          {contract.history.length ? <div className="divide-y divide-slate-100">{contract.history.map((item) => <div key={item.id} className="flex gap-4 py-4"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-admin-600" /><div><div className="ui-section-title">{item.type}</div><div className="mt-1 text-xs text-slate-500">{item.actorName} · {dateTime(item.createdAt)}</div>{item.comment ? <div className="mt-2 text-sm text-slate-700">{item.comment}</div> : null}</div></div>)}</div> : <EmptyState title="Изменений пока нет" />}
        </SectionCard>
      ) : null}

      {drawer === "edit" ? <TermsDrawer contract={contract} mode="edit" onClose={() => setDrawer()} onSaved={(value) => { setContract(value); setDrawer(); toast.success("Черновик обновлён"); }} /> : null}
      {drawer === "extend" ? <TermsDrawer contract={contract} mode="extend" onClose={() => setDrawer()} onSaved={(value) => { setContract(value); setDrawer(); toast.success("Договор продлён"); }} /> : null}
      {drawer === "cancel" ? <CancelDrawer contract={contract} onClose={() => setDrawer()} onSaved={(value) => { setContract(value); setDrawer(); toast.success("Договор отменён"); }} /> : null}
      {drawer === "payment" ? <PaymentDrawer contract={contract} onClose={closeDrawer} onSaved={() => { closeDrawer(); toast.success("Оплата добавлена"); void load(); void loadPayments(); }} /> : null}
    </PageShell>
  );
};

const Party: React.FC<{ label: string; name: string; meta: string; onOpen: () => void }> = ({ label, name, meta, onOpen }) => (
  <button type="button" onClick={onOpen} className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-left transition hover:border-blue-200">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><CircleUserRound className="h-5 w-5" /></span>
    <span className="min-w-0"><span className="block text-xs font-semibold uppercase text-slate-500">{label}</span><span className="mt-1 block truncate ui-section-title">{name}</span><span className="mt-1 block truncate text-xs text-slate-500">{meta}</span></span>
  </button>
);
const Definition: React.FC<{ label: string; value: string }> = ({ label, value }) => <div><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 ui-section-title">{value}</dd></div>;

const TermsDrawer: React.FC<{ contract: ContractDetails; mode: "edit" | "extend"; onClose: () => void; onSaved: (contract: ContractDetails) => void }> = ({ contract, mode, onClose, onSaved }) => {
  const [startDate, setStartDate] = useState(contract.startDate);
  const [endDate, setEndDate] = useState(contract.endDate ?? "");
  const [amount, setAmount] = useState(String(contract.amount));
  const [notes, setNotes] = useState(contract.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (mode === "extend" && !endDate) {
      setError("Укажите новую дату окончания");
      return;
    }
    setSaving(true); setError(null);
    try {
      const value = mode === "edit"
        ? await ContractsApi.update(contract.id, { startDate, endDate: endDate || undefined, amount: Number(amount), currency: contract.currency, notes: notes || undefined })
        : await ContractsApi.extend(contract.id, { endDate, amount: Number(amount), notes: notes || undefined });
      onSaved(value);
    } catch (reason) { setError(getApiErrorMessage(reason, "Не удалось сохранить изменения")); } finally { setSaving(false); }
  };
  return (
    <EntitySheet
      title={mode === "edit" ? "Редактировать черновик" : "Продлить договор"}
      description={mode === "edit" ? "Измените условия до активации договора." : "Укажите новый срок и при необходимости обновите стоимость."}
      onClose={onClose}
      closeDisabled={saving}
      footer={<div className="flex w-full justify-end gap-2"><Button variant="secondary" onClick={onClose}>Отмена</Button><Button isLoading={saving} onClick={() => void submit()}>Сохранить</Button></div>}
    >
      <div className="space-y-4">
        {mode === "edit" ? <label className="block space-y-1.5"><span className="block text-sm font-medium">Начало</span><DatePicker value={startDate} onValueChange={setStartDate} /></label> : null}
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Окончание</span><DatePicker value={endDate} min={startDate} onValueChange={setEndDate} placeholder="Выберите дату окончания" /></label>
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Стоимость</span><Input inputMode="numeric" className="tabular-nums" value={amount} placeholder="Например, 30000" onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} /><span className="block text-xs leading-5 text-slate-500">Полная стоимость договора в {contract.currency}.</span></label>
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Комментарий</span><Textarea value={notes} placeholder="Причина изменения или новые условия" onChange={(event) => setNotes(event.target.value)} /><span className="block text-xs leading-5 text-slate-500">Внутренняя заметка об изменении договора.</span></label>
        {error ? <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div> : null}
      </div>
    </EntitySheet>
  );
};

const CancelDrawer: React.FC<{ contract: ContractDetails; onClose: () => void; onSaved: (contract: ContractDetails) => void }> = ({ contract, onClose, onSaved }) => {
  const [reasonCode, setReasonCode] = useState<CancelReasonCode>("CLIENT_REQUEST");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => { setSaving(true); try { onSaved(await ContractsApi.cancel(contract.id, { reasonCode, comment: comment || undefined })); } catch (reason) { toast.error(getApiErrorMessage(reason, "Не удалось отменить договор")); } finally { setSaving(false); } };
  return (
    <EntitySheet
      title="Отменить договор"
      description="Зачисление ученика не изменится автоматически."
      onClose={onClose}
      closeDisabled={saving}
      footer={<div className="flex w-full justify-end gap-2"><Button variant="secondary" onClick={onClose}>Назад</Button><Button variant="danger" isLoading={saving} onClick={() => void submit()}>Отменить договор</Button></div>}
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Причина</span>
          <Select value={reasonCode} onValueChange={(value) => setReasonCode(value as CancelReasonCode)}>
            <SelectTrigger><SelectValue placeholder="Выберите причину" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="CLIENT_REQUEST">Запрос клиента</SelectItem>
              <SelectItem value="PAYMENT_ISSUE">Проблема с оплатой</SelectItem>
              <SelectItem value="SCHEDULE_CONFLICT">Не подходит расписание</SelectItem>
              <SelectItem value="MEDICAL">Медицинская причина</SelectItem>
              <SelectItem value="OTHER">Другое</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Комментарий</span><Textarea className="min-h-24 resize-y" value={comment} placeholder="Дополнительные детали отмены" onChange={(event) => setComment(event.target.value)} /><span className="block text-xs leading-5 text-slate-500">Будет сохранён в истории договора.</span></label>
      </div>
    </EntitySheet>
  );
};

const PaymentDrawer: React.FC<{ contract: ContractDetails; onClose: () => void; onSaved: () => void }> = ({ contract, onClose, onSaved }) => {
  const [amount, setAmount] = useState(String(Math.max(Number(contract.outstandingAmount ?? 0), 0)));
  const [method, setMethod] = useState<PaymentMethod>("KASPI");
  const [paidAt, setPaidAt] = useState(businessLocalDateTime());
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => { setSaving(true); try { await ContractsApi.createPayment({ contractId: contract.id, amount: Number(amount), currency: contract.currency, method, paidAt, comment: comment || undefined }); onSaved(); } catch (reason) { toast.error(getApiErrorMessage(reason, "Не удалось добавить оплату")); } finally { setSaving(false); } };
  return (
    <EntitySheet
      title="Добавить оплату"
      description={contract.contractNumber}
      onClose={onClose}
      closeDisabled={saving}
      footer={<div className="flex w-full justify-end gap-2"><Button variant="secondary" onClick={onClose}>Отмена</Button><Button isLoading={saving} onClick={() => void submit()}><Plus className="h-4 w-4" /> Добавить</Button></div>}
    >
      <div className="space-y-4">
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Сумма</span><Input inputMode="numeric" className="tabular-nums" value={amount} placeholder="Например, 30000" onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} /><span className="block text-xs leading-5 text-slate-500">Фактически полученная сумма в {contract.currency}.</span></label>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Способ</span>
          <Select value={method} onValueChange={(value) => setMethod(value as PaymentMethod)}>
            <SelectTrigger><SelectValue placeholder="Выберите способ оплаты" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="KASPI">Kaspi</SelectItem>
              <SelectItem value="CASH">Наличные</SelectItem>
              <SelectItem value="CARD">Карта</SelectItem>
              <SelectItem value="BANK_TRANSFER">Банковский перевод</SelectItem>
              <SelectItem value="OTHER">Другое</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Дата и время</span><DateTimePicker value={paidAt} onValueChange={setPaidAt} minuteStep={1} /><span className="block text-xs leading-5 text-slate-500">Когда клуб фактически получил оплату.</span></label>
        <label className="block space-y-1.5"><span className="block text-sm font-medium">Комментарий</span><Textarea value={comment} placeholder="Номер чека или важное примечание" onChange={(event) => setComment(event.target.value)} /><span className="block text-xs leading-5 text-slate-500">Необязательная внутренняя заметка.</span></label>
      </div>
    </EntitySheet>
  );
};

export default ContractDetailsPage;
