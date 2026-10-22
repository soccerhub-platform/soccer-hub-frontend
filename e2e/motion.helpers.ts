import type { Page } from "@playwright/test";

/** Audit final geometry: moving text can give axe a background from a previous frame. */
export async function settledAudit<T>(page: Page, audit: () => Promise<T>): Promise<T> {
 await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLElement>('[data-workspace-motion="page"], [data-workspace-motion="sheet"], [data-workspace-motion="dialog"], [data-workspace-motion="disclosure"]')).every(node => {
  const transform = getComputedStyle(node).transform;
  if (transform === "none") return true;
  const matrix = new DOMMatrixReadOnly(transform);
  return Math.abs(matrix.m41) < 0.1 && Math.abs(matrix.m42) < 0.1 && Math.abs(matrix.a - 1) < 0.001 && Math.abs(matrix.d - 1) < 0.001;
 }));
 return audit();
}

/** Wait for the branded startup before typing into a newly opened page. */
export async function openPage(page: Page, url: string, options?: Parameters<Page["goto"]>[1]) {
 const response = await page.goto(url, options);
 await page.locator("#app-startup").waitFor({ state: "detached" });
 return response;
}
