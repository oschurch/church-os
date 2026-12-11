import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";

/**
 * Protege as rotas: quem não está logado vai para /entrar.
 * As páginas públicas são só as de entrada e de convite.
 * (A checagem de igreja e de papel acontece no servidor, em lib/auth/sessao.ts.)
 */
const protecao = auth.middleware({
  loginUrl: "/entrar",
  publicRoutes: ["/entrar", "/convite", "/primeiro-acesso", "/c/", "/api/chamada", "/api/cron"],
});

// Em desenvolvimento com AUTH_TESTE_* (testes de tela), não exige login. Nunca vale em produção.
const modoTeste = process.env.NODE_ENV === "development" && !!process.env.AUTH_TESTE_EMAIL;

export default function proxy(request: NextRequest) {
  if (modoTeste) return NextResponse.next();
  return protecao(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|marca/|fonts/|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
