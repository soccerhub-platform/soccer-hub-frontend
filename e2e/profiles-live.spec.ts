import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { settledAudit, openPage } from "./motion.helpers";

for (const role of ["admin", "dispatcher", "coach"] as const) {
  test(`${role}: real profile, notifications, password and availability persist`, async ({
    page,
    request,
  }, testInfo) => {
    const prefix = `E2E_${role.toUpperCase()}`;
    const email = process.env[`${prefix}_EMAIL`];
    const originalPassword = process.env[`${prefix}_PASSWORD`];
    test.skip(
      process.env.E2E_ALLOW_WRITES !== "1" || !email || !originalPassword,
      "Requires isolated QA accounts and E2E_ALLOW_WRITES=1",
    );
    const credentials = { email: email!, password: originalPassword! };
    const authResponse = await request.post("/api/auth/login", {
      data: credentials,
    });
    expect(authResponse.ok()).toBe(true);
    const auth = await authResponse.json();
    const headers = { Authorization: `Bearer ${auth.accessToken}` };
    const base = `/api/${role}/profile`;
    const original = await (await request.get(base, { headers })).json();
    const originalSettings = await (
      await request.get(`${base}/notification-settings`, { headers })
    ).json();
    const originalAvailability =
      role === "coach"
        ? await (await request.get(`${base}/availability`, { headers })).json()
        : null;
    let changedPassword = false;
    const temporaryPassword = `ProfileQA-${Date.now()}-Aa`;
    const temporaryEmail = `profile-${role}-${testInfo.project.name}-${Date.now()}@qa.soccerhub.test`;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.addInitScript(
        ({ auth, email, role, branch }) => {
          localStorage.setItem(
            "football-crm:user",
            JSON.stringify({ ...auth, email, roles: [role.toUpperCase()] }),
          );
          if (branch)
            localStorage.setItem("admin.branch", JSON.stringify(branch));
        },
        {
          auth,
          email: credentials.email,
          role,
          branch: original.branches?.[0],
        },
      );
      await openPage(page, `/${role}/profile`);
      const profileForm = page.getByRole("form", {
        name: "Основные данные",
        exact: true,
      });
      await expect(profileForm.getByLabel("Имя", { exact: true })).toHaveValue(
        original.firstName,
      );
      const otherEmail = process.env[`E2E_${role === "dispatcher" ? "COACH" : "DISPATCHER"}_EMAIL`];
      if (otherEmail) {
        await profileForm.getByLabel("Email", { exact: true }).fill(otherEmail);
        const rejected = page.waitForResponse(response => response.url().endsWith(`/${role}/profile`) && response.request().method() === "PATCH");
        await profileForm.getByRole("button", { name: "Сохранить профиль" }).click();
        expect([400, 409]).toContain((await rejected).status());
        await expect(profileForm.getByRole("alert")).toBeVisible();
        expect((await (await request.get(base, { headers })).json()).email).toBe(original.email);
      }
      await profileForm.getByLabel("Фамилия", { exact: true }).fill("Тестовая фамилия");
      await profileForm.getByLabel("Телефон", { exact: true }).fill("+77000000422");
      await profileForm
        .getByLabel("Имя", { exact: true })
        .fill("Проверка профиля");
      await profileForm
        .getByLabel("Email", { exact: true })
        .fill(temporaryEmail);
      await profileForm
        .getByLabel("Специализация", { exact: true })
        .fill("Работа с юниорами");
      if (role === "coach")
        await profileForm
          .getByLabel("О себе", { exact: true })
          .fill("Индивидуальный подход к тренировкам");
      await profileForm
        .getByRole("button", { name: "Сохранить профиль" })
        .click();
      await expect(
        profileForm.getByRole("button", { name: "Сохранить профиль" }),
      ).toBeDisabled();
      const stored = await (await request.get(base, { headers })).json();
      expect(stored.firstName).toBe("Проверка профиля");
      expect(stored.lastName).toBe("Тестовая фамилия");
      expect(stored.phone).toBe("+77000000422");
      expect(stored.email).toBe(temporaryEmail);
      expect(stored.specialization).toBe("Работа с юниорами");
      if (role === "coach")
        expect(stored.bio).toBe("Индивидуальный подход к тренировкам");
      const newEmailLogin = await request.post("/api/auth/login", {
        data: { email: temporaryEmail, password: credentials.password },
      });
      expect(newEmailLogin.ok()).toBe(true);
      await page.reload();
      await expect(
        profileForm.getByLabel("Email", { exact: true }),
      ).toHaveValue(temporaryEmail);
      const notifications = page.getByRole("form", {
        name: "Настройки уведомлений",
      });
      for (const box of await notifications.getByRole("checkbox").all()) {
        if (await box.isChecked()) await box.uncheck();
        else await box.check();
      }
      await notifications
        .getByRole("button", { name: "Сохранить настройки" })
        .click();
      await expect(
        notifications.getByRole("button", { name: "Сохранить настройки" }),
      ).toBeDisabled();
      const savedSettings = await (
        await request.get(`${base}/notification-settings`, { headers })
      ).json();
      for (const key of Object.keys(originalSettings))
        expect(savedSettings[key]).toBe(!originalSettings[key]);
      if (role === "coach") {
        const availability = page.getByRole("form", {
          name: "Доступность",
          exact: true,
        });
        await availability
          .getByLabel("Начало доступности")
          .fill(originalAvailability.timeFrom === "09:00" ? "08:00" : "09:00");
        await availability.getByLabel("Окончание доступности").fill("21:00");
        await availability
          .getByRole("button", { name: "Сохранить доступность" })
          .click();
        await expect(
          availability.getByRole("button", { name: "Сохранить доступность" }),
        ).toBeDisabled();
        expect(
          (
            await (
              await request.get(`${base}/availability`, { headers })
            ).json()
          ).timeTo,
        ).toBe("21:00");
      }
      const security = page.getByRole("form", { name: "Смена пароля" });
      await security
        .getByLabel("Текущий пароль", { exact: true })
        .fill("IncorrectPassword-123");
      await security
        .getByLabel("Новый пароль", { exact: true })
        .fill(temporaryPassword);
      await security
        .getByLabel("Повторите новый пароль", { exact: true })
        .fill(temporaryPassword);
      await security.getByRole("button", { name: "Обновить пароль" }).click();
      await expect(security.getByRole("alert")).toBeVisible();
      await security
        .getByLabel("Текущий пароль", { exact: true })
        .fill(credentials.password);
      await security.getByRole("button", { name: "Обновить пароль" }).click();
      await expect(
        security.getByLabel("Текущий пароль", { exact: true }),
      ).toHaveValue("");
      changedPassword = true;
      const newPasswordLogin = await request.post("/api/auth/login", {
        data: { email: temporaryEmail, password: temporaryPassword },
      });
      expect(newPasswordLogin.ok()).toBe(true);
      const oldPasswordLogin = await request.post("/api/auth/login", {
        data: { email: temporaryEmail, password: credentials.password },
      });
      expect(oldPasswordLogin.ok()).toBe(false);
      await page.reload();
      await expect(profileForm.getByLabel("Имя", { exact: true })).toHaveValue(
        "Проверка профиля",
      );
      for (const [index, key] of Object.keys(originalSettings).entries()) {
        const box = notifications.getByRole("checkbox").nth(index);
        if (savedSettings[key]) await expect(box).toBeChecked();
        else await expect(box).not.toBeChecked();
      }
      const audit = await settledAudit(page, () =>
        new AxeBuilder({ page })
          .include(".profile-workspace")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze(),
      );
      expect(audit.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      expect(errors).toEqual([]);
      await page.screenshot({
        path: `/tmp/soccer-profile-${role}-${testInfo.project.name}.png`,
        fullPage: true,
      });
    } finally {
      if (changedPassword) {
        const reset = await request.post("/api/auth/change-password", {
          headers,
          data: {
            currentPassword: temporaryPassword,
            newPassword: credentials.password,
          },
        });
        expect(reset.ok()).toBe(true);
      }
      const restored = await request.patch(base, {
        headers,
        data: {
          firstName: original.firstName,
          lastName: original.lastName,
          email: credentials.email,
          phone: original.phone,
          specialization: original.specialization ?? "",
          ...(role === "coach" ? { bio: original.bio ?? "" } : {}),
        },
      });
      expect(restored.ok()).toBe(true);
      expect(
        (
          await request.put(`${base}/notification-settings`, {
            headers,
            data: originalSettings,
          })
        ).ok(),
      ).toBe(true);
      if (originalAvailability)
        expect(
          (
            await request.put(`${base}/availability`, {
              headers,
              data: originalAvailability,
            })
          ).ok(),
        ).toBe(true);
      expect(
        (await request.post("/api/auth/login", { data: credentials })).ok(),
      ).toBe(true);
    }
  });
}
