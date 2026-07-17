import { expect, test } from "@playwright/test";

test("release keeps API network-only and update activation user-controlled", async ({ request }) => {
  const worker = await (await request.get("/sw.js")).text();
  expect(worker).toContain('url.pathname.startsWith("/api/")');
  expect(worker).toContain('event.data?.type === "SKIP_WAITING"');
  expect(worker).not.toMatch(/install[\s\S]{0,100}skipWaiting/);
  const apiBranch = worker.slice(worker.indexOf('url.pathname.startsWith("/api/")'), worker.indexOf('request.mode === "navigate"'));
  expect(apiBranch).not.toContain("caches.");
});

test("public mobile controls have accessible names and 44px targets", async ({ page }) => {
  await page.goto("/");
  const unnamed = await page.locator("button, a[href]").evaluateAll((elements) => elements.filter((element) => !(element.getAttribute("aria-label") || element.textContent?.trim())).length);
  expect(unnamed).toBe(0);
  const undersized = await page.getByRole("button").evaluateAll((elements) => elements.filter((element) => { const box = element.getBoundingClientRect(); return box.width < 44 || box.height < 44; }).length);
  expect(undersized).toBe(0);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).not.toMatch(/user-scalable=no|maximum-scale=1/);
});
