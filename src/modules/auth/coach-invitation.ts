import { ApiError, getApiUrl } from "../../shared/api";

export interface CoachInvitationPreview {
  coachName: string;
  maskedLogin: string;
  expiresAt: string;
}

export const INVITATION_UNAVAILABLE = "Приглашение недействительно или срок его действия истёк. Запросите новую ссылку у администратора.";

export function invitationPasswordError(password: string, confirmation: string): string | null {
  if (!password.trim() || password.length < 8) return "Используйте не менее 8 символов.";
  if (password.length > 72 || new TextEncoder().encode(password).length > 72) {
    return "Пароль слишком длинный. Используйте до 72 латинских символов или более короткий пароль с другими символами.";
  }
  if (password !== confirmation) return "Пароли не совпадают. Повторите новый пароль.";
  return null;
}

export async function invitationRequest<T>(action: "preview" | "accept", body: { token: string; password?: string }): Promise<T> {
  const response = await fetch(getApiUrl(`/auth/invitations/${action}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError("Invitation request failed", response.status, payload?.code);
  }
  return response.json() as Promise<T>;
}

export function invitationErrorMessage(error: unknown): string {
  if (error instanceof TypeError) return "Нет соединения с сервером. Попробуйте ещё раз.";
  if (error instanceof ApiError) {
    if (error.status === 429) return "Слишком много попыток. Подождите и попробуйте ещё раз.";
    if (error.status >= 500) return "Сервис временно недоступен. Попробуйте ещё раз позже.";
  }
  return INVITATION_UNAVAILABLE;
}
