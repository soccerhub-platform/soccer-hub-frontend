import { loginErrorMessage } from "./login-error";
import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import LoginScene from "./LoginScene";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "../../shared/ui/shadcn/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../../shared/ui/shadcn/input-group";
import { ShadcnButton } from "../../shared/ui/shadcn/Button";
import "./login.css";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  ArrowUpRight,
  Mail,
  LockKeyhole,
  ShieldCheck,
  CircleHelp,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../shared/AuthContext";
import { readStoredUser } from "../../shared/auth-storage";
import {
  canRoleAccessPath,
  getHomePathForRoles,
} from "../../shared/roleRedirect";

interface LoginLocationState {
  from?: { pathname?: string };
  invitationAccepted?: boolean;
}

const LoginPage: React.FC = () => {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(
    () => !document.getElementById("app-startup"),
  );
  const [helpOpen, setHelpOpen] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const submitting = useRef(false);
  useEffect(() => {
    const show = () => setReady(true);
    if (!document.getElementById("app-startup")) show();
    window.addEventListener("skillflow:startup-complete", show);
    return () => window.removeEventListener("skillflow:startup-complete", show);
  }, []);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError(null);

    try {
      await login(identifier.trim(), password);

      const user = readStoredUser();
      const roles = user?.roles ?? [];

      if (user?.passwordChangeRequired) {
        navigate("/admin/change-password?redirect=/login", { replace: true });
        return;
      }

      const requestedPath = (location.state as LoginLocationState | null)?.from
        ?.pathname;
      const nextPath =
        requestedPath && canRoleAccessPath(roles, requestedPath)
          ? requestedPath
          : getHomePathForRoles(roles);

      toast.success("Добро пожаловать");
      navigate(nextPath, { replace: true });
    } catch (reason) {
      setError(loginErrorMessage(reason));
      toast.error("Ошибка входа");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <LoginScene ready={ready} loading={loading} />
      <main className="login-main">
        <motion.div
          className="login-form-wrap"
          initial={false}
          animate={{ y: ready ? 0 : 18 }}
          transition={{
            duration: reduce ? 0 : 0.65,
            delay: reduce ? 0 : 0.15,
            ease: "easeOut",
          }}
        >
          <div className="login-welcome-icon" aria-hidden="true">
            <ArrowUpRight />
          </div>
          <p className="login-form-eyebrow">Рады видеть вас снова</p>
          <h1>Вход в SkillFlow</h1>
          <p className="login-form-description">
            Ваши занятия, команда и планы.
            <br />
            Продолжим с того места, где остановились.
          </p>
          {(location.state as LoginLocationState | null)?.invitationAccepted && (
            <p className="login-success" role="status">Пароль сохранён. Войдите по своему телефону или email и новому паролю.</p>
          )}
          <form
            onSubmit={submit}
            aria-label="Вход в SkillFlow"
            aria-busy={loading}
          >
            <FieldGroup>
              <Field data-disabled={loading || undefined}>
                <FieldLabel htmlFor="login-identifier">Телефон или email</FieldLabel>
                <InputGroup
                  className="login-input"
                  data-disabled={loading || undefined}
                >
                  <InputGroupAddon>
                    <Mail aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="login-identifier"
                    name="username"
                    type="text"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      setError(null);
                    }}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    disabled={loading}
                    placeholder="+7 700 123 45 67 или you@example.com"
                  />
                </InputGroup>
              </Field>
              <Field data-disabled={loading || undefined}>
                <FieldLabel htmlFor="login-password">Пароль</FieldLabel>
                <InputGroup
                  className="login-input"
                  data-disabled={loading || undefined}
                >
                  <InputGroupAddon>
                    <LockKeyhole aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError(null);
                    }}
                    onKeyUp={(event) =>
                      setCapsLock(event.getModifierState("CapsLock"))
                    }
                    onBlur={() => setCapsLock(false)}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    placeholder="Введите пароль"
                    aria-describedby={capsLock ? "login-caps-lock" : undefined}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-sm"
                      disabled={loading}
                      aria-label={
                        showPassword ? "Скрыть пароль" : "Показать пароль"
                      }
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff /> : <Eye />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {capsLock && (
                  <FieldDescription id="login-caps-lock">
                    Включён Caps Lock
                  </FieldDescription>
                )}
              </Field>
            </FieldGroup>
            {error && (
              <div role="alert" className="login-error">
                <CircleAlert aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            <ShadcnButton
              type="submit"
              disabled={loading}
              className="login-submit"
            >
              {loading ? (
                <>
                  <LoaderCircle className="login-spinner" aria-hidden="true" />
                  Проверяем доступ...
                </>
              ) : (
                <>
                  Войти
                  <ArrowRight
                    className="login-submit-arrow"
                    aria-hidden="true"
                  />
                </>
              )}
            </ShadcnButton>
          </form>
          <button
            type="button"
            className="login-help-trigger"
            aria-expanded={helpOpen}
            aria-controls="login-help"
            onClick={() => setHelpOpen((value) => !value)}
          >
            <CircleHelp aria-hidden="true" />
            Не получается войти?
          </button>
          {helpOpen && (
            <div id="login-help" className="login-help">
              Используйте телефон или email, указанный в вашей учётной записи. Если
              забыли пароль или ещё не получили доступ, обратитесь к
              администратору вашей школы или секции.
            </div>
          )}
          <div className="login-access-note">
            <ShieldCheck aria-hidden="true" />
            <p>
              Один вход для всей команды.
              <br />
              <span>SkillFlow откроет кабинет с вашими правами доступа.</span>
            </p>
          </div>
        </motion.div>
        <footer className="login-main-footer">
          <span>SkillFlow</span>
          <span>Место, где растут навыки.</span>
        </footer>
      </main>
    </div>
  );
};

export default LoginPage;
