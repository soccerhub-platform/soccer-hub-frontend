import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, EmptyState, ErrorState, LoadingState } from "../../../shared/ui";
import { Badge } from "../../../shared/ui/shadcn/Badge";
import { getApiErrorMessage } from "../../../shared/api";
import { useEmployeeAccess } from "../../../shared/useEmployeeAccess";
import { SectionCard } from "../AdminPresentation";
import { OnlinePaymentsApi as api, type ReconciliationItem } from "./online-payments.api";

export default function KaspiReconciliationPanel({ branchId }: { branchId: string }) {
  const access = useEmployeeAccess();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ReconciliationItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setBusy(true);

    try {
      setItems(await api.reconciliation(branchId));
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [branchId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const refresh = async (id: string) => {
    setBusy(true);
    setError(null);

    try {
      await api.refresh(id);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!access.can("PAYMENTS_READ")) return null;

  return (
    <SectionCard title="Сверка Kaspi" description="Незавершенные операции текущего филиала.">
      <div className="flex flex-col gap-4">
        <div>
          <Button variant="secondary" disabled={busy} onClick={() => setOpen((value) => !value)}>
            {open ? "Скрыть операции" : "Показать незавершенные оплаты"}
          </Button>
        </div>
        {open && (
          <>
            {error && (
              <ErrorState title="Сверка недоступна" message={error} onRetry={() => void load()} />
            )}
            {busy ? (
              <LoadingState label="Проверка операций Kaspi..." />
            ) : items.length === 0 ? (
              <EmptyState title="Незавершенных операций нет" />
            ) : (
              items.map((item) => (
                <article
                  key={item.attempt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <Link
                      className="break-all underline"
                      to={`/admin/contracts/${item.contractId}/payments`}
                    >
                      {item.invoiceNumber}
                    </Link>
                    <Badge variant={item.attempt.status === "UNKNOWN" ? "warning" : "secondary"}>
                      {item.attempt.status === "UNKNOWN"
                        ? "Требуется сверка"
                        : "Ожидает подтверждения"}
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                      {item.attempt.issue || "Проверяем оплату через Kaspi"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Операция Kaspi: {item.attempt.externalId || "ID пока не получен"}
                    </p>
                  </div>
                  {access.can("PAYMENTS_WRITE") && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void refresh(item.attempt.id)}
                    >
                      Проверить статус
                    </Button>
                  )}
                </article>
              ))
            )}
            <div>
              <Button variant="secondary" disabled={busy} onClick={() => void load()}>
                Обновить сверку
              </Button>
            </div>
            {items.length === 100 && (
              <p className="text-sm text-muted-foreground">
                Показаны первые 100 операций. После проверки список обновится.
              </p>
            )}
          </>
        )}
      </div>
    </SectionCard>
  );
}
