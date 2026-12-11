"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { COOKIE_IGREJA, exigirDono, exigirIgreja } from "@/lib/auth/sessao";
import { convidarParaEquipe, convidarPastor, revogarConvite } from "@/server/convites";
import { criarIgreja, igrejasDoUsuario } from "@/server/igrejas";
import { alternarCargo, criarCargo } from "@/server/cargos";
import { gerarLinkChamada, revogarLinkChamada } from "@/server/encontros";
import { ErroDeNegocio } from "@/server/contexto";
import { PAPEIS } from "@/server/permissoes";

export type EstadoConvite = { erro?: string; link?: string; email?: string; igreja?: string } | null;

async function urlBase() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const esquemaConvite = z.object({
  email: z.string().trim().email("Digite um e-mail válido."),
  papel: z.enum(PAPEIS),
});

/** Pastor convida alguém da equipe. */
export async function convidar(_: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  const { ctx, igreja } = await exigirIgreja();
  const dados = esquemaConvite.safeParse({ email: form.get("email"), papel: form.get("papel") ?? "lider" });
  if (!dados.success) return { erro: dados.error.issues[0].message };
  try {
    const convite = await convidarParaEquipe(ctx, dados.data.email, dados.data.papel);
    revalidatePath("/configuracoes");
    return { link: `${await urlBase()}/convite/${convite.token}`, email: convite.email, igreja: igreja.nome };
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
}

export async function cancelarConvite(form: FormData) {
  const { ctx } = await exigirIgreja();
  await revogarConvite(ctx, String(form.get("id")));
  revalidatePath("/configuracoes");
}

/** Troca a igreja ativa. Só vale se o usuário for da equipe dela. */
export async function trocarIgreja(form: FormData) {
  const { ctx } = await exigirIgreja();
  const id = String(form.get("igrejaId"));
  const minhas = await igrejasDoUsuario(ctx.usuario.id);
  if (minhas.some((i) => i.id === id)) {
    (await cookies()).set(COOKIE_IGREJA, id, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  revalidatePath("/", "layout");
}

// ---------- Donos da plataforma ----------

const esquemaNovaIgreja = z.object({
  nome: z.string().trim().min(3, "Digite o nome da igreja."),
  cidade: z.string().trim().optional(),
  horario: z.string().regex(/^\d{2}:\d{2}$/, "Horário no formato 18:00."),
  email: z.string().trim().email("Digite o e-mail do pastor."),
});

export async function criarIgrejaEConvidar(_: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  const dono = await exigirDono();
  const dados = esquemaNovaIgreja.safeParse({
    nome: form.get("nome"),
    cidade: form.get("cidade") || undefined,
    horario: form.get("horario") || "18:00",
    email: form.get("email"),
  });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const igreja = await criarIgreja(dono, { nome: dados.data.nome, cidade: dados.data.cidade, horarioDomingo: dados.data.horario });
  const convite = await convidarPastor(dono, igreja.id, dados.data.email);
  revalidatePath("/admin");
  return { link: `${await urlBase()}/convite/${convite.token}`, email: convite.email, igreja: igreja.nome };
}

const esquemaNovoConvitePastor = z.object({ igrejaId: z.string().uuid(), email: z.string().trim().email("Digite um e-mail válido.") });

export async function novoConvitePastor(_: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  const dono = await exigirDono();
  const dados = esquemaNovoConvitePastor.safeParse({ igrejaId: form.get("igrejaId"), email: form.get("email") });
  if (!dados.success) return { erro: dados.error.issues[0].message };
  const convite = await convidarPastor(dono, dados.data.igrejaId, dados.data.email);
  revalidatePath("/admin");
  return { link: `${await urlBase()}/convite/${convite.token}`, email: convite.email };
}

// ---------- Cargos ----------

export async function adicionarCargo(form: FormData) {
  const { ctx } = await exigirIgreja();
  const papel = z.enum(PAPEIS).nullable().catch(null).parse(form.get("papel") || null);
  await criarCargo(ctx, String(form.get("nome") ?? ""), papel);
  revalidatePath("/configuracoes");
}

export async function mudarCargoAtivo(form: FormData) {
  const { ctx } = await exigirIgreja();
  await alternarCargo(ctx, String(form.get("id")), form.get("ativo") === "1");
  revalidatePath("/configuracoes");
}

// ---------- Link da chamada ----------

export type EstadoLink = { link?: string; erro?: string } | null;

export async function novoLinkChamada(): Promise<EstadoLink> {
  const { ctx } = await exigirIgreja();
  try {
    const token = await gerarLinkChamada(ctx);
    revalidatePath("/configuracoes");
    return { link: `${await urlBase()}/c/${token}` };
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
}

export async function desligarLinkChamada() {
  const { ctx } = await exigirIgreja();
  await revogarLinkChamada(ctx);
  revalidatePath("/configuracoes");
}
