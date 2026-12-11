import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { ApiError } from "../../shared/api";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "../../shared/ui/shadcn/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "../../shared/ui/shadcn/input-group";
import { ShadcnButton } from "../../shared/ui/shadcn/Button";
import LoginScene from "./LoginScene";
import { CoachInvitationPreview, INVITATION_UNAVAILABLE, invitationErrorMessage, invitationPasswordError, invitationRequest } from "./coach-invitation";
import "./login.css";

export default function CoachInvitationPage() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") || "");
  const [preview, setPreview] = useState<CoachInvitationPreview | null>(null);
  const [checking, setChecking] = useState(Boolean(token));
  const [unavailable, setUnavailable] = useState(!token);
  const [error, setError] = useState<string | null>(token ? null : INVITATION_UNAVAILABLE);
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    let active = true;
    setChecking(true);
    setError(null);
    setUnavailable(false);
    void invitationRequest<CoachInvitationPreview>("preview", { token }).then(result => {
      if (active) setPreview(result);
    }).catch(reason => {
      if (!active) return;
      setError(invitationErrorMessage(reason));
      setUnavailable(reason instanceof ApiError && reason.status >= 400 && reason.status < 500 && reason.status !== 429);
    }).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, [token, attempt]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current || !preview || unavailable) return;
    const validationError = invitationPasswordError(password, confirmation);
    if (validationError) {
      setError(validationError);
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      await invitationRequest<{ accepted: boolean }>("accept", { token, password });
      navigate("/login", { replace: true, state: { invitationAccepted: true } });
    } catch (reason) {
      setError(invitationErrorMessage(reason));
      if (reason instanceof ApiError && reason.code === "INVITATION_UNAVAILABLE") {
        setUnavailable(true);
        setPassword("");
        setConfirmation("");
      }
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return <div className="login-page">
    <LoginScene ready loading={saving} />
    <main className="login-main">
      <div className="login-form-wrap invitation-form-wrap">
        <p className="login-form-eyebrow">Приглашение тренера</p>
        <h1>{unavailable ? "Ссылка недоступна" : "Создайте пароль"}</h1>
        {checking ? <p className="login-form-description" role="status">Проверяем приглашение…</p> : preview && !unavailable ? <>
          <p className="login-form-description">{preview.coachName}, вас пригласили в SkillFlow.<br />Ваш телефон или email для входа — {preview.maskedLogin}.</p>
          <form onSubmit={submit} aria-label="Создание пароля тренера" aria-busy={saving}>
            <FieldGroup>
              <Field data-disabled={saving || undefined}>
                <FieldLabel htmlFor="invitation-password">Новый пароль</FieldLabel>
                <InputGroup className="login-input">
                  <InputGroupAddon><LockKeyhole aria-hidden="true" /></InputGroupAddon>
                  <InputGroupInput id="invitation-password" name="password" type={showPassword ? "text" : "password"} value={password} onChange={event => { setPassword(event.target.value); setError(null); }} autoComplete="new-password" minLength={8} maxLength={72} required disabled={saving} aria-describedby="invitation-password-help" />
                  <InputGroupAddon align="inline-end"><InputGroupButton size="icon-sm" disabled={saving} aria-label={showPassword ? "Скрыть пароли" : "Показать пароли"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff /> : <Eye />}</InputGroupButton></InputGroupAddon>
                </InputGroup>
                <FieldDescription id="invitation-password-help">Не менее 8 символов.</FieldDescription>
              </Field>
              <Field data-disabled={saving || undefined}>
                <FieldLabel htmlFor="invitation-confirmation">Повторите пароль</FieldLabel>
                <InputGroup className="login-input">
                  <InputGroupAddon><LockKeyhole aria-hidden="true" /></InputGroupAddon>
                  <InputGroupInput id="invitation-confirmation" name="passwordConfirmation" type={showPassword ? "text" : "password"} value={confirmation} onChange={event => { setConfirmation(event.target.value); setError(null); }} autoComplete="new-password" minLength={8} maxLength={72} required disabled={saving} />
                </InputGroup>
              </Field>
            </FieldGroup>
            {error && <div className="login-error" role="alert"><CircleAlert aria-hidden="true" /><span>{error}</span></div>}
            <ShadcnButton type="submit" disabled={saving} className="login-submit">{saving ? <><LoaderCircle className="login-spinner" aria-hidden="true" />Сохраняем пароль…</> : <>Сохранить пароль<ArrowRight className="login-submit-arrow" aria-hidden="true" /></>}</ShadcnButton>
          </form>
          <div className="login-access-note"><ShieldCheck aria-hidden="true" /><p>После сохранения войдите со своим телефоном или email и новым паролем. Ссылка приглашения действует один раз.</p></div>
        </> : <>
          {error && <div className="login-error" role="alert"><CircleAlert aria-hidden="true" /><span>{error}</span></div>}
          {!unavailable && <ShadcnButton type="button" className="login-submit" onClick={() => setAttempt(value => value + 1)}>Повторить проверку</ShadcnButton>}
        </>}
        <Link to="/login" replace className="login-help-trigger">Перейти ко входу</Link>
      </div>
      <footer className="login-main-footer"><span>SkillFlow</span><span>Кабинет тренера</span></footer>
    </main>
  </div>;
}
