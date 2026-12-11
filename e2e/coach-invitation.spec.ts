import { expect, test } from "@playwright/test";

const preview = { coachName: "Демо Тренер", maskedLogin: "+7 *** *** ** 67", expiresAt: "2099-01-01T00:00:00Z" };

test.beforeEach(async ({ page }) => {
  await page.route("**/api/actuator/health", route => route.fulfill({ json: { status: "UP" } }));
});

test("coach invitation confirms password before acceptance and returns to login", async ({ page }) => {
  let accepts = 0;
  await page.route("**/api/auth/invitations/preview", route => route.fulfill({ json: preview }));
  await page.route("**/api/auth/invitations/accept", route => {
    accepts++;
    expect(route.request().postDataJSON()).toEqual({ token: "test-invitation", password: "test-password-123" });
    return route.fulfill({ json: { accepted: true } });
  });
  await page.goto("/invite/coach#token=test-invitation");
  await expect(page.getByRole("form", { name: "Создание пароля тренера" })).toBeVisible();
  await page.getByLabel("Новый пароль", { exact: true }).fill("test-password-123");
  await page.getByLabel("Повторите пароль", { exact: true }).fill("different-password");
  await page.getByRole("button", { name: "Сохранить пароль", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Пароли не совпадают");
  expect(accepts).toBe(0);
  await page.getByLabel("Повторите пароль", { exact: true }).fill("test-password-123");
  await page.getByRole("button", { name: "Сохранить пароль", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(/Пароль сохранён/)).toBeVisible();
  await expect(page.getByLabel("Телефон или email", { exact: true })).toBeVisible();
  expect(accepts).toBe(1);
});

test("coach invitation retries service failures without losing its token", async ({ page }) => {
  let previews = 0;
  let accepts = 0;
  let previewUnavailable = true;
  await page.route("**/api/auth/invitations/preview", route => {
    previews++;
    return previewUnavailable ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: preview });
  });
  await page.route("**/api/auth/invitations/accept", route => {
    accepts++;
    return accepts === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { accepted: true } });
  });
  await page.goto("/invite/coach#token=retry-test");
  await expect(page.getByRole("button", { name: "Повторить проверку", exact: true })).toBeVisible();
  previewUnavailable = false;
  await page.getByRole("button", { name: "Повторить проверку", exact: true }).click();
  await page.getByLabel("Новый пароль", { exact: true }).fill("test-password-123");
  await page.getByLabel("Повторите пароль", { exact: true }).fill("test-password-123");
  await page.getByRole("button", { name: "Сохранить пароль", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("временно недоступен");
  await expect(page).toHaveURL(/#token=retry-test$/);
  await page.getByRole("button", { name: "Сохранить пароль", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(previews).toBeGreaterThanOrEqual(2);
  expect(accepts).toBe(2);
});

test("unavailable invitation offers no password form or token details", async ({ page }) => {
  await page.route("**/api/auth/invitations/preview", route => route.fulfill({ status: 400, json: { code: "INVITATION_UNAVAILABLE" } }));
  await page.goto("/invite/coach#token=used-token");
  await expect(page.getByRole("heading", { name: "Ссылка недоступна", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Запросите новую ссылку");
  await expect(page.getByLabel("Новый пароль", { exact: true })).toHaveCount(0);
  await expect(page.getByText("used-token", { exact: false })).toHaveCount(0);
});
