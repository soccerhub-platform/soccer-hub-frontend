import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { settledAudit, openPage } from "./motion.helpers";

type Role = "admin" | "dispatcher" | "coach";
async function fixture(page: Page, role: Role) {
  let profile = {
    firstName: "Алексей",
    lastName: "Смирнов",
    email: "profile@example.test",
    phone: "+77001112233",
    specialization: "Футбол",
    bio: "Опыт работы",
    status: "ACTIVE",
    branches: [{ branchId: "branch-1", branchName: "Центральный" }],
    groups: [
      {
        groupId: "group-1",
        groupName: "Юниоры",
        branchName: "Центральный",
        role: "MAIN",
      },
    ],
    ...(role === "admin"
      ? { permissions: ["CRM_READ", "SCHEDULE_READ"] }
      : role === "dispatcher"
        ? { responsibilities: ["CLUBS", "BRANCHES"] }
        : {}),
    createdAt: "2026-10-01T10:00:00Z",
  };
  let settings = {
    todaySessions: true,
    overdueReports: true,
    scheduleChanges: true,
    ...(role === "coach" ? {} : { leadReminders: true, paymentAlerts: true }),
  };
  let availability = {
    days: ["MON", "WED"],
    timeFrom: "10:00",
    timeTo: "20:00",
    timezone: "Asia/Almaty",
  };
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  let fail = "";
  await page.addInitScript((role) => {
    localStorage.setItem(
      "football-crm:user",
      JSON.stringify({
        email: "profile@example.test",
        roles: [role.toUpperCase()],
        accessToken: "fixture",
      }),
    );
    localStorage.setItem(
      "admin.branch",
      JSON.stringify({ branchId: "branch-1", branchName: "Центральный" }),
    );
  }, role);
  await page.route("**/*", async (route) => {
    if (!["fetch", "xhr"].includes(route.request().resourceType()))
      return route.continue();
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    const method = route.request().method();
    const body = method === "GET" ? {} : (route.request().postDataJSON() ?? {});
    if (
      path === `/${role}/profile` ||
      path.includes("/profile/") ||
      path === "/auth/change-password"
    ) {
      if (method !== "GET") calls.push({ path, body });
      if (fail && path.endsWith(fail))
        return route.fulfill({
          status: 503,
          json: { message: "Временная ошибка сервера" },
        });
      if (path.endsWith("/notification-settings")) {
        if (method === "PUT") settings = body;
        return route.fulfill({ json: settings });
      }
      if (path.endsWith("/availability")) {
        if (method === "PUT") availability = body;
        return route.fulfill({ json: availability });
      }
      if (path === "/auth/change-password")
        return route.fulfill(
          body.currentPassword === "WrongPassword"
            ? { status: 400, json: { message: "Текущий пароль неверен" } }
            : { json: { success: true } },
        );
      if (method === "PATCH") profile = { ...profile, ...body };
      return route.fulfill({ json: profile });
    }
    const json =
      path === "/auth/access"
        ? { permissions: ["CRM_READ", "SCHEDULE_READ", "COACH_SESSIONS_READ"] }
        : path.includes("unread-count")
          ? { count: 0 }
          : path.includes("branches")
            ? {
                branches: [
                  { branchId: "branch-1", name: "Центральный", active: true },
                ],
              }
            : {};
    return route.fulfill({ json });
  });
  return {
    calls,
    fail: (suffix: string) => {
      fail = suffix;
    },
  };
}

