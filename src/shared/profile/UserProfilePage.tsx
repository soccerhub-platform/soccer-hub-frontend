import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Bell,
  Building2,
  Clock3,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { getApiErrorMessage } from "../api";
import { readStoredUser, writeStoredUser } from "../auth-storage";
import { permissionLabel } from "../useEmployeeAccess";
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  StatusBadge,
  Textarea,
  TimePicker,
  ToggleGroup,
  ToggleGroupItem,
} from "../ui";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "../ui/shadcn/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/shadcn/Table";
import {
  PageHeader,
  PageShell,
  SectionCard,
  SummaryStrip,
  MetricCard,
} from "../operations/WorkspacePresentation";
import {
  BaseUserProfileUpdate,
  ChangePasswordForm,
  ProfileDetails,
  ProfileGateway,
  ProfileSettings,
  UserAvailability,
  validateAvailability,
  validatePasswordForm,
  validateProfile,
} from "./foundation";
import "./profile.css";

type Props = {
  api: ProfileGateway;
  roleLabel: string;
  roleDescription: string;
  helpText: string;
  coach?: boolean;
};
const DAYS = [
  ["MON", "Пн"],
  ["TUE", "Вт"],
  ["WED", "Ср"],
  ["THU", "Чт"],
  ["FRI", "Пт"],
  ["SAT", "Сб"],
  ["SUN", "Вс"],
];
const NOTIFICATIONS = [
  [
    "todaySessions",
    "Тренировки на сегодня",
    "Напоминания о предстоящих занятиях.",
  ],
  [
    "overdueReports",
    "Незакрытые отчёты",
    "Занятия, по которым нужно заполнить отчёт.",
  ],
  [
    "scheduleChanges",
    "Изменения расписания",
    "Переносы, отмены и другие изменения занятий.",
  ],
  [
    "leadReminders",
    "Задачи по лидам",
    "Напоминания о следующем контакте и просроченных задачах.",
  ],
  [
    "paymentAlerts",
    "Оплаты и задолженность",
    "События по платежам и напоминания о задолженности.",
  ],
] as const;
const EMPTY_PASSWORD = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};
const toForm = (data: ProfileDetails): BaseUserProfileUpdate => ({
  firstName: data.firstName ?? "",
  lastName: data.lastName ?? "",
  email: data.email ?? "",
  phone: data.phone ?? "",
  specialization: data.specialization ?? "",
  bio: data.bio ?? "",
});
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

function Actions({
  busy,
  dirty,
  onReset,
  label,
}: {
  busy: boolean;
  dirty: boolean;
  onReset: () => void;
  label: string;
}) {
  return (
    <div className="profile-actions">
      <span aria-live="polite">
        {dirty ? "Есть несохранённые изменения" : "Все изменения сохранены"}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !dirty}
          onClick={onReset}
        >
          Отменить
        </Button>
        <Button type="submit" disabled={busy || !dirty} isLoading={busy}>
          {label}
        </Button>
      </div>
    </div>
  );
}

