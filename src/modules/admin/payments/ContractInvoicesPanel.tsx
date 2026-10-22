import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button, EmptyState, ErrorState, Input, LoadingState } from "../../../shared/ui";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "../../../shared/ui/shadcn/field";
import { Alert, AlertDescription } from "../../../shared/ui/shadcn/alert";
import { Badge } from "../../../shared/ui/shadcn/Badge";
import { SectionCard } from "../AdminPresentation";
import { getApiErrorMessage } from "../../../shared/api";
import { useEmployeeAccess } from "../../../shared/useEmployeeAccess";
import type { ContractDetails } from "../contracts/contracts.types";
import {
  OnlinePaymentsApi as api,
  safeKaspiUrl,
  type Invoice,
  type KaspiConnection,
  type PaymentAttempt,
} from "./online-payments.api";

const labels: Record<string, string> = {
  CONNECTED: "Кассир подключен",
  DISABLED: "Kaspi отключен",
  REAUTH_REQUIRED: "Требуется повторный вход",
  CREATING: "Создание оплаты",
  PENDING: "Ожидает оплаты",
  UNKNOWN: "Требуется сверка",
  SUCCEEDED: "Оплачено",
  FAILED: "Отклонено",
  EXPIRED: "Срок оплаты истек",
};

const money = (value: number) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency: "KZT" }).format(value);

const unsettled = (a: PaymentAttempt) => ["CREATING", "PENDING", "UNKNOWN"].includes(a.status);

