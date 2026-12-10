import { expect, test } from "@playwright/test";

test("entrar cabe na tela sem rolagem lateral", async ({ page }, info) => {
  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: `e2e/resultados/entrar-${info.project.name}.png`, fullPage: true });
});

test("botão principal tem altura de toque confortável", async ({ page }) => {
  await page.goto("/entrar");
  const caixa = await page.getByRole("button", { name: "Entrar" }).boundingBox();
  expect(caixa!.height).toBeGreaterThanOrEqual(44);
});

test("convite inválido explica o que fazer", async ({ page }) => {
  await page.goto("/convite/link-que-nao-existe");
  await expect(page.getByRole("heading", { name: "Convite inválido" })).toBeVisible();
});
