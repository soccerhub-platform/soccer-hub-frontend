import { openPage } from "./motion.helpers";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function setup(
  page: Page,
  options: { unknown?: boolean; readOnly?: boolean; disabled?: boolean } = {},
) {
  const branch = "branch-kaspi",
    contract = "contract-kaspi";
  let invoice: Record<string, unknown> | null = options.unknown
    ? {
        id: "invoice-1",
        number: "SH-1",
        period: "2026-10",
        amount: 1000,
        currency: "KZT",
        dueDate: "2026-10-31",
        status: "OPEN",
        overdue: false,
        attempts: [
          {
            id: "attempt-1",
            type: "QR",
            status: "UNKNOWN",
            amount: 1000,
            externalId: "123",
            qrToken: null,
            issue: "Статус неизвестен. Требуется сверка",
          },
        ],
      }
    : null;
  let connected = !options.disabled,
    paid = false;
  const requests: string[] = [];
  await page.addInitScript(() => {
    localStorage.setItem(
      "football-crm:user",
      JSON.stringify({
        email: "test@example.test",
        roles: ["ADMIN"],
        accessToken: "fixture-user-token",
      }),
    );
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname.replace(/^\/api/, "");
    requests.push(request.method() + " " + path);
    let json: unknown = {};
    if (path === "/auth/access")
      json = {
        enabled: true,
        roles: ["ADMIN"],
        permissions: [
          "CONTRACTS_READ",
          "PAYMENTS_READ",
          ...(options.readOnly ? [] : ["CONTRACTS_WRITE", "PAYMENTS_WRITE"]),
        ],
      };
    else if (path === "/admin/branches")
      json = { branches: [{ branchId: branch, name: "Тестовая академия" }] };
    else if (path === `/admin/contracts/${contract}`)
      json = {
        id: contract,
        branchId: branch,
        contractNumber: "CTR-KASPI",
        leadType: "CHILDREN",
        status: "ACTIVE",
        amount: 1000,
        currency: "KZT",
        startDate: "2026-10-01",
        endDate: "2026-10-31",
        paidAmount: paid ? 1000 : 0,
        outstandingAmount: paid ? 0 : 1000,
        history: [],
        participant: { id: "player", fullName: "Арман Тестов" },
        primaryContact: { id: "parent", fullName: "Родитель", phone: "77001234567" },
        capabilities: { canAddPayment: !options.readOnly },
      };
    else if (path.endsWith("/payments"))
      json = paid
        ? [
            {
              id: "payment",
              amount: 1000,
              currency: "KZT",
              status: "PAID",
              method: "KASPI",
              paidAt: "2026-10-22T12:00:00",
              source: "KASPI_GATEWAY",
            },
          ]
        : [];
    else if (path.endsWith("/invoices")) {
      if (request.method() === "POST") {
        invoice = {
          id: "invoice-1",
          number: "SH-1",
          ...request.postDataJSON(),
          currency: "KZT",
          status: "OPEN",
          overdue: false,
          attempts: [],
        };
        json = invoice;
      } else json = invoice ? [invoice] : [];
    } else if (path.endsWith("/attempts")) {
      const body = request.postDataJSON();
      const attempt = {
        id: body.requestId,
        type: body.type,
        status: "PENDING",
        amount: 1000,
        externalId: "123",
        qrToken: body.type === "QR" ? "https://pay.kaspi.kz/pay/test" : null,
      };
      invoice!.attempts = [attempt];
      json = attempt;
    } else if (path.endsWith("/refresh")) {
      const attempt = (invoice!.attempts as Array<Record<string, unknown>>)[0];
      attempt.status = "SUCCEEDED";
      attempt.issue = null;
      invoice!.status = "PAID";
      paid = true;
      json = attempt;
    } else if (path.endsWith("/kaspi/reconciliation"))
      json = invoice
        ? [
            {
              contractId: contract,
              invoiceId: invoice.id,
              invoiceNumber: invoice.number,
              attempt: (invoice.attempts as Array<Record<string, unknown>>)[0],
            },
          ].filter((item) => item.attempt?.status !== "SUCCEEDED")
        : [];
    else if (path.endsWith("/kaspi/auth")) json = { smsSent: true };
    else if (path.endsWith("/kaspi/verify")) {
      connected = true;
      json = { status: "CONNECTED", configured: true, organizationName: "Академия" };
    } else if (path.endsWith("/kaspi"))
      json = {
        id: "connection",
        clubId: "club",
        status: connected ? "CONNECTED" : "DISABLED",
        configured: true,
      };
    else if (path.includes("notifications"))
      json = path.endsWith("unread-count") ? { count: 0 } : { content: [], totalElements: 0 };
    await route.fulfill({ json });
  });
  await openPage(page, `/admin/contracts/${contract}/payments`);
  await expect(page.getByText("Счета и оплата через Kaspi", { exact: true })).toBeVisible();
  return requests;
}

