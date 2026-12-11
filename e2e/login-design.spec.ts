import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function open(page: Page) {
  await page.goto("/login");
  await expect(page.locator("#app-startup")).toHaveCount(0);
}

test("login: layout, keyboard, required fields and phone login, visibility and help", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/auth/login", (route) => {
    requests++;
    return route.fulfill({ status: 401, json: {} });
  });
  await open(page);
  await expect(
    page.getByRole("heading", { name: "Вход в SkillFlow" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  expect(requests).toBe(0);
  await page.getByLabel("Телефон или email", { exact: true }).fill("+7 (700) 123-45-67");
  await page.getByLabel("Пароль", { exact: true }).fill("secret123");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect.poll(() => requests).toBe(1);
  await page.getByRole("button", { name: "Показать пароль" }).click();
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Скрыть пароль" }).click();
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await page.getByRole("button", { name: "Не получается войти?" }).click();
  await expect(page.locator("#login-help")).toContainText(
    "обратитесь к администратору",
  );
  await expect(
    page.getByRole("button", { name: "Не получается войти?" }),
  ).toHaveAttribute("aria-expanded", "true");
  await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
  await page.getByLabel("Пароль", { exact: true }).press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Проверьте телефон или email и пароль" }),
  ).toBeVisible();
  expect(requests).toBe(2);
  const audit = await new AxeBuilder({ page })
    .include(".login-page")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("login: pending state prevents duplicate submissions and recovers after server errors", async ({
  page,
}) => {
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/auth/login", async (route) => {
    requests++;
    await pending;
    return route.fulfill({ status: 503, json: {} });
  });
  await open(page);
  await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
  await page.getByLabel("Пароль", { exact: true }).fill("secret123");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Проверяем доступ..." }),
  ).toBeDisabled();
  await expect(page.getByLabel("Телефон или email", { exact: true })).toBeDisabled();
  await expect(page.getByLabel("Пароль", { exact: true })).toBeDisabled();
  await page.keyboard.press("Enter");
  expect(requests).toBe(1);
  release();
  await expect(
    page.getByRole("alert").filter({ hasText: "временно недоступен" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Войти", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Телефон или email", { exact: true }).fill("new@example.test");
  await expect(page.locator(".login-error")).toHaveCount(0);
});

for (const [status, text] of [
  [403, "ограничен"],
  [429, "Слишком много попыток"],
] as const) {
  test(`login: understandable ${status} response`, async ({ page }) => {
    await page.route("**/api/auth/login", (route) =>
      route.fulfill({ status, json: {} }),
    );
    await open(page);
    await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
    await page.getByLabel("Пароль", { exact: true }).fill("secret123");
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page.locator(".login-error")).toContainText(text);
  });
}

test("login: network failure preserves inputs and allows retry", async ({
  page,
}) => {
  await page.route("**/api/auth/login", (route) => route.abort("failed"));
  await open(page);
  await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
  await page.getByLabel("Пароль", { exact: true }).fill("secret123");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.locator(".login-error")).toContainText("Нет соединения");
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveValue(
    "secret123",
  );
  await expect(
    page.getByRole("button", { name: "Войти", exact: true }),
  ).toBeEnabled();
});

for (const [role, home] of [
  ["ADMIN", "/admin/"],
  ["DISPATCHER", "/dispatcher/"],
  ["COACH", "/coach/"],
] as const) {
  test(`login: ${role} reaches its workspace`, async ({ page }) => {
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = path.endsWith("/auth/login")
        ? { accessToken: "qa", roles: [role], passwordChangeRequired: false }
        : path.endsWith("/auth/access")
          ? {
              permissions: ["CRM_READ", "SCHEDULE_READ", "COACH_SESSIONS_READ"],
            }
          : path.endsWith("/admin/branches")
            ? { branches: [] }
            : path.endsWith("unread-count")
              ? { count: 0 }
              : {};
      return route.fulfill({ json });
    });
    await open(page);
    await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
    await page.getByLabel("Пароль", { exact: true }).fill("secret123");
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(home));
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("football-crm:user")!).roles,
      ),
    ).toEqual([role]);
  });
}

test("login: required password change redirects correctly", async ({
  page,
}) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      json: {
        accessToken: "qa",
        roles: ["COACH"],
        passwordChangeRequired: true,
      },
    }),
  );
  await open(page);
  await page.getByLabel("Телефон или email", { exact: true }).fill("person@example.test");
  await page.getByLabel("Пароль", { exact: true }).fill("secret123");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/change-password\?redirect=\/login/);
});

test("login: reduced motion disables decorative movement", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(page.getByLabel("Телефон или email", { exact: true })).toBeEditable();
  await expect(page.locator(".login-form-wrap")).toHaveCSS("transform", "none");
  if (test.info().project.name === "desktop") {
    await expect(page.locator(".login-flow-center")).toHaveCSS(
      "transform",
      "none",
    );
  }
});

test("login: short windows fit the whole screen without clipping controls", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sizes = info.project.name === "desktop" ? [[1440,700],[1440,650],[1366,600],[1280,720],[1024,640]] : [[390,844],[390,740],[375,667],[320,640]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height }); await open(page);
    const size = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth, main: document.querySelector('.login-main')!.scrollHeight, mainVisible: document.querySelector('.login-main')!.clientHeight }));
    expect(size.height).toBeLessThanOrEqual(height + 1); expect(size.width).toBeLessThanOrEqual(width); expect(size.main).toBeLessThanOrEqual(size.mainVisible + 1);
    const submit = await page.getByRole('button', { name: 'Войти', exact: true }).boundingBox(); expect(submit!.y + submit!.height).toBeLessThanOrEqual(height);
  }
});

test("login: autofill keeps the same surface across the whole field", async ({ page }) => {
  await open(page);
  const cdp = await page.context().newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  for (const selector of ['#login-identifier', '#login-password']) {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['autofill'] });
    const colors = await page.locator(selector).evaluate(node => ({ autofill: node.matches(':autofill'), inset: getComputedStyle(node).webkitBoxShadow, surface: getComputedStyle(node.closest('.login-input')!).backgroundColor, overflow: getComputedStyle(node.closest('.login-input')!).overflow }));
    expect(colors.autofill).toBe(true); expect(colors.inset).toContain(colors.surface); expect(colors.inset).toContain('inset'); expect(colors.overflow).toBe('hidden');
  }
  await cdp.detach();
});
