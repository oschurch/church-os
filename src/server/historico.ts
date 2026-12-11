import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { encontros, presencas, tiposEncontro } from "./db/schema";

export type EncontroResumo = { id: string; data: string };

/**
 * Carrega os últimos encontros com chamada FECHADA (que contam falta) e quem esteve em cada um.
 * Encontros "não feitos" ou ainda abertos não entram: domingo sem chamada não vira falta.
 */
export async function carregarHistorico(igrejaId: string, limite = 12) {
  const lista = await db
    .select({ id: encontros.id, data: encontros.data })
    .from(encontros)
    .innerJoin(tiposEncontro, eq(tiposEncontro.id, encontros.tipoId))
    .where(and(eq(encontros.igrejaId, igrejaId), eq(encontros.status, "fechada"), eq(tiposEncontro.contaFalta, true)))
    .orderBy(desc(encontros.data))
    .limit(limite);
  const ordenados: EncontroResumo[] = lista.reverse();
  const presentes = new Map<string, Set<string>>();
  if (ordenados.length) {
    const linhas = await db
      .select({ pessoaId: presencas.pessoaId, encontroId: presencas.encontroId })
      .from(presencas)
      .where(inArray(presencas.encontroId, ordenados.map((e) => e.id)));
    for (const l of linhas) {
      if (!presentes.has(l.pessoaId)) presentes.set(l.pessoaId, new Set());
      presentes.get(l.pessoaId)!.add(l.encontroId);
    }
  }
  return { encontros: ordenados, presentes };
}

/**
 * Histórico de uma pessoa: true/false por encontro, só a partir de quando ela foi cadastrada
 * (quem entrou ontem não tem "faltas" de antes).
 */
export function historicoDaPessoa(
  pessoa: { id: string; criadoEm: Date },
  dados: { encontros: EncontroResumo[]; presentes: Map<string, Set<string>> },
): { data: string; veio: boolean }[] {
  const desde = pessoa.criadoEm.toISOString().slice(0, 10);
  const meus = dados.presentes.get(pessoa.id);
  return dados.encontros
    .filter((e) => e.data >= desde || meus?.has(e.id))
    .map((e) => ({ data: e.data, veio: !!meus?.has(e.id) }));
}
