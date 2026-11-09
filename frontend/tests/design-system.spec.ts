import { expect, test, type Page } from "@playwright/test";

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
}

for (const role of ["visitor", "customer", "admin"] as const) {
  for (const width of [1440, 360]) {
    test(`${role} navigation, typography and keyboard at ${width}px`, async ({ page, request }) => {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      if (role !== "visitor") {
        const response = await request.post(`${process.env.E2E_API_URL || "http://localhost:4000"}/api/auth/login`, {
          data: { email: role === "admin" ? "admin@example.com" : "cliente@example.com", password: role === "admin" ? "Admin@123" : "Cliente@123" },
        });
        expect(response.ok()).toBeTruthy();
        const { data } = await response.json();
        await page.addInitScript(session => localStorage.setItem("vending-ai-session", JSON.stringify(session)), data);
      }
      const response = await page.goto("/catalogo");
      // The server knows no browser session: its header must never advertise admin access.
      const header = (await response!.text()).match(/<header[\s\S]*?<\/header>/)?.[0];
      expect(header).toBeTruthy();
      expect(header).not.toContain('href="/admin"');
      await expect(page.getByRole("heading", { name: "Escolha uma máquina" })).toBeVisible();
      if (role === "visitor") await expect(page.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();
      else await expect(page.getByRole("button", { name: role === "admin" ? "Admin Vending" : "Cliente Demo", exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const font = await page.locator("h1").evaluate(el => getComputedStyle(el).fontFamily);
      expect(font).toMatch(/Geist/);
      expect(font).not.toMatch(/Times/);
      await expect(page.locator('header a[href="/admin"]')).toHaveCount(role === "admin" ? 1 : 0);
      await expectNoOverflow(page);
      if (width === 1440) {
        const serverContext = await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin, javaScriptEnabled: false, viewport: { width, height: 900 } });
        const serverPage = await serverContext.newPage();
        await serverPage.goto("/catalogo");
        await serverPage.evaluate(() => document.fonts.ready);
        const initial = await serverPage.locator('header nav a[href="/catalogo"]').boundingBox();
        const hydrated = await page.locator('header nav a[href="/catalogo"]').boundingBox();
        expect(Math.abs(initial!.x - hydrated!.x)).toBeLessThan(1);
        await serverContext.close();
      }
      if (width === 360) {
        const menu = page.getByRole("button", { name: "Abrir menu", exact: true });
        await menu.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect(dialog.locator('a[href="/admin"]')).toHaveCount(role === "admin" ? 1 : 0);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();
        await menu.click();
        await dialog.getByRole("link", { name: "Comprar", exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(await menu.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      }
      await page.reload();
      if (role !== "admin") await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
}

test("account and admin layouts preserve destinations on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/login");
  await page.getByLabel("E-mail", { exact: true }).fill("admin@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("Admin@123");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/account/wallet/topup");
  const account = page.getByRole("navigation", { name: "Minha conta", exact: true });
  await expect(account.getByRole("link", { name: "Carteira" })).toHaveAttribute("aria-current", "page");
  await expect(account).toHaveCount(1);
  await expectNoOverflow(page);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Painel Administrativo", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Menu administrativo", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link", { name: "Painel", exact: true })).toHaveAttribute("aria-current", "page");
  await dialog.getByRole("link", { name: "Produtos", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/products$/);
  await expectNoOverflow(page);
});

test("machine availability, errors and empty results remain truthful", async ({ page }) => {
  let mode = "unavailable";
  await page.route("**/api/machines?*", route => {
    if (mode === "error") return route.fulfill({ status: 503, json: { success: false, message: "Serviço indisponível" } });
    return route.fulfill({ json: { success: true, data: { machines: mode === "empty" ? [] : [{ id: 9999, name: "Máquina de teste", slug: "fixture", location: "Ambiente de teste", status: "ONLINE", can_sell: false }] } } });
  });
  await page.goto("/catalogo");
  await expect(page.getByText("Sem comunicação", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Compra indisponível", exact: true })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Ver produtos", exact: true })).toHaveCount(0);
  mode = "error";
  await page.reload();
  await expect(page.getByRole("button", { name: "Tentar novamente", exact: true })).toBeVisible();
  mode = "empty";
  await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await expect(page.getByText("Nenhuma maquina encontrada", { exact: true })).toBeVisible();
});

for (const width of [1440, 360]) {
  test(`QR, product and checkout URLs keep Comprar active at ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    const response = await request.get(`${process.env.E2E_API_URL || "http://localhost:4000"}/api/machines?active=active&limit=100`);
    const { data } = await response.json();
    expect(data.machines.length).toBeGreaterThan(0);
    const slug = data.machines[0].slug;
    // Only navigate: never submit checkout or emit a machine command.
    for (const route of [`/m/${slug}`, `/m/${slug}/product/1`, `/m/${slug}/checkout/1`, `/machine/${slug}`]) {
      await page.goto(route);
      if (width === 360) await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
      const nav = width === 360 ? page.getByRole("dialog").getByRole("navigation", { name: "Navegação principal" }) : page.getByRole("navigation", { name: "Navegação principal" });
      await expect(nav.getByRole("link", { name: "Comprar", exact: true })).toHaveAttribute("aria-current", "page");
      if (width === 360) await page.keyboard.press("Escape");
    }
  });
}
