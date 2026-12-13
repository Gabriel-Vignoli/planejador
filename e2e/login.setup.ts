import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("entra e guarda a sessão", async ({ page }) => {
  // Cada rodada começa com os mesmos dados fictícios.
  execFileSync("npx", ["tsx", "scripts/seed-local.ts"], { shell: true });

  await page.goto("/treino");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-mail").fill("dev@planejador.local");
  await page.getByLabel("Senha", { exact: true }).fill("senha errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos")).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill("planejador-dev");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Rotina do dia")).toBeVisible();
  await page.context().storageState({ path: ".tmp/session.json" });
});
