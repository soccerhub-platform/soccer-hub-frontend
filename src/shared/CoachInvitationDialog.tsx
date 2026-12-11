import { useEffect, useState } from "react";
import { Copy, Link as LinkIcon } from "lucide-react";
import toast from "react-hot-toast";
import { apiClient } from "./api";
import { Button, ErrorState, FormField, Input, LoadingState, ModalShell } from "./ui";

export interface CoachInvitation {
  token: string;
  expiresAt: string;
}

type InvitationStatus = {
  status: "PENDING" | "ACTIVE" | "DISABLED";
  expiresAt?: string | null;
};

export default function CoachInvitationDialog({ coachId, phone, invitation, role, onClose }: {
  coachId: string;
  phone: string;
  invitation?: CoachInvitation;
  role: "admin" | "dispatcher";
  onClose: () => void;
}) {
  const [currentInvitation, setCurrentInvitation] = useState(invitation);
  const [status, setStatus] = useState<InvitationStatus | null>(invitation ? { status: "PENDING", expiresAt: invitation.expiresAt } : null);
  const [loading, setLoading] = useState(!invitation);
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const endpoint = `/${role}/coach/${coachId}/invitation`;

  useEffect(() => {
    if (invitation) return;
    let active = true;
    setLoading(true);
    setError(false);
    void apiClient.get<InvitationStatus>(endpoint).then(result => {
      if (active) setStatus(result);
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [endpoint, invitation, revision]);

  const issue = async () => {
    if (issuing) return;
    setIssuing(true);
    try {
      const result = await apiClient.post<CoachInvitation>(endpoint);
      setCurrentInvitation(result);
      setStatus({ status: "PENDING", expiresAt: result.expiresAt });
    } catch {
      toast.error("Не удалось создать приглашение. Проверьте доступ тренера и попробуйте снова.");
    } finally {
      setIssuing(false);
    }
  };

  const invitationUrl = currentInvitation ? new URL("/invite/coach", window.location.origin) : null;
  if (invitationUrl && currentInvitation) invitationUrl.hash = new URLSearchParams({ token: currentInvitation.token }).toString();
  const link = invitationUrl?.toString() ?? "";
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Скопировано");
    } catch {
      toast.error("Не удалось скопировать. Выделите ссылку и скопируйте её вручную.");
    }
  };

  return <ModalShell title="Приглашение тренера" description="Тренер сам установит пароль для входа." onClose={onClose} closeDisabled={issuing} maxWidthClassName="max-w-lg" footer={<Button type="button" onClick={onClose} disabled={issuing}>Готово</Button>}>
    {loading ? <LoadingState label="Проверяем доступ тренера…" /> : error ? <ErrorState message="Не удалось загрузить приглашение." onRetry={() => setRevision(value => value + 1)} /> : status?.status === "ACTIVE" ? <p className="text-sm text-slate-700">Учётная запись уже активна. Тренер может войти по телефону и своему паролю. Если пароль забыт, используйте действие «Сбросить пароль» в карточке тренера.</p> : status?.status === "DISABLED" ? <p className="text-sm text-slate-700">Доступ тренера отключён. Приглашение недоступно.</p> : <div className="space-y-4">
      <p className="text-sm text-slate-700">Передайте ссылку лично тренеру. Он откроет её, задаст пароль и сможет войти с номером <strong>{phone}</strong>.</p>
      {link && <>
        <FormField label="Одноразовая ссылка"><Input value={link} readOnly onFocus={event => event.target.select()} /></FormField>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void copy(link)}><LinkIcon className="size-4" />Скопировать ссылку</Button>
          <Button type="button" variant="secondary" onClick={() => void copy(`Приглашение в SkillFlow. Установите пароль по ссылке: ${link}\nВаш логин: ${phone}`)}><Copy className="size-4" />Скопировать приглашение</Button>
        </div>
      </>}
      {status?.expiresAt && <p className="text-sm text-slate-600">Ссылка действует до {new Date(status.expiresAt).toLocaleString("ru-RU")}. После установки пароля она перестанет действовать.</p>}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        <p>Создание новой ссылки отменит предыдущую. Письмо или сообщение автоматически не отправляется.</p>
        <Button type="button" className="mt-3" variant="secondary" isLoading={issuing} disabled={issuing} onClick={() => void issue()}>Создать новую ссылку</Button>
      </div>
    </div>}
  </ModalShell>;
}