export default function ContractInvoicesPanel({
  contract,
  onPaymentConfirmed,
}: {
  contract: ContractDetails;
  onPaymentConfirmed: () => void;
}) {
  const access = useEmployeeAccess();
  const canRead = access.can("PAYMENTS_READ");
  const canWrite = access.can("PAYMENTS_WRITE");

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [connection, setConnection] = useState<KaspiConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [amount, setAmount] = useState(String(contract.outstandingAmount ?? contract.amount));
  const [period, setPeriod] = useState(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Almaty" }).format(new Date()).slice(0, 7),
  );
  const [dueDate, setDueDate] = useState(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Almaty" }).format(new Date()),
  );
  const [phone, setPhone] = useState(contract.primaryContact.phone || "");
  const [cashierPhone, setCashierPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [smsSent, setSmsSent] = useState(false);

  const paid = useRef<Set<string> | null>(null);
  const confirmed = useRef(onPaymentConfirmed);
  confirmed.current = onPaymentConfirmed;

  const load = useCallback(async () => {
    const [items, state] = await Promise.all([
      api.list(contract.id),
      api.connection(contract.branchId),
    ]);

    const nextPaid = new Set(
      items.flatMap((i) => i.attempts.filter((a) => a.status === "SUCCEEDED").map((a) => a.id)),
    );
    const changed = paid.current !== null && [...nextPaid].some((id) => !paid.current!.has(id));

    paid.current = nextPaid;
    setInvoices(items);
    setConnection(state);

    if (changed) confirmed.current();
  }, [contract.id, contract.branchId]);

  useEffect(() => {
    if (!canRead) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    void load()
      .catch((e) => {
        if (active) setError(getApiErrorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load, canRead]);

  const pending = invoices.some((i) => i.attempts.some(unsettled));

  useEffect(() => {
    if (!canRead || !pending || busy) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        await load();
      } catch {
        /* Keep existing data; explicit refresh reports errors. */
      }

      if (active) timer = setTimeout(poll, 10000);
    };

    timer = setTimeout(poll, 10000);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, pending, busy, canRead]);

  const run = async (key: string, work: () => Promise<unknown>) => {
    if (busy) return;

    setBusy(key);
    setError(null);

    try {
      await work();
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e, "Не удалось выполнить операцию"));
    } finally {
      setBusy(null);
    }
  };

  if (access.loading) return <LoadingState label="Проверка доступа к оплатам..." />;
  if (!canRead) return null;
  if (loading) return <LoadingState label="Загрузка счетов..." />;

  const mayCreate =
    canWrite &&
    contract.currency === "KZT" &&
    contract.status !== "CANCELLED" &&
    Number(contract.outstandingAmount ?? 0) > 0;

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Счета и оплата через Kaspi"
        description="После подтверждения Kaspi оплата автоматически попадет в историю договора."
      >
        <div className="flex flex-col gap-5">
          {error && (
            <ErrorState
              title="Операция не выполнена"
              message={error}
              onRetry={() => void run("reload", async () => {})}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Badge variant={connection?.status === "CONNECTED" ? "success" : "secondary"}>
                {labels[connection?.status || "DISABLED"]}
              </Badge>
              {connection?.organizationName && <span>{connection.organizationName}</span>}
            </div>
            <Button
              variant="secondary"
              disabled={Boolean(busy)}
              onClick={() => void run("reload", async () => {})}
            >
              Обновить счета
            </Button>
          </div>
          {!connection?.configured ? (
            <Alert>
              <AlertDescription>
                Для академии еще не настроено подключение Kaspi. Обратитесь к администратору
                платформы.
              </AlertDescription>
            </Alert>
          ) : (
            canWrite && (
              <details>
                <summary className="cursor-pointer">Настройки кассира Kaspi</summary>
                <div className="flex flex-col gap-4 py-4">
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="kaspi-cashier-phone">Телефон кассира</FieldLabel>
                      <Input
                        id="kaspi-cashier-phone"
                        type="tel"
                        autoComplete="off"
                        value={cashierPhone}
                        onChange={(e) => {
                          setCashierPhone(e.target.value);
                          setSmsSent(false);
                          setOtp("");
                        }}
                      />
                      <FieldDescription>
                        Подключение действует для всех филиалов академии.
                      </FieldDescription>
                    </Field>
                    <Button
                      disabled={Boolean(busy) || !cashierPhone.trim()}
                      onClick={() =>
                        void run("auth", async () => {
                          setSmsSent(false);
                          setOtp("");
                          await api.auth(contract.branchId, cashierPhone);
                          setSmsSent(true);
                        })
                      }
                    >
                      {busy === "auth" ? "Отправляем SMS..." : "Получить SMS-код"}
                    </Button>
                    {smsSent && (
                      <Field>
                        <FieldLabel htmlFor="kaspi-otp">SMS-код</FieldLabel>
                        <Input
                          id="kaspi-otp"
                          autoComplete="one-time-code"
                          inputMode="numeric"
                          value={otp}
                          maxLength={8}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                        />
                        <Button
                          disabled={Boolean(busy) || otp.length < 4}
                          onClick={() =>
                            void run("verify", async () => {
                              await api.verify(contract.branchId, otp);
                              setOtp("");
                              setSmsSent(false);
                            })
                          }
                        >
                          Подтвердить подключение
                        </Button>
                      </Field>
                    )}
                  </FieldGroup>
                  {connection?.status !== "DISABLED" && (
                    <Button
                      variant="secondary"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void run("disable", async () => {
                          await api.disable(contract.branchId);
                          setSmsSent(false);
                          setOtp("");
                        })
                      }
                    >
                      Отключить новые оплаты
                    </Button>
                  )}
                  <FieldDescription>
                    Уже созданные операции продолжают проверяться после отключения.
                  </FieldDescription>
                </div>
              </details>
            )
          )}
          {mayCreate && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run("create", () =>
                  api.create(contract.id, { period, dueDate, amount: Number(amount) }),
                );
              }}
            >
              <FieldGroup className="sm:grid sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="invoice-period">Период</FieldLabel>
                  <Input
                    id="invoice-period"
                    type="month"
                    required
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-amount">Сумма, ₸</FieldLabel>
                  <Input
                    id="invoice-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={Number(contract.outstandingAmount)}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-due">Оплатить до</FieldLabel>
                  <Input
                    id="invoice-due"
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </Field>
              </FieldGroup>
              <div>
                <Button type="submit" disabled={Boolean(busy)}>
                  {busy === "create" ? "Создаем счет..." : "Создать счет"}
                </Button>
              </div>
            </form>
          )}
          {invoices.length === 0 ? (
            <EmptyState
              title="Счетов пока нет"
              description="Создайте счет за выбранный период договора."
            />
          ) : (
            invoices.map((invoice) => (
              <article key={invoice.id} className="flex flex-col gap-4 rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {invoice.period} · {money(invoice.amount)}
                    </p>
                    <p className="text-sm text-muted-foreground">Оплатить до {invoice.dueDate}</p>
                  </div>
                  <Badge
                    variant={
                      invoice.status === "PAID"
                        ? "success"
                        : invoice.overdue
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {invoice.status === "PAID"
                      ? "Оплачен"
                      : invoice.overdue
                        ? "Просрочен"
                        : "Ожидает оплаты"}
                  </Badge>
                </div>
                {invoice.status === "OPEN" &&
                  canWrite &&
                  !invoice.attempts.some(unsettled) &&
                  connection?.status === "CONNECTED" &&
                  contract.status !== "CANCELLED" && (
                    <div className="flex flex-col gap-3">
                      <Field>
                        <FieldLabel htmlFor={`recipient-${invoice.id}`}>
                          Телефон родителя для счета в Kaspi
                        </FieldLabel>
                        <Input
                          id={`recipient-${invoice.id}`}
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={Boolean(busy) || !phone.trim()}
                          onClick={() =>
                            void run(invoice.id, () =>
                              api.start(invoice.id, {
                                requestId: crypto.randomUUID(),
                                type: "INVOICE",
                                phone,
                              }),
                            )
                          }
                        >
                          Выставить в Kaspi
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void run(invoice.id, () =>
                              api.start(invoice.id, { requestId: crypto.randomUUID(), type: "QR" }),
                            )
                          }
                        >
                          Создать QR
                        </Button>
                      </div>
                    </div>
                  )}
                {invoice.attempts.map((attempt) => {
                  const url = safeKaspiUrl(attempt.qrToken);
                  return (
                    <div key={attempt.id} className="flex flex-col gap-3 border-t pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <Badge
                            variant={
                              attempt.status === "SUCCEEDED"
                                ? "success"
                                : attempt.status === "UNKNOWN"
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {labels[attempt.status]}
                          </Badge>
                          <span className="ml-2 text-sm">
                            {attempt.type === "QR" ? "QR" : "Счет по телефону"}
                          </span>
                        </div>
                        {canWrite && attempt.status !== "SUCCEEDED" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={Boolean(busy)}
                            onClick={() => void run(attempt.id, () => api.refresh(attempt.id))}
                          >
                            Проверить оплату
                          </Button>
                        )}
                      </div>
                      {attempt.externalId && (
                        <p className="text-sm text-muted-foreground">
                          Операция Kaspi: {attempt.externalId}
                        </p>
                      )}
                      {attempt.issue && (
                        <Alert>
                          <AlertDescription>{attempt.issue}</AlertDescription>
                        </Alert>
                      )}
                      {url && attempt.status === "PENDING" && (
                        <div className="flex flex-col items-start gap-3">
                          <QRCodeSVG
                            value={url}
                            size={200}
                            marginSize={4}
                            title="QR для оплаты счета в Kaspi"
                          />
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            Открыть оплату в Kaspi
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </article>
            ))
          )}
        </div>
      </SectionCard>
    </div>
  );
}
