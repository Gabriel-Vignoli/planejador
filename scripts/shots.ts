// Captura as telas do servidor local: npm run shots -- hoje treino --phone --dark
import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    phone: { type: "boolean" },
    dark: { type: "boolean" },
    base: { type: "string", default: "http://localhost:3210" },
  },
});
mkdirSync(".shots", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  baseURL: values.base,
  locale: "pt-BR",
  timezoneId: "America/Sao_Paulo",
  colorScheme: values.dark ? "dark" : "light",
  viewport: values.phone
    ? { width: 390, height: 844 }
    : { width: 1280, height: 900 },
});
page.on("console", (message) => {
  if (message.type() === "error")
    console.log("console:", message.text().slice(0, 400));
});
page.on("pageerror", (error) => console.log("erro:", error.message));
await page.goto("/entrar");
await page.waitForLoadState("networkidle");
await page.fill("#email", process.env.SHOTS_EMAIL ?? "dev@planejador.local");
await page.fill("#password", process.env.PLANEJADOR_PASSWORD ?? "planejador-dev");
await page.click("button[type=submit]");
await page.waitForURL((url) => url.pathname === "/");
for (const tab of positionals.length ? positionals : ["hoje"]) {
  const path = tab === "hoje" ? "/" : `/${tab}`;
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(900);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  if (overflow > 0) console.log(`${path}: passa ${overflow}px da largura`);
  const name = `${tab.replace(/\W+/g, "-")}${values.phone ? "-phone" : ""}${values.dark ? "-dark" : ""}`;
  await page.screenshot({ path: `.shots/${name}.png`, fullPage: true });
  console.log(`.shots/${name}.png`);
}
await browser.close();
