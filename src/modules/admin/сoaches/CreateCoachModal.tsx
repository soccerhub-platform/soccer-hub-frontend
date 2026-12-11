import React, { useState } from 'react';
import { useAuth } from '../../../shared/AuthContext';
import { useAdminBranch } from '../BranchContext';
import { CoachApi } from './coach.api';
import CoachInvitationDialog, { type CoachInvitation } from '../../../shared/CoachInvitationDialog';
import toast from 'react-hot-toast';
import { ApiError } from '../../../shared/api';
import {
  formatPhoneInput,
  isValidFormattedPhone,
  normalizePhoneForSubmit,
} from '../../../shared/phone';
import {
  Button,
  DatePicker,
  FormField,
  Input,
  ModalShell,
  Textarea,
  formControlClassName,
} from '../../../shared/ui';

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

const CreateCoachModal: React.FC<Props> = ({ onClose, onCreated }) => {
  const { user } = useAuth();
  const token = user?.accessToken;
  const { branchId } = useAdminBranch();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    specialization: '',
    birthDate: '',
    description: '',
  });

  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ coachId: string; invitation: CoachInvitation } | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(false);

  const handleSubmit = async () => {
    if (!token) {
      toast.error('Нет авторизации');
      return;
    }
    if (!branchId) {
      toast.error('Филиал не выбран');
      return;
    }

    if (
      !form.firstName.trim() ||
      !form.lastName.trim() ||
      !form.phone.trim()
    ) {
      toast.error('Заполните все поля');
      return;
    }

    setEmailError(null);
    setPhoneError(null);

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setEmailError('Неверный формат email');
      return;
    }

    if (!isValidFormattedPhone(form.phone)) {
      toast.error('Введите номер в формате +7 777 123 45 67');
      return;
    }

    setLoading(true);
    try {
      const result = await CoachApi.create(
        {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim() || null,
          phone: normalizePhoneForSubmit(form.phone),
          branchId,
          specialization: form.specialization.trim() || undefined,
          birthDate: form.birthDate || undefined,
          description: form.description.trim() || undefined,
        },
        token
      );
      setCreated(result);

      toast.success('Тренер успешно создан');
      onCreated();
    } catch (e) {
      if (e instanceof ApiError && (e.fields?.phone || e.message.toLowerCase().includes('телефон'))) {
        setPhoneError(e.fields?.phone ?? e.message);
        return;
      }
      if (e instanceof ApiError && (e.fields?.email || e.message.toLowerCase().includes('email'))) {
        setEmailError(e.fields?.email ?? 'Email уже используется');
        return;
      }
      toast.error('Не удалось создать тренера');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!created ? (
      <ModalShell
        title="Добавить тренера"
        description="Укажите имя и телефон. Тренер получит доступ по одноразовой ссылке."
        onClose={onClose}
        closeDisabled={loading}
        maxWidthClassName="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={loading} onClick={onClose}>
              Отмена
            </Button>
            <Button type="button" isLoading={loading} disabled={loading} onClick={handleSubmit}>
              Создать
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CoachInputField
            label="Имя*"
            value={form.firstName}
            onChange={(v) => setForm({ ...form, firstName: v })}
          />
          <CoachInputField
            label="Фамилия*"
            value={form.lastName}
            onChange={(v) => setForm({ ...form, lastName: v })}
          />
          <CoachInputField
            label="Email (необязательно)"
            type="email"
            value={form.email}
            error={emailError}
            onChange={(v) => {
              setEmailError(null);
              setForm({ ...form, email: v });
            }}
          />
          <CoachInputField
            label="Телефон*"
            value={form.phone}
            error={phoneError}
            onChange={(v) => { setPhoneError(null); setForm({ ...form, phone: v }); }}
            placeholder="+7 777 123 45 67"
            type="tel"
          />
          <CoachInputField
            label="Специализация"
            value={form.specialization}
            onChange={(v) => setForm({ ...form, specialization: v })}
          />
        </div>
        <div className="mt-4 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setShowExtra((value) => !value)}
            className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold text-slate-700"
          >
            Дополнительная информация
            <span className="text-xs text-muted-foreground">{showExtra ? 'Свернуть' : 'Раскрыть'}</span>
          </button>
          {showExtra ? (
            <div className="grid gap-3 border-t border-slate-100 px-3 py-3">
              <FormField label="Дата рождения">
                <DatePicker value={form.birthDate} onValueChange={(birthDate) => setForm({ ...form, birthDate })} clearable />
              </FormField>
              <FormField label="Описание">
                <Textarea
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  rows={4}
                  className={formControlClassName}
                  placeholder="Опыт, лицензии, сильные стороны тренера"
                />
              </FormField>
            </div>
          ) : null}
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          После создания появится ссылка-приглашение. Передайте её тренеру, чтобы он сам установил пароль. Логином будет номер телефона.
        </p>
      </ModalShell>
      ) : null}
      {created ? <CoachInvitationDialog coachId={created.coachId} phone={normalizePhoneForSubmit(form.phone)} invitation={created.invitation} role="admin" onClose={onClose} /> : null}
    </>
  );
};

export default CreateCoachModal;

/* ================= INPUT ================= */

const CoachInputField = ({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  error?: string | null;
}) => (
  <FormField label={label} error={error ?? undefined}>
    <Input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={(e) =>
        onChange(type === 'tel' ? formatPhoneInput(e.target.value) : e.target.value)
      }
      inputMode={type === 'tel' ? 'tel' : undefined}
      autoComplete={type === 'tel' ? 'tel' : undefined}
      maxLength={type === 'tel' ? 16 : undefined}
      className={formControlClassName}
    />
  </FormField>
);
