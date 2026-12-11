import { describe, expect, it } from "vitest";
import {
  validateAvailability,
  validatePasswordForm,
  validateProfile,
} from "./foundation";
const profile = {
  firstName: "Анна",
  lastName: "Иванова",
  phone: "+7 (700) 123-45-67",
  email: "anna@example.test",
};
describe("profile input validation", () => {
  it("allows an omitted coach email while keeping email required for other roles", () => {
    expect(validateProfile({ ...profile, email: "" }, { emailOptional: true })).toEqual({});
    expect(validateProfile({ ...profile, email: "" })).toHaveProperty("email");
    expect(validateProfile({ ...profile, email: "invalid" }, { emailOptional: true })).toHaveProperty("email");
  });
  it("accepts contacts and catches missing names, malformed phone and email", () => {
    expect(validateProfile(profile)).toEqual({});
    expect(
      validateProfile({
        ...profile,
        firstName: " ",
        lastName: "",
        phone: "+++++++",
        email: "invalid",
      }),
    ).toEqual({
      firstName: "Укажите имя",
      lastName: "Укажите фамилию",
      phone: "Укажите корректный телефон",
      email: "Укажите корректный email",
    });
  });
  it("requires a current password, eight characters and matching confirmation", () => {
    expect(
      validatePasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }),
    ).toContain("Заполните");
    expect(
      validatePasswordForm({
        currentPassword: "old",
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toContain("8 символов");
    expect(
      validatePasswordForm({
        currentPassword: "old",
        newPassword: "12345678",
        confirmPassword: "different",
      }),
    ).toContain("не совпадают");
    expect(
      validatePasswordForm({
        currentPassword: "old",
        newPassword: "12345678",
        confirmPassword: "12345678",
      }),
    ).toBeNull();
  });
  it("rejects missing days, blank or invalid times and reversed intervals", () => {
    const time = {
      days: ["MON"],
      timeFrom: "10:00",
      timeTo: "20:00",
      timezone: "Asia/Almaty",
    };
    expect(validateAvailability(time)).toBeNull();
    expect(validateAvailability({ ...time, days: [] })).toContain(
      "рабочий день",
    );
    for (const timeFrom of ["", "24:00", "10:60"])
      expect(validateAvailability({ ...time, timeFrom })).toContain(
        "Укажите время",
      );
    for (const timeFrom of ["20:00", "21:00"])
      expect(validateAvailability({ ...time, timeFrom })).toContain(
        "позже начала",
      );
  });
});
