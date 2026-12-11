import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./server";
import type { ContextoIgreja, Usuario } from "@/server/contexto";
import { igrejasDoUsuario } from "@/server/igrejas";
import { normalizarEmail } from "@/server/seguranca/token";

/**
 * Ponte entre a sessão (cookies do Neon Auth) e a camada `server/`.
 * É o único lugar que lê a sessão. Tudo que vem do navegador passa por aqui.
 */

export const COOKIE_IGREJA = "igreja_ativa";

/**
 * Atalho SÓ para desenvolvimento local e testes de tela (Playwright) sem o Neon Auth:
 * vale apenas com NODE_ENV=development E as variáveis AUTH_TESTE_*. Nunca existe em produção.
 */
function usuarioDeTeste(): Usuario | null {
  if (process.env.NODE_ENV !== "development" || !process.env.AUTH_TESTE_EMAIL || !process.env.AUTH_TESTE_ID) return null;
  return { id: process.env.AUTH_TESTE_ID, email: process.env.AUTH_TESTE_EMAIL, nome: process.env.AUTH_TESTE_NOME ?? "Teste" };
}

export const obterUsuario = cache(async (): Promise<Usuario | null> => {
  const teste = usuarioDeTeste();
  if (teste) return teste;
  const { data } = await auth.getSession();
  const u = data?.user;
  if (!u) return null;
  return { id: u.id, email: normalizarEmail(u.email), nome: u.name || u.email };
});

export async function exigirUsuario(): Promise<Usuario> {
  const usuario = await obterUsuario();
  if (!usuario) redirect("/entrar");
  return usuario;
}

/** Donos da plataforma (super admin), definidos por e-mail na variável SUPERADMIN_EMAILS. */
export function ehDono(usuario: Usuario | null): boolean {
  if (!usuario) return false;
  const lista = (process.env.SUPERADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => normalizarEmail(e))
    .filter(Boolean);
  return lista.includes(usuario.email);
}

export async function exigirDono(): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (!ehDono(usuario)) redirect("/inicio");
  return usuario;
}

/**
 * Usuário + igreja ativa. A igreja NUNCA vem do formulário: vem do cookie,
 * e o cookie só vale se o usuário for mesmo da equipe dessa igreja.
 */
export const exigirIgreja = cache(async () => {
  const usuario = await exigirUsuario();
  const lista = await igrejasDoUsuario(usuario.id);
  if (lista.length === 0) redirect(ehDono(usuario) ? "/admin" : "/sem-acesso");

  const preferida = (await cookies()).get(COOKIE_IGREJA)?.value;
  const ativa = lista.find((i) => i.id === preferida) ?? lista[0];

  const ctx: ContextoIgreja = { usuario, igrejaId: ativa.id, papel: ativa.papel };
  return { ctx, igreja: ativa, igrejas: lista, dono: ehDono(usuario) };
});

/**
 * Versão sem redirecionamento (para rotas de API): devolve o contexto ou null.
 */
export async function contextoOuNulo() {
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const lista = await igrejasDoUsuario(usuario.id);
  if (!lista.length) return null;
  const preferida = (await cookies()).get(COOKIE_IGREJA)?.value;
  const ativa = lista.find((i) => i.id === preferida) ?? lista[0];
  const ctx: ContextoIgreja = { usuario, igrejaId: ativa.id, papel: ativa.papel };
  return { ctx, igreja: ativa };
}
