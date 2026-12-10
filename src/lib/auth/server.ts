import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

/** Instância única do Neon Auth no servidor (handler da API, proxy, sessão e ações). */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
  // No build, o pré-render rejeita cookies() de propósito (Cache Components); não é erro.
  logLevel: process.env.NEXT_PHASE === "phase-production-build" ? "silent" : "warn",
});
