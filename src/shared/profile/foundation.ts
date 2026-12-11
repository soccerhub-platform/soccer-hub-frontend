export type UserAvailability = {
  days: string[];
  timeFrom: string;
  timeTo: string;
  timezone: string;
};

export type UserProfileStatus = "ACTIVE" | "INACTIVE" | string;

export type UserWorkspaceBranch = {
  branchId: string;
  branchName: string;
};

export type UserWorkspaceGroup = {
  groupId: string;
  groupName: string;
  branchId: string;
  branchName: string;
  role: string;
};

export type BaseUserProfile = {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: UserProfileStatus;
  branches: UserWorkspaceBranch[];
  groups: UserWorkspaceGroup[];
  createdAt: string;
};

export type BaseUserProfileUpdate = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  specialization?: string;
  bio?: string;
};

export type UserNotificationSettings = {
  todaySessions: boolean;
  overdueReports: boolean;
  scheduleChanges: boolean;
};

export type ProfileNotificationSettings = UserNotificationSettings & {
  leadReminders: boolean;
  paymentAlerts: boolean;
};

export type ChangePasswordForm = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export const validateAvailability = (
  availability: UserAvailability,
): string | null => {
  if (availability.days.length === 0) {
    return "Выберите хотя бы один рабочий день";
  }
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(availability.timeFrom) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(availability.timeTo)
  ) {
    return "Укажите время начала и окончания";
  }
  if (availability.timeFrom >= availability.timeTo) {
    return "Время окончания должно быть позже начала";
  }
  return null;
};

export const validatePasswordForm = (
  form: ChangePasswordForm,
): string | null => {
  if (!form.currentPassword || !form.newPassword) {
    return "Заполните текущий и новый пароль";
  }
  if (form.newPassword.length < 8) {
    return "Новый пароль должен быть минимум 8 символов";
  }
  if (form.newPassword !== form.confirmPassword) {
    return "Пароли не совпадают";
  }
  return null;
};

export type ProfileDetails = {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  specialization?: string | null;
  bio?: string | null;
  status: string;
  branches: UserWorkspaceBranch[];
  groups?: UserWorkspaceGroup[];
  permissions?: string[];
  responsibilities?: string[];
  createdAt: string;
};

export type ProfileSettings = UserNotificationSettings &
  Partial<Pick<ProfileNotificationSettings, "leadReminders" | "paymentAlerts">>;

export type ProfileGateway = {
  getProfile: () => Promise<ProfileDetails>;
  updateProfile: (payload: BaseUserProfileUpdate) => Promise<ProfileDetails>;
  getNotificationSettings: () => Promise<ProfileSettings>;
  updateNotificationSettings: (
    payload: ProfileSettings,
  ) => Promise<ProfileSettings>;
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<unknown>;
  getAvailability?: () => Promise<UserAvailability>;
  updateAvailability?: (payload: UserAvailability) => Promise<UserAvailability>;
};

export function validateProfile(
  profile: BaseUserProfileUpdate,
  options: { emailOptional?: boolean } = {},
): Partial<Record<keyof BaseUserProfileUpdate, string>> {
  const errors: Partial<Record<keyof BaseUserProfileUpdate, string>> = {};
  if (!profile.firstName.trim()) errors.firstName = "Укажите имя";
  if (!profile.lastName.trim()) errors.lastName = "Укажите фамилию";
  if (
    !/^[0-9+()\-\s]{7,20}$/.test(profile.phone.trim()) ||
    profile.phone.replace(/\D/g, "").length < 7
  )
    errors.phone = "Укажите корректный телефон";
  if (!(options.emailOptional && !profile.email.trim()) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim()))
    errors.email = "Укажите корректный email";
  return errors;
}
