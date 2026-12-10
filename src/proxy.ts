import { auth } from "@/lib/auth/server";

/**
 * Protege as rotas: quem não está logado vai para /entrar.
 * As páginas públicas são só as de entrada e de convite.
 * (A checagem de igreja e de papel acontece no servidor, em lib/auth/sessao.ts.)
 */
export default auth.middleware({
  loginUrl: "/entrar",
  publicRoutes: ["/entrar", "/convite", "/primeiro-acesso"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|marca/|fonts/|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
