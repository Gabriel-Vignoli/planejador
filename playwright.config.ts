import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3210";

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  // Um banco local só, com uma conexão: os testes rodam em fila.
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: url,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "login", testMatch: "login.setup.ts" },
    {
      name: "app",
      testMatch: "*.spec.ts",
      dependencies: ["login"],
      use: { ...devices["Desktop Chrome"], storageState: ".tmp/session.json" },
    },
  ],
  webServer: {
    command: "npm run e2e:server",
    url: `${url}/entrar`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