test("invoice → QR → confirmed payment, with accessible responsive layout", async ({
  page,
}, info) => {
  await setup(page);
  await page.getByRole("button", { name: "Создать счет", exact: true }).click();
  await page.getByRole("button", { name: "Создать QR", exact: true }).click();
  await expect(page.getByRole("link", { name: "Открыть оплату в Kaspi" })).toHaveAttribute(
    "href",
    "https://pay.kaspi.kz/pay/test",
  );
  await expect(
    page.locator("svg").filter({ has: page.locator("title", { hasText: "QR для оплаты" }) }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  const audit = await new AxeBuilder({ page })
    .include("main")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(
    audit.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("kaspi-qr.png"), fullPage: true });
  await page.getByRole("button", { name: "Проверить оплату", exact: true }).click();
  await expect(page.getByText("Оплачен", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Открыть оплату в Kaspi" })).toHaveCount(0);
});
test("unknown payment blocks duplicate creation until reconciliation", async ({ page }) => {
  await setup(page, { unknown: true });
  await expect(page.getByText("Требуется сверка", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Создать QR", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Выставить в Kaspi", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Проверить оплату", exact: true }).click();
  await expect(page.getByText("Оплачен", { exact: true })).toBeVisible();
});
test("cashier SMS setup returns only connection state to the browser", async ({ page }) => {
  const requests = await setup(page, { disabled: true });
  await page.getByText("Настройки кассира Kaspi", { exact: true }).click();
  await page.getByLabel("Телефон кассира", { exact: true }).fill("77001234567");
  await page.getByRole("button", { name: "Получить SMS-код", exact: true }).click();
  await page.getByLabel("SMS-код", { exact: true }).fill("1234");
  await page.getByRole("button", { name: "Подтвердить подключение", exact: true }).click();
  await expect(page.getByText("Кассир подключен", { exact: true })).toBeVisible();
  expect(requests.some((r) => r.endsWith("/kaspi/verify"))).toBeTruthy();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("vtokenSecret");
});
test("read-only access hides cashier settings and payment creation", async ({ page }) => {
  await setup(page, { unknown: true, readOnly: true });
  await expect(page.getByText("Требуется сверка", { exact: true })).toBeVisible();
  await expect(page.getByText("Настройки кассира Kaspi", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Создать счет", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Проверить оплату", exact: true })).toHaveCount(0);
});
test("branch reconciliation links back to the invoice and can resolve the payment", async ({
  page,
}) => {
  await setup(page, { unknown: true });
  await openPage(page, "/admin/payments");
  await page.getByRole("button", { name: "Показать незавершенные оплаты", exact: true }).click();
  await expect(page.getByRole("link", { name: "SH-1", exact: true })).toHaveAttribute(
    "href",
    "/admin/contracts/contract-kaspi/payments",
  );
  await page.getByRole("button", { name: "Проверить статус", exact: true }).click();
  await expect(page.getByText("Незавершенных операций нет", { exact: true })).toBeVisible();
});