export default function UserProfilePage({
  api,
  roleLabel,
  roleDescription,
  helpText,
  coach = false,
}: Props) {
  const [data, setData] = useState<ProfileDetails | null>(null);
  const [form, setForm] = useState<BaseUserProfileUpdate>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    specialization: "",
    bio: "",
  });
  const [settings, setSettings] = useState<ProfileSettings>({
    todaySessions: true,
    overdueReports: true,
    scheduleChanges: true,
  });
  const [savedSettings, setSavedSettings] = useState(settings);
  const [availability, setAvailability] = useState<UserAvailability | null>(
    null,
  );
  const [savedAvailability, setSavedAvailability] =
    useState<UserAvailability | null>(null);
  const [password, setPassword] = useState<ChangePasswordForm>(EMPTY_PASSWORD);
  const [visiblePasswords, setVisiblePasswords] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState({
    profile: false,
    notifications: false,
    availability: false,
    password: false,
  });
  const [errors, setErrors] = useState({
    profile: "",
    notifications: "",
    availability: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState<
    ReturnType<typeof validateProfile>
  >({});
  const profileForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    Promise.all([
      api.getProfile(),
      api.getNotificationSettings(),
      api.getAvailability?.(),
    ])
      .then(([profile, notifications, times]) => {
        if (!active) return;
        setData(profile);
        setForm(toForm(profile));
        setSettings(notifications);
        setSavedSettings(notifications);
        setAvailability(times ?? null);
        setSavedAvailability(times ?? null);
      })
      .catch((error) => {
        if (active)
          setLoadError(
            getApiErrorMessage(error, "Не удалось загрузить профиль"),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, reload]);

  const clearError = (section: keyof typeof errors) =>
    setErrors((previous) => ({ ...previous, [section]: "" }));
  async function submitProfile(event: React.FormEvent) {
    event.preventDefault();
    clearError("profile");
    const invalid = validateProfile(form, { emailOptional: coach });
    setFieldErrors(invalid);
    if (Object.keys(invalid).length) {
      requestAnimationFrame(() =>
        profileForm.current
          ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    setBusy((previous) => ({ ...previous, profile: true }));
    try {
      const updated = await api.updateProfile({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        specialization: form.specialization?.trim() ?? "",
        ...(coach ? { bio: form.bio?.trim() ?? "" } : {}),
      });
      setData(updated);
      setForm(toForm(updated));
      const auth = readStoredUser();
      const identifier = updated.email || updated.phone;
      if (auth && auth.email !== identifier)
        writeStoredUser({ ...auth, email: identifier });
      toast.success("Профиль сохранен");
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        profile: getApiErrorMessage(error, "Не удалось сохранить профиль"),
      }));
    } finally {
      setBusy((previous) => ({ ...previous, profile: false }));
    }
  }
  async function submitSettings(event: React.FormEvent) {
    event.preventDefault();
    clearError("notifications");
    setBusy((previous) => ({ ...previous, notifications: true }));
    try {
      const updated = await api.updateNotificationSettings(settings);
      setSettings(updated);
      setSavedSettings(updated);
      toast.success("Настройки уведомлений сохранены");
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        notifications: getApiErrorMessage(
          error,
          "Не удалось сохранить уведомления",
        ),
      }));
    } finally {
      setBusy((previous) => ({ ...previous, notifications: false }));
    }
  }
  async function submitAvailability(event: React.FormEvent) {
    event.preventDefault();
    clearError("availability");
    if (!availability || !api.updateAvailability) return;
    const invalid = validateAvailability(availability);
    if (invalid) {
      setErrors((previous) => ({ ...previous, availability: invalid }));
      return;
    }
    setBusy((previous) => ({ ...previous, availability: true }));
    try {
      const updated = await api.updateAvailability(availability);
      setAvailability(updated);
      setSavedAvailability(updated);
      toast.success("Доступность сохранена");
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        availability: getApiErrorMessage(
          error,
          "Не удалось сохранить доступность",
        ),
      }));
    } finally {
      setBusy((previous) => ({ ...previous, availability: false }));
    }
  }
  async function submitPassword(event: React.FormEvent) {
    event.preventDefault();
    clearError("password");
    const invalid = validatePasswordForm(password);
    if (invalid) {
      setErrors((previous) => ({ ...previous, password: invalid }));
      return;
    }
    setBusy((previous) => ({ ...previous, password: true }));
    try {
      await api.changePassword({
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      });
      setPassword(EMPTY_PASSWORD);
      setVisiblePasswords(false);
      toast.success("Пароль обновлен");
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        password: getApiErrorMessage(error, "Не удалось обновить пароль"),
      }));
    } finally {
      setBusy((previous) => ({ ...previous, password: false }));
    }
  }

  const heading = (
    <PageHeader
      title="Профиль"
      description="Личные данные, рабочая зона, уведомления и безопасность учётной записи."
    />
  );
  if (loading)
    return (
      <PageShell>
        {heading}
        <LoadingState label="Загрузка профиля..." />
      </PageShell>
    );
  if (loadError || !data)
    return (
      <PageShell>
        {heading}
        <ErrorState
          message={loadError || "Не удалось загрузить профиль"}
          onRetry={() => setReload((value) => value + 1)}
        />
      </PageShell>
    );
  const branches = data.branches ?? [];
  const groups = data.groups ?? [];
  const rights = data.permissions ?? data.responsibilities ?? [];
  const responsibilityLabels: Record<string, string> = {
    CLUBS: "Клубы",
    BRANCHES: "Филиалы",
    ADMINS: "Администраторы",
    ANALYTICS: "Аналитика",
  };
  const initials = [data.firstName, data.lastName]
    .map((part) => part?.trim()[0])
    .filter(Boolean)
    .join("")
    .toUpperCase();
  const activeNotifications = NOTIFICATIONS.filter(
    ([key]) => !coach || !["leadReminders", "paymentAlerts"].includes(key),
  );
  const profileDirty = !same(form, toForm(data));

  return (
    <PageShell className="profile-workspace">
      {heading}
      <section className="profile-identity" aria-label="Учётная запись">
        <div className="profile-avatar" aria-hidden="true">
          {initials || <UserRound />}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="ui-detail-title">
            {data.firstName} {data.lastName}
          </h2>
          <p className="profile-email">{data.email || data.phone}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={data.status === "ACTIVE" ? "success" : "neutral"}
            >
              {data.status === "ACTIVE"
                ? "Активен"
                : data.status === "INACTIVE"
                  ? "Неактивен"
                  : data.status}
            </StatusBadge>
            <span className="text-xs text-muted-foreground">{roleLabel}</span>
          </div>
        </div>
        <p className="profile-role-description">{roleDescription}</p>
      </section>
      <SummaryStrip columns={3} label="Мой кабинет">
        <MetricCard
          title="Филиалы"
          value={branches.length}
          note="В вашей рабочей зоне"
        />
        <MetricCard
          title={coach ? "Группы" : "Доступы"}
          value={coach ? groups.length : rights.length}
          note={coach ? "Текущие назначения" : "Назначены для вашей роли"}
        />
        <MetricCard
          title="Уведомления"
          value={`${activeNotifications.filter(([key]) => savedSettings[key]).length} из ${activeNotifications.length}`}
          note="Включённые категории"
        />
      </SummaryStrip>
      <div className="profile-layout">
        <div className="flex min-w-0 flex-col gap-5">
          <SectionCard
            title="Основные данные"
            description="Контакты используются для связи и входа в кабинет."
            icon={<UserRound />}
          >
            <form
              ref={profileForm}
              aria-label="Основные данные"
              noValidate
              onSubmit={submitProfile}
            >
              <fieldset disabled={busy.profile} className="min-w-0">
                <FieldGroup className="profile-fields">
                  {(
                    [
                      ["firstName", "Имя", "text", "given-name"],
                      ["lastName", "Фамилия", "text", "family-name"],
                      ["phone", "Телефон", "tel", "tel"],
                      ["email", "Email", "email", "email"],
                    ] as const
                  ).map(([key, label, type, autoComplete]) => (
                    <Field
                      key={key}
                      data-invalid={Boolean(fieldErrors[key]) || undefined}
                    >
                      <FieldLabel htmlFor={`profile-${key}`}>
                        {label}
                      </FieldLabel>
                      <Input
                        id={`profile-${key}`}
                        name={key}
                        type={type}
                        autoComplete={autoComplete}
                        required={key !== "email" || !coach}
                        maxLength={key === "phone" ? 20 : 255}
                        value={form[key]}
                        aria-invalid={Boolean(fieldErrors[key]) || undefined}
                        aria-describedby={
                          fieldErrors[key] ? `profile-${key}-error` : undefined
                        }
                        onChange={(event) => {
                          setForm((previous) => ({
                            ...previous,
                            [key]: event.target.value,
                          }));
                          setFieldErrors((previous) => ({
                            ...previous,
                            [key]: undefined,
                          }));
                        }}
                      />
                      {key === "email" && coach && <FieldDescription>Необязательно. Для входа можно использовать телефон.</FieldDescription>}
                      <FieldError id={`profile-${key}-error`}>
                        {fieldErrors[key]}
                      </FieldError>
                    </Field>
                  ))}
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="profile-specialization">
                      Специализация
                    </FieldLabel>
                    <Input
                      id="profile-specialization"
                      value={form.specialization}
                      maxLength={coach ? 255 : 500}
                      onChange={(event) =>
                        setForm((previous) => ({
                          ...previous,
                          specialization: event.target.value,
                        }))
                      }
                    />
                    <FieldDescription>
                      Направление работы или профессиональная специализация.
                    </FieldDescription>
                  </Field>
                  {coach && (
                    <Field className="sm:col-span-2">
                      <FieldLabel htmlFor="profile-bio">О себе</FieldLabel>
                      <Textarea
                        id="profile-bio"
                        rows={4}
                        maxLength={1000}
                        value={form.bio}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            bio: event.target.value,
                          }))
                        }
                      />
                      <FieldDescription>
                        Опыт работы и подход к тренировкам. До 1 000 символов.
                      </FieldDescription>
                    </Field>
                  )}
                </FieldGroup>
              </fieldset>
              <FieldError>{errors.profile}</FieldError>
              <Actions
                busy={busy.profile}
                dirty={profileDirty}
                label="Сохранить профиль"
                onReset={() => {
                  setForm(toForm(data));
                  setFieldErrors({});
                  clearError("profile");
                }}
              />
            </form>
          </SectionCard>
          {coach && availability && (
            <SectionCard
              title="Доступность"
              description="Укажите дни и время, когда вы доступны для занятий."
              icon={<Clock3 />}
            >
              <form
                aria-label="Доступность"
                onSubmit={submitAvailability}
                noValidate
              >
                <fieldset disabled={busy.availability} className="min-w-0">
                  <FieldGroup>
                    <Field>
                      <span className="text-sm font-medium">Рабочие дни</span>
                      <ToggleGroup
                        type="multiple"
                        aria-label="Рабочие дни"
                        value={availability.days}
                        onValueChange={(days) =>
                          setAvailability(
                            (previous) => previous && { ...previous, days },
                          )
                        }
                        variant="outline"
                        className="profile-days"
                        disabled={busy.availability}
                      >
                        {DAYS.map(([key, label]) => (
                          <ToggleGroupItem
                            key={key}
                            value={key}
                            aria-label={label}
                          >
                            {label}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field>
                        <span className="text-sm font-medium">Начало</span>
                        <TimePicker
                          aria-label="Начало доступности"
                          disabled={busy.availability}
                          value={availability.timeFrom}
                          onValueChange={(timeFrom) =>
                            setAvailability(
                              (previous) =>
                                previous && { ...previous, timeFrom },
                            )
                          }
                        />
                      </Field>
                      <Field>
                        <span className="text-sm font-medium">Окончание</span>
                        <TimePicker
                          aria-label="Окончание доступности"
                          disabled={busy.availability}
                          value={availability.timeTo}
                          onValueChange={(timeTo) =>
                            setAvailability(
                              (previous) => previous && { ...previous, timeTo },
                            )
                          }
                        />
                      </Field>
                    </div>
                    <FieldDescription>
                      Часовой пояс: {availability.timezone}. Изменение
                      доступности не переносит уже назначенные занятия.
                    </FieldDescription>
                  </FieldGroup>
                </fieldset>
                <FieldError>{errors.availability}</FieldError>
                <Actions
                  busy={busy.availability}
                  dirty={!same(availability, savedAvailability)}
                  label="Сохранить доступность"
                  onReset={() => {
                    setAvailability(savedAvailability);
                    clearError("availability");
                  }}
                />
              </form>
            </SectionCard>
          )}
          <SectionCard
            title="Уведомления"
            description="Выберите события для уведомлений в кабинете. Настройки применяются к новым уведомлениям."
            icon={<Bell />}
          >
            <form aria-label="Настройки уведомлений" onSubmit={submitSettings}>
              <fieldset disabled={busy.notifications} className="min-w-0">
                <legend className="sr-only">Категории уведомлений</legend>
                <FieldGroup className="gap-0">
                  {activeNotifications.map(([key, label, description]) => (
                    <Field key={key} className="profile-notification">
                      <div>
                        <FieldLabel htmlFor={`notification-${key}`}>
                          {label}
                        </FieldLabel>
                        <FieldDescription
                          id={`notification-${key}-description`}
                        >
                          {description}
                        </FieldDescription>
                      </div>
                      <Checkbox
                        id={`notification-${key}`}
                        checked={Boolean(settings[key])}
                        aria-describedby={`notification-${key}-description`}
                        disabled={busy.notifications}
                        onCheckedChange={(checked) =>
                          setSettings((previous) => ({
                            ...previous,
                            [key]: checked === true,
                          }))
                        }
                      />
                    </Field>
                  ))}
                </FieldGroup>
              </fieldset>
              <FieldError>{errors.notifications}</FieldError>
              <Actions
                busy={busy.notifications}
                dirty={!same(settings, savedSettings)}
                label="Сохранить настройки"
                onReset={() => {
                  setSettings(savedSettings);
                  clearError("notifications");
                }}
              />
            </form>
          </SectionCard>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <SectionCard
            title="Рабочая зона"
            description="Филиалы и назначения, доступные вашей учётной записи."
            icon={<Building2 />}
            flush
          >
            {branches.length ? (
              <ul className="profile-branches">
                {branches.map((branch) => (
                  <li key={branch.branchId}>
                    <Building2 aria-hidden="true" />
                    <span>{branch.branchName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <EmptyState
                  title="Филиалы не назначены"
                  description="Для назначения филиала обратитесь к руководителю клуба."
                />
              </div>
            )}
            {rights.length > 0 && (
              <div className="profile-rights">
                <h4 className="text-xs font-semibold">
                  {data.permissions ? "Права доступа" : "Зоны ответственности"}
                </h4>
                <ul>
                  {rights.map((right) => (
                    <li key={right}>
                      {data.permissions
                        ? permissionLabel(right)
                        : (responsibilityLabels[right] ?? right)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {coach && (
              <div className="border-t border-border">
                <div className="px-4 py-3 text-xs font-semibold">
                  Мои группы
                </div>
                {groups.length ? (
                  <Table aria-label="Мои группы">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Группа / филиал</TableHead>
                        <TableHead>Роль</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groups.map((group) => (
                        <TableRow key={group.groupId}>
                          <TableCell>
                            <div>{group.groupName}</div>
                            <div className="mt-1 text-muted-foreground">
                              {group.branchName}
                            </div>
                          </TableCell>
                          <TableCell>
                            {group.role === "MAIN"
                              ? "Главный тренер"
                              : group.role === "ASSISTANT"
                                ? "Ассистент"
                                : group.role || "Тренер"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="px-4 pb-4 text-xs text-muted-foreground">
                    Группы пока не назначены.
                  </div>
                )}
              </div>
            )}
          </SectionCard>
          <SectionCard
            title="Безопасность"
            description="Новый пароль должен содержать минимум 8 символов."
            icon={<LockKeyhole />}
          >
            <form
              aria-label="Смена пароля"
              noValidate
              onSubmit={submitPassword}
            >
              <fieldset disabled={busy.password} className="min-w-0">
                <FieldGroup>
                  {(
                    [
                      ["currentPassword", "Текущий пароль", "current-password"],
                      ["newPassword", "Новый пароль", "new-password"],
                      [
                        "confirmPassword",
                        "Повторите новый пароль",
                        "new-password",
                      ],
                    ] as const
                  ).map(([key, label, autoComplete]) => (
                    <Field key={key}>
                      <FieldLabel htmlFor={`profile-${key}`}>
                        {label}
                      </FieldLabel>
                      <Input
                        id={`profile-${key}`}
                        name={key}
                        type={visiblePasswords ? "text" : "password"}
                        autoComplete={autoComplete}
                        value={password[key]}
                        onChange={(event) =>
                          setPassword((previous) => ({
                            ...previous,
                            [key]: event.target.value,
                          }))
                        }
                        required
                      />
                    </Field>
                  ))}
                </FieldGroup>
              </fieldset>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-2"
                aria-pressed={visiblePasswords}
                onClick={() => setVisiblePasswords((value) => !value)}
              >
                {visiblePasswords ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
                {visiblePasswords ? "Скрыть пароли" : "Показать пароли"}
              </Button>
              <FieldError>{errors.password}</FieldError>
              <div className="profile-actions">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={
                    busy.password || !Object.values(password).some(Boolean)
                  }
                  onClick={() => {
                    setPassword(EMPTY_PASSWORD);
                    setVisiblePasswords(false);
                    clearError("password");
                  }}
                >
                  Очистить
                </Button>
                <Button type="submit" isLoading={busy.password}>
                  Обновить пароль
                </Button>
              </div>
            </form>
          </SectionCard>
          <SectionCard title="Доступ и права" icon={<ShieldCheck />}>
            <p className="text-xs leading-6 text-muted-foreground">
              {helpText}
            </p>
          </SectionCard>
        </div>
      </div>
    </PageShell>
  );
}
