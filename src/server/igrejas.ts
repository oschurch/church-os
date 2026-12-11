import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { convites, equipe, igrejas, pessoas, tiposEncontro } from "./db/schema";
import type { ContextoIgreja, Usuario } from "./contexto";
import { criarCargosPadrao } from "./cargos";

/** Igrejas em que o usuário está na equipe, com o papel. */
export async function igrejasDoUsuario(usuarioId: string) {
  return db
    .select({ id: igrejas.id, nome: igrejas.nome, cidade: igrejas.cidade, papel: equipe.papel })
    .from(equipe)
    .innerJoin(igrejas, eq(igrejas.id, equipe.igrejaId))
    .where(eq(equipe.usuarioId, usuarioId))
    .orderBy(asc(igrejas.criadoEm));
}

/** Papel do usuário numa igreja, ou null se ele não for da equipe. */
export async function papelNaIgreja(usuarioId: string, igrejaId: string) {
  const [linha] = await db
    .select({ papel: equipe.papel })
    .from(equipe)
    .where(and(eq(equipe.usuarioId, usuarioId), eq(equipe.igrejaId, igrejaId)))
    .limit(1);
  return linha?.papel ?? null;
}

export async function dadosDaIgreja(ctx: ContextoIgreja) {
  const [igreja] = await db.select().from(igrejas).where(eq(igrejas.id, ctx.igrejaId)).limit(1);
  const [contagem] = await db
    .select({
      total: sql<number>`count(*)::int`,
      membros: sql<number>`count(*) filter (where ${pessoas.situacao} = 'membro')::int`,
      frequentadores: sql<number>`count(*) filter (where ${pessoas.situacao} = 'frequentador')::int`,
      visitantes: sql<number>`count(*) filter (where ${pessoas.situacao} = 'visitante')::int`,
    })
    .from(pessoas)
    .where(and(eq(pessoas.igrejaId, ctx.igrejaId), eq(pessoas.ativo, true)));
  const [culto] = await db
    .select()
    .from(tiposEncontro)
    .where(and(eq(tiposEncontro.igrejaId, ctx.igrejaId), eq(tiposEncontro.ativo, true)))
    .orderBy(asc(tiposEncontro.criadoEm))
    .limit(1);
  return { igreja, contagem, culto };
}

/**
 * Cria uma igreja (feito pelos donos da plataforma) já com o culto de domingo.
 * Quem cria NÃO entra na equipe: o pastor entra pelo convite.
 */
export async function criarIgreja(
  dono: Usuario,
  dados: { nome: string; cidade?: string; horarioDomingo?: string },
) {
  return db.transaction(async (tx) => {
    const [igreja] = await tx
      .insert(igrejas)
      .values({ nome: dados.nome.trim(), cidade: dados.cidade?.trim() || null, criadaPor: dono.id })
      .returning();
    await tx.insert(tiposEncontro).values({
      igrejaId: igreja.id,
      nome: "Culto de domingo",
      diaSemana: 0,
      horario: dados.horarioDomingo || "18:00",
    });
    await criarCargosPadrao(tx, igreja.id);
    return igreja;
  });
}

/** Lista para o painel dos donos. */
export async function listarIgrejasParaDonos() {
  return db
    .select({
      id: igrejas.id,
      nome: igrejas.nome,
      cidade: igrejas.cidade,
      criadoEm: igrejas.criadoEm,
      equipe: sql<number>`(select count(*)::int from ${equipe} where ${equipe.igrejaId} = ${igrejas.id})`,
      convitesPendentes: sql<number>`(select count(*)::int from ${convites} where ${convites.igrejaId} = ${igrejas.id} and ${convites.aceitoEm} is null and ${convites.revogadoEm} is null and ${convites.expiraEm} > now())`,
    })
    .from(igrejas)
    .orderBy(asc(igrejas.criadoEm));
}
