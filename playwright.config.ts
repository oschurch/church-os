import { defineConfig } from "@playwright/test";

/** Telas em 3 larguras: celular Android, iPhone e computador. */
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/resultados",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    // Opcional: usar um Chromium já instalado (ex.: ambientes sem acesso ao download do Playwright)
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : undefined,
  },
  projects: [
    { name: "android-360", use: { viewport: { width: 360, height: 780 } } },
    { name: "iphone-390", use: { viewport: { width: 390, height: 844 } } },
    { name: "computador-1280", use: { viewport: { width: 1280, height: 860 } } },
  ],
});
