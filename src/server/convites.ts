import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "./db";
import { convites, equipe, igrejas } from "./db/schema";
import { ErroDeNegocio, type ContextoIgreja, type Usuario } from "./contexto";
import { pode, type Papel } from "./permissoes";
import { gerarToken, hashToken, normalizarEmail } from "./seguranca/token";

const VALIDADE_DIAS = 7;

type NovoConvite = { igrejaId: string; email: string; papel: Papel; criadoPor: string };

async function inserirConvite(dados: NovoConvite) {
  const email = normalizarEmail(dados.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErroDeNegocio("E-mail inválido.", "dados_invalidos");
  }
  const { token, hash } = gerarToken();
  const expiraEm = new Date(Date.now() + VALIDADE_DIAS * 24 * 60 * 60 * 1000);
  const [convite] = await db
    .insert(convites)
    .values({ ...dados, email, tokenHash: hash, expiraEm })
    .returning({ id: convites.id, email: convites.email, papel: convites.papel, expiraEm: convites.expiraEm });
  // O token só existe aqui: quem chamou monta o link e mostra uma única vez.
  return { ...convite, token };
}

/** Donos da plataforma convidam o pastor de uma igreja. */
export async function convidarPastor(dono: Usuario, igrejaId: string, email: string) {
  return inserirConvite({ igrejaId, email, papel: "pastor", criadoPor: dono.id });
}

/** O pastor convida alguém para a equipe da igreja dele. */
export async function convidarParaEquipe(ctx: ContextoIgreja, email: string, papel: Papel) {
  if (!pode(ctx.papel, "gerenciar_equipe")) throw new ErroDeNegocio("Só o pastor pode convidar.", "sem_permissao");
  return inserirConvite({ igrejaId: ctx.igrejaId, email, papel, criadoPor: ctx.usuario.id });
}

/** Lê um convite pelo token (sem aceitar). Retorna null se não existe, expirou, foi revogado ou já foi usado. */
export async function lerConvite(token: string) {
  const [linha] = await db
    .select({
      id: convites.id,
      email: convites.email,
      papel: convites.papel,
      igrejaId: convites.igrejaId,
      igrejaNome: igrejas.nome,
      expiraEm: convites.expiraEm,
    })
    .from(convites)
    .innerJoin(igrejas, eq(igrejas.id, convites.igrejaId))
    .where(
      and(
        eq(convites.tokenHash, hashToken(token)),
        isNull(convites.aceitoEm),
        isNull(convites.revogadoEm),
        gt(convites.expiraEm, sql`now()`),
      ),
    )
    .limit(1);
  return linha ?? null;
}

/**
 * Aceita o convite: o e-mail da conta precisa ser o mesmo do convite.
 * Coloca o usuário na equipe com o papel do convite. Idempotente para quem já está na equipe.
 */
export async function aceitarConvite(usuario: Usuario, token: string) {
  const convite = await lerConvite(token);
  if (!convite) throw new ErroDeNegocio("Este convite não vale mais. Peça um novo.", "convite_invalido");
  if (normalizarEmail(usuario.email) !== convite.email) {
    throw new ErroDeNegocio(
      `Este convite é para ${convite.email}. Entre com esse e-mail.`,
      "convite_outro_email",
    );
  }
  await db.transaction(async (tx) => {
    await tx
      .insert(equipe)
      .values({ igrejaId: convite.igrejaId, usuarioId: usuario.id, papel: convite.papel })
      .onConflictDoNothing();
    await tx
      .update(convites)
      .set({ aceitoEm: new Date(), aceitoPor: usuario.id })
      .where(eq(convites.id, convite.id));
  });
  return { igrejaId: convite.igrejaId };
}

export async function convitesPendentes(igrejaId: string) {
  return db
    .select({ id: convites.id, email: convites.email, papel: convites.papel, expiraEm: convites.expiraEm })
    .from(convites)
    .where(
      and(
        eq(convites.igrejaId, igrejaId),
        isNull(convites.aceitoEm),
        isNull(convites.revogadoEm),
        gt(convites.expiraEm, sql`now()`),
      ),
    )
    .orderBy(desc(convites.criadoEm));
}

export async function revogarConvite(ctx: ContextoIgreja, conviteId: string) {
  if (!pode(ctx.papel, "gerenciar_equipe")) throw new ErroDeNegocio("Só o pastor pode cancelar convites.", "sem_permissao");
  await db
    .update(convites)
    .set({ revogadoEm: new Date() })
    .where(and(eq(convites.id, conviteId), eq(convites.igrejaId, ctx.igrejaId)));
}