for (const role of ["admin", "dispatcher", "coach"] as const) {
  test(`${role}: profile validation, cancel, saving, retry and persisted identity`, async ({
    page,
  }) => {
    const f = await fixture(page, role);
    await openPage(page, `/${role}/profile`);
    const form = page.getByRole("form", {
      name: "Основные данные",
      exact: true,
    });
    await expect(
      form.getByRole("button", { name: "Сохранить профиль" }),
    ).toBeDisabled();
    await form.getByLabel("Имя", { exact: true }).fill("");
    await form.getByLabel("Email", { exact: true }).fill("bad");
    await form.getByLabel("Телефон").fill("abc");
    await form.getByRole("button", { name: "Сохранить профиль" }).click();
    await expect(form.getByText("Укажите имя", { exact: true })).toBeVisible();
    await expect(form.getByText("Укажите корректный email")).toBeVisible();
    await expect(form.getByText("Укажите корректный телефон")).toBeVisible();
    await expect(form.getByLabel("Имя", { exact: true })).toBeFocused();
    expect(f.calls).toHaveLength(0);
    await form.getByRole("button", { name: "Отменить" }).click();
    await expect(form.getByLabel("Имя", { exact: true })).toHaveValue(
      "Алексей",
    );
    await form.getByLabel("Имя", { exact: true }).fill("  Михаил  ");
    await form.getByLabel("Email", { exact: true }).fill("new@example.test");
    if (role === "coach")
      await form.getByLabel("О себе", { exact: true }).fill("Новый опыт");
    f.fail("/profile");
    await form.getByRole("button", { name: "Сохранить профиль" }).click();
    await expect(form.getByRole("alert")).toBeVisible();
    await expect(form.getByLabel("Имя", { exact: true })).toHaveValue(
      "  Михаил  ",
    );
    f.fail("");
    await form.getByRole("button", { name: "Сохранить профиль" }).click();
    await expect(
      form.getByRole("button", { name: "Сохранить профиль" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("heading", { name: "Михаил Смирнов" }),
    ).toBeVisible();
    expect(f.calls.at(-1)?.body.firstName).toBe("Михаил");
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("football-crm:user")!).email,
      ),
    ).toBe("new@example.test");
    await page.reload();
    await expect(page.getByLabel("Имя", { exact: true })).toHaveValue("Михаил");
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
  });
  test(`${role}: notification categories, cancel, save and reload`, async ({
    page,
  }) => {
    const f = await fixture(page, role);
    await openPage(page, `/${role}/profile`);
    const form = page.getByRole("form", { name: "Настройки уведомлений" });
    const boxes = form.getByRole("checkbox");
    await expect(boxes).toHaveCount(role === "coach" ? 3 : 5);
    for (const box of await boxes.all()) await box.uncheck();
    await form.getByRole("button", { name: "Отменить" }).click();
    for (const box of await boxes.all()) await expect(box).toBeChecked();
    for (const box of await boxes.all()) await box.uncheck();
    f.fail("/notification-settings");
    await form.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(form.getByRole("alert")).toBeVisible();
    f.fail("");
    await form.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(
      form.getByRole("button", { name: "Сохранить настройки" }),
    ).toBeDisabled();
    await page.reload();
    for (const box of await boxes.all()) await expect(box).not.toBeChecked();
    expect(
      Object.values(f.calls.at(-1)!.body).every((value) => value === false),
    ).toBe(true);
  });
  test(`${role}: password validation, visibility, incorrect password and successful retry`, async ({
    page,
  }) => {
    const f = await fixture(page, role);
    await openPage(page, `/${role}/profile`);
    const form = page.getByRole("form", { name: "Смена пароля" });
    const current = form.getByLabel("Текущий пароль", { exact: true });
    const next = form.getByLabel("Новый пароль", { exact: true });
    const confirm = form.getByLabel("Повторите новый пароль", { exact: true });
    const submit = form.getByRole("button", { name: "Обновить пароль" });
    await submit.click();
    await expect(form.getByRole("alert")).toHaveText(
      "Заполните текущий и новый пароль",
    );
    await current.fill("WrongPassword");
    await next.fill("short");
    await submit.click();
    await expect(form.getByRole("alert")).toContainText("минимум 8");
    await next.fill("NewPassword123");
    await confirm.fill("Mismatch123");
    await submit.click();
    await expect(form.getByRole("alert")).toHaveText("Пароли не совпадают");
    expect(f.calls).toHaveLength(0);
    await confirm.fill("NewPassword123");
    await form.getByRole("button", { name: "Показать пароли" }).click();
    await expect(current).toHaveAttribute("type", "text");
    await form.getByRole("button", { name: "Скрыть пароли" }).click();
    await expect(current).toHaveAttribute("type", "password");
    await submit.click();
    await expect(form.getByRole("alert")).toHaveText("Текущий пароль неверен");
    await current.fill("CurrentPassword123");
    await submit.click();
    await expect(current).toHaveValue("");
    await expect(next).toHaveValue("");
    await expect(confirm).toHaveValue("");
    await current.fill("erase");
    await form.getByRole("button", { name: "Очистить" }).click();
    await expect(current).toHaveValue("");
  });
  test(`${role}: loading failure and retry`, async ({ page }) => {
    const f = await fixture(page, role);
    f.fail("/profile");
    await openPage(page, `/${role}/profile`);
    await expect(page.getByText("Временная ошибка сервера")).toBeVisible();
    f.fail("");
    await page.getByRole("button", { name: "Повторить", exact: true }).click();
    await expect(page.getByLabel("Имя", { exact: true })).toHaveValue(
      "Алексей",
    );
  });
}
test("coach: days, invalid time, cancellation, save failure and persisted availability", async ({
  page,
}) => {
  const f = await fixture(page, "coach");
  await openPage(page, "/coach/profile");
  const form = page.getByRole("form", { name: "Доступность", exact: true });
  for (const day of ["Пн", "Ср"])
    await form.getByRole("button", { name: day, exact: true }).click();
  await form.getByRole("button", { name: "Сохранить доступность" }).click();
  await expect(form.getByRole("alert")).toContainText("хотя бы один");
  await form.getByRole("button", { name: "Пт", exact: true }).click();
  await form.getByLabel("Начало доступности").fill("21:00");
  await form.getByRole("button", { name: "Сохранить доступность" }).click();
  await expect(form.getByRole("alert")).toContainText("позже начала");
  await form.getByRole("button", { name: "Отменить" }).click();
  await expect(form.getByLabel("Начало доступности")).toHaveValue("10:00");
  await form.getByLabel("Начало доступности").fill("11:00");
  f.fail("/availability");
  await form.getByRole("button", { name: "Сохранить доступность" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  f.fail("");
  await form.getByRole("button", { name: "Сохранить доступность" }).click();
  await expect(
    form.getByRole("button", { name: "Сохранить доступность" }),
  ).toBeDisabled();
  await page.reload();
  await expect(form.getByLabel("Начало доступности")).toHaveValue("11:00");
  expect(f.calls.at(-1)!.body.timeFrom).toBe("11:00");
  await expect(page.getByRole("table", { name: "Мои группы" })).toContainText(
    "Юниоры",
  );
});
