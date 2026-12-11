import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function holdEntry(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/src\/main\.tsx(?:\?.*)?$/, async route => { await gate; await route.continue(); });
  return release;
}

test("brand is visible before JavaScript, waits for readiness and reveals a usable login", async ({ page }) => {
  const release = await holdEntry(page);
  await page.goto("/login", { waitUntil: "commit" });
  const screen = page.getByRole("status", { name: "Загрузка SkillFlow" });
  await expect(screen).toBeVisible(); await expect(screen.locator(".startup-logo")).toBeVisible();
  await expect(page.locator("#root")).toHaveAttribute("inert", "");
  // Deliberately exceed the introduction duration while the entry bundle is blocked.
  await page.waitForFunction(() => performance.now() > 1500);
  await expect(screen).toBeVisible();
  await expect(page.locator("#root")).toBeEmpty();
  const audit = await new AxeBuilder({ page }).include("#app-startup").withTags(["wcag2a", "wcag2aa"]).analyze(); expect(audit.violations).toEqual([]);
  await page.screenshot({ path: `/tmp/soccer-brand-intro-${test.info().project.name}.png` });
  release();
  await expect(screen).toHaveCount(0); await expect(page.locator("#root")).not.toHaveAttribute("inert", "");
  const email = page.getByLabel("Телефон или email", { exact: true }); await email.fill("qa@example.test"); await expect(email).toHaveValue("qa@example.test");
  await expect(page.locator(".brand-mark").last()).toHaveJSProperty("naturalWidth", 64);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("reduced motion removes emblem, orbit and reveal animations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); const release = await holdEntry(page);
  await page.goto("/login", { waitUntil: "commit" });
  await expect(page.locator(".startup-logo")).toHaveCSS("animation-name", "none"); await expect(page.locator(".startup-orbit")).toHaveCSS("animation-name", "none");
  release(); await expect(page.locator("#app-startup")).toHaveCount(0); await expect(page.getByLabel("Телефон или email", { exact: true })).toBeEditable();
});

test("failed entry offers reload and the next attempt recovers", async ({ page }) => {
  let attempts = 0;
  await page.route(/\/src\/main\.tsx(?:\?.*)?$/, route => ++attempts === 1 ? route.abort("failed") : route.continue());
  await page.goto("/login", { waitUntil: "commit" });
  const retry = page.getByRole("button", { name: "Повторить загрузку" }); await expect(retry).toBeVisible(); await expect(page.locator("#startup-status")).toContainText("Не удалось открыть");
  await retry.click(); await expect(page.locator("#app-startup")).toHaveCount(0); await expect(page.getByLabel("Телефон или email", { exact: true })).toBeEditable(); expect(attempts).toBe(2);
});

for (const role of ["admin", "dispatcher", "coach"] as const) {
  test(`${role}: matching logo, usable navigation and no repeated intro`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(role => {
      localStorage.setItem("football-crm:user", JSON.stringify({ email: "qa@example.test", roles: [role.toUpperCase()], accessToken: "fixture" }));
      localStorage.setItem("admin.branch", JSON.stringify({ branchId: "branch-1", branchName: "Центральный" }));
      const state = window as Window & { introCount?: number }; state.introCount = 0;
      new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) if (node instanceof HTMLElement && node.id === "app-startup") state.introCount!++; }).observe(document, { childList: true, subtree: true });
    }, role);
    await page.route("**/*", route => {
      if (!["fetch", "xhr"].includes(route.request().resourceType())) return route.continue();
      const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
      const json = path === "/auth/access" ? { permissions: ["CRM_READ", "SCHEDULE_READ", "COACH_SESSIONS_READ"] } : path.includes("unread-count") ? { count: 0 } : path.endsWith("/availability") ? { days: ["MON"], timeFrom: "10:00", timeTo: "20:00", timezone: "Asia/Almaty" } : path.endsWith("/notification-settings") ? { todaySessions: true, overdueReports: true, scheduleChanges: true, leadReminders: true, paymentAlerts: true } : path.endsWith("/profile") ? { firstName: "QA", lastName: "Сотрудник", email: "qa@example.test", phone: "+77001112233", status: "ACTIVE", branches: [], groups: [], permissions: [], responsibilities: [] } : path.endsWith("/branches") ? { branches: [{ branchId: "branch-1", name: "Центральный", active: true }] } : {};
      return route.fulfill({ json });
    });
    await page.goto(`/${role}/profile`); await expect(page.locator("#app-startup")).toHaveCount(0); await expect(page.getByRole("heading", { name: "Профиль", exact: true })).toBeVisible();
    const logos = page.locator(".brand-mark:visible"); expect(await logos.count()).toBeGreaterThan(0); for (const logo of await logos.all()) { await expect(logo).toHaveJSProperty("naturalWidth", 64); await expect(logo).toHaveAttribute("src", /favicon.*\.svg|^data:image\/svg\+xml/); }
    const count = await page.evaluate(() => (window as Window & { introCount?: number }).introCount);
    if (role === "coach") await page.getByRole("link", { name: "Сегодня", exact: true }).click();
    else if (test.info().project.name === "mobile") { await page.getByRole("button", { name: "Открыть разделы" }).click(); await expect(page.getByRole("dialog", { name: "Разделы" })).toBeVisible(); await page.keyboard.press("Escape"); }
    else { await page.getByRole("button", { name: "Свернуть меню" }).click(); await page.getByRole("button", { name: "Открыть меню" }).click(); }
    await expect(page.locator("#app-startup")).toHaveCount(0); expect(await page.evaluate(() => (window as Window & { introCount?: number }).introCount)).toBe(count); expect(errors).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}


test("JavaScript-disabled browser shows a useful fallback", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(`${test.info().project.use.baseURL || process.env.E2E_BASE_URL || "http://127.0.0.1:3003"}/login`);
    await expect(page.getByText("Для работы SkillFlow включите JavaScript в браузере.")).toBeVisible();
    await expect(page.locator("#app-startup")).toBeHidden();
  } finally { await context.close(); }
});

test("slow startup keeps a visible screen and offers recovery", async ({ page }) => {
  await page.clock.install();
  const release = await holdEntry(page);
  await page.goto("/login", { waitUntil: "commit" });
  await expect(page.locator(".startup-logo")).toBeVisible();
  await page.clock.fastForward(13000);
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
  await expect(page.locator("#startup-status")).toContainText("больше времени");
  release();
  await page.clock.resume();
  await expect(page.locator("#app-startup")).toHaveCount(0);
});
