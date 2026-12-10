"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { obterUsuario } from "@/lib/auth/sessao";
import { aceitarConvite, lerConvite } from "@/server/convites";
import { ErroDeNegocio } from "@/server/contexto";
import { normalizarEmail } from "@/server/seguranca/token";

export type EstadoForm = { erro?: string; jaExiste?: boolean } | null;

const MENSAGENS: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
};

function mensagemDeErro(erro: { code?: string; message?: string } | null | undefined, padrao: string) {
  if (!erro) return padrao;
  return (erro.code && MENSAGENS[erro.code]) || padrao;
}

function parecemContaExistente(erro: { code?: string; message?: string }) {
  const texto = `${erro.code ?? ""} ${erro.message ?? ""}`.toLowerCase();
  return texto.includes("exist") || texto.includes("already");
}

// ---------- Entrar ----------

const esquemaEntrar = z.object({
  email: z.string().email("Digite um e-mail válido."),
  senha: z.string().min(1, "Digite a senha."),
});

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const dados = esquemaEntrar.safeParse({ email: form.get("email"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const { error } = await auth.signIn.email({ email: normalizarEmail(dados.data.email), password: dados.data.senha });
  if (error) return { erro: mensagemDeErro(error, "Não foi possível entrar. Tente de novo.") };
  redirect("/inicio");
}

export async function sair() {
  await auth.signOut();
  redirect("/entrar");
}

// ---------- Convite ----------

const esquemaCadastro = z.object({
  token: z.string().min(10),
  nome: z.string().trim().min(2, "Digite seu nome."),
  senha: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
});

/** Cria a conta com o e-mail do convite e já aceita o convite. */
export async function cadastrarPorConvite(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const dados = esquemaCadastro.safeParse({
    token: form.get("token"),
    nome: form.get("nome"),
    senha: form.get("senha"),
  });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const convite = await lerConvite(dados.data.token);
  if (!convite) return { erro: "Este convite não vale mais. Peça um novo para quem te convidou." };

  const { data, error } = await auth.signUp.email({
    email: convite.email,
    name: dados.data.nome,
    password: dados.data.senha,
  });
  if (error) {
    if (parecemContaExistente(error)) return { erro: "Já existe uma conta com este e-mail. Use “Já tenho conta”.", jaExiste: true };
    return { erro: mensagemDeErro(error, "Não foi possível criar a conta. Tente de novo.") };
  }

  const usuario = data?.user;
  if (!usuario) return { erro: "Conta criada. Entre com seu e-mail e senha para aceitar o convite." };

  try {
    await aceitarConvite({ id: usuario.id, email: usuario.email, nome: usuario.name }, dados.data.token);
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
  redirect("/inicio");
}

const esquemaLoginConvite = z.object({ token: z.string().min(10), senha: z.string().min(1, "Digite a senha.") });

/** Quem já tem conta entra com a senha e aceita o convite. */
export async function entrarPorConvite(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const dados = esquemaLoginConvite.safeParse({ token: form.get("token"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const convite = await lerConvite(dados.data.token);
  if (!convite) return { erro: "Este convite não vale mais. Peça um novo para quem te convidou." };

  const { data, error } = await auth.signIn.email({ email: convite.email, password: dados.data.senha });
  if (error || !data?.user) return { erro: mensagemDeErro(error, "Não foi possível entrar. Tente de novo.") };

  try {
    await aceitarConvite({ id: data.user.id, email: data.user.email, nome: data.user.name }, dados.data.token);
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
  redirect("/inicio");
}

/** Quem já está logado (por exemplo, voltando do Google) aceita com um clique. */
export async function aceitarLogado(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await obterUsuario();
  if (!usuario) return { erro: "Sua sessão expirou. Entre de novo." };
  try {
    await aceitarConvite(usuario, String(form.get("token") ?? ""));
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
  redirect("/inicio");
}

// ---------- Primeiro acesso dos donos ----------

const esquemaDono = z.object({
  email: z.string().email("Digite um e-mail válido."),
  nome: z.string().trim().min(2, "Digite seu nome."),
  senha: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
});

/** Só e-mails listados em SUPERADMIN_EMAILS podem criar conta sem convite. */
export async function cadastrarDono(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const dados = esquemaDono.safeParse({ email: form.get("email"), nome: form.get("nome"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0].message };
  const email = normalizarEmail(dados.data.email);
  const donos = (process.env.SUPERADMIN_EMAILS ?? "").split(",").map(normalizarEmail).filter(Boolean);
  if (!donos.includes(email)) return { erro: "Este acesso é só para os donos da plataforma. Use o link do seu convite." };

  const { error } = await auth.signUp.email({ email, name: dados.data.nome, password: dados.data.senha });
  if (error) {
    if (parecemContaExistente(error)) return { erro: "Você já tem conta. Entre pela tela de entrada." };
    return { erro: mensagemDeErro(error, "Não foi possível criar a conta.") };
  }
  redirect("/admin");
}
