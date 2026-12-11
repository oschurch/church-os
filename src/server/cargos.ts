import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, type Transacao } from "./db";
import { cargos, pessoaCargos } from "./db/schema";
import type { ContextoIgreja } from "./contexto";
import { ErroDeNegocio } from "./contexto";
import { CARGOS_PADRAO } from "./cargos-padrao";
import { exigir, type Papel } from "./permissoes";
import { semAcento } from "./texto";

type Executor = typeof db | Transacao;

/** Cria os cargos padrão numa igreja (ignora os que já existem). */
export async function criarCargosPadrao(exec: Executor, igrejaId: string) {
  await exec
    .insert(cargos)
    .values(CARGOS_PADRAO.map((c, i) => ({ igrejaId, nome: c.nome, papelSugerido: c.papel, ordem: i + 1 })))
    .onConflictDoNothing();
}

export async function listarCargos(ctx: ContextoIgreja, { incluirInativos = false } = {}) {
  const linhas = await db
    .select({
      id: cargos.id,
      nome: cargos.nome,
      papelSugerido: cargos.papelSugerido,
      ativo: cargos.ativo,
      ordem: cargos.ordem,
      pessoas: sql<number>`(select count(*)::int from ${pessoaCargos} where ${pessoaCargos.cargoId} = ${cargos.id})`,
    })
    .from(cargos)
    .where(eq(cargos.igrejaId, ctx.igrejaId))
    .orderBy(asc(cargos.ordem), asc(cargos.nome));
  return incluirInativos ? linhas : linhas.filter((c) => c.ativo);
}

export async function criarCargo(ctx: ContextoIgreja, nome: string, papelSugerido: Papel | null) {
  exigir(ctx, "gerenciar_cargos");
  const limpo = nome.trim();
  if (limpo.length < 2) throw new ErroDeNegocio("Digite o nome do cargo.", "dados_invalidos");
  await db
    .insert(cargos)
    .values({ igrejaId: ctx.igrejaId, nome: limpo, papelSugerido, ordem: 200 })
    .onConflictDoUpdate({ target: [cargos.igrejaId, cargos.nome], set: { ativo: true, papelSugerido } });
}

export async function alternarCargo(ctx: ContextoIgreja, cargoId: string, ativo: boolean) {
  exigir(ctx, "gerenciar_cargos");
  await db.update(cargos).set({ ativo }).where(and(eq(cargos.id, cargoId), eq(cargos.igrejaId, ctx.igrejaId)));
}

/**
 * Acha os cargos pelo nome (sem acento, sem maiúsculas). Os que não existem são criados.
 * Usado na importação: "diacono" casa com "Diácono".
 */
export async function resolverCargos(exec: Executor, igrejaId: string, nomes: string[]): Promise<Map<string, string>> {
  const unicos = [...new Set(nomes.map((n) => n.trim()).filter(Boolean))];
  const mapa = new Map<string, string>();
  if (!unicos.length) return mapa;
  const existentes = await exec.select({ id: cargos.id, nome: cargos.nome }).from(cargos).where(eq(cargos.igrejaId, igrejaId));
  const porChave = new Map(existentes.map((c) => [semAcento(c.nome), c.id]));
  for (const nome of unicos) {
    const chave = semAcento(nome);
    let id = porChave.get(chave);
    if (!id) {
      const [novo] = await exec
        .insert(cargos)
        .values({ igrejaId, nome, ordem: 200 })
        .onConflictDoUpdate({ target: [cargos.igrejaId, cargos.nome], set: { ativo: true } })
        .returning({ id: cargos.id });
      id = novo.id;
      porChave.set(chave, id);
    }
    mapa.set(chave, id);
  }
  return mapa;
}

/** Define exatamente quais cargos a pessoa tem. */
export async function definirCargosDaPessoa(exec: Executor, igrejaId: string, pessoaId: string, cargoIds: string[]) {
  const validos = cargoIds.length
    ? (await exec.select({ id: cargos.id }).from(cargos).where(and(eq(cargos.igrejaId, igrejaId), inArray(cargos.id, cargoIds)))).map((c) => c.id)
    : [];
  await exec.delete(pessoaCargos).where(and(eq(pessoaCargos.pessoaId, pessoaId), eq(pessoaCargos.igrejaId, igrejaId)));
  if (validos.length) {
    await exec.insert(pessoaCargos).values(validos.map((cargoId) => ({ pessoaId, cargoId, igrejaId }))).onConflictDoNothing();
  }
}
