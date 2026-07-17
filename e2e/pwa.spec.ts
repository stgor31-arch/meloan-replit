import { expect, test } from "@playwright/test";

test("PWA exposes safe lifecycle and offline messaging", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.json")).json();
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ src: "/icon-192.png", purpose: "any" }),
    expect.objectContaining({ src: "/icon-maskable-192.png", purpose: "maskable" }),
  ]));

  const worker = await (await request.get("/sw.js")).text();
  expect(worker).toContain('url.pathname.startsWith("/api/")');
  expect(worker).toContain('event.data?.type === "SKIP_WAITING"');
  expect(worker).not.toContain('self.addEventListener("install", () => self.skipWaiting())');

  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "Нет подключения к интернету" })).toBeVisible();
  await expect(page.getByText(/не показывает сохранённые финансовые данные офлайн/i)).toBeVisible();
});

test("controlled app falls back offline and never serves cached API data", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js"));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  const api = await page.evaluate(async () => {
    const response = await fetch("/api/loans");
    return { status: response.status, body: await response.json() };
  });
  expect(api.status).toBe(503);
  expect(api.body).toMatchObject({ offline: true });

  await page.goto("/master/dashboard");
  await expect(page.getByRole("heading", { name: "Нет подключения к интернету" })).toBeVisible();
});
