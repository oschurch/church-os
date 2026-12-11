import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, type Transacao } from "./db";
import { cargos, contatos, familias, historicoSituacao, importacoes, pessoaCargos, pessoas } from "./db/schema";
import { ErroDeNegocio, type ContextoIgreja } from "./contexto";
import { definirCargosDaPessoa, resolverCargos } from "./cargos";
import { carregarHistorico, historicoDaPessoa } from "./historico";
import type { RegistroPessoa, Situacao } from "./importacao";
import { exigir, pode } from "./permissoes";
import { formatarAniversario, formatarWhatsapp, nomeProprio, normalizarWhatsapp, semAcento } from "./texto";

type Executor = typeof db | Transacao;

export type FiltroPessoas = "todos" | Situacao | "sem_whatsapp" | "inativos" | `cargo:${string}`;

// ---------- Famílias ----------

export async function obterOuCriarFamilia(exec: Executor, igrejaId: string, nome: string | null | undefined): Promise<string | null> {
  const limpo = nome?.trim();
  if (!limpo) return null;
  const existentes = await exec.select({ id: familias.id, nome: familias.nome }).from(familias).where(eq(familias.igrejaId, igrejaId));
  const achada = existentes.find((f) => semAcento(f.nome) === semAcento(limpo));
  if (achada) return achada.id;
  const [nova] = await exec.insert(familias).values({ igrejaId, nome: limpo }).returning({ id: familias.id });
  return nova.id;
}

export async function listarFamilias(ctx: ContextoIgreja) {
  return db.select({ id: familias.id, nome: familias.nome }).from(familias).where(eq(familias.igrejaId, ctx.igrejaId)).orderBy(asc(familias.nome));
}

// ---------- Listar ----------

export async function listarPessoas(ctx: ContextoIgreja, { busca = "", filtro = "todos" as FiltroPessoas } = {}) {
  exigir(ctx, "ver_pessoas");
  const condicoes = [eq(pessoas.igrejaId, ctx.igrejaId), eq(pessoas.ativo, filtro !== "inativos")];
  if (filtro === "membro" || filtro === "frequentador" || filtro === "visitante") condicoes.push(eq(pessoas.situacao, filtro));
  if (filtro === "sem_whatsapp") condicoes.push(sql`${pessoas.whatsapp} is null`);
  if (filtro.startsWith("cargo:")) {
    const cargoId = filtro.slice(6);
    condicoes.push(sql`exists (select 1 from ${pessoaCargos} pc where pc.pessoa_id = ${pessoas.id} and pc.cargo_id = ${cargoId})`);
  }
  const termo = busca.trim();
  if (termo) {
    const like = `%${termo}%`;
    condicoes.push(
      or(
        sql`unaccent_simples(${pessoas.nome}) ilike unaccent_simples(${like})`,
        sql`unaccent_simples(coalesce(${pessoas.apelido}, '')) ilike unaccent_simples(${like})`,
        sql`unaccent_simples(coalesce(${familias.nome}, '')) ilike unaccent_simples(${like})`,
        ilike(pessoas.whatsapp, `%${termo.replace(/\D/g, "") || "§"}%`),
      )!,
    );
  }

  const linhas = await db
    .select({
      id: pessoas.id,
      nome: pessoas.nome,
      apelido: pessoas.apelido,
      whatsapp: pessoas.whatsapp,
      situacao: pessoas.situacao,
      parentesco: pessoas.parentesco,
      aniversarioDia: pessoas.aniversarioDia,
      aniversarioMes: pessoas.aniversarioMes,
      criadoEm: pessoas.criadoEm,
      familia: familias.nome,
      cargos: sql<string[]>`coalesce((select array_agg(c.nome order by c.ordem) from ${pessoaCargos} pc join ${cargos} c on c.id = pc.cargo_id where pc.pessoa_id = ${pessoas.id}), '{}')`,
    })
    .from(pessoas)
    .leftJoin(familias, eq(familias.id, pessoas.familiaId))
    .where(and(...condicoes))
    .orderBy(asc(pessoas.nome));

  const historico = await carregarHistorico(ctx.igrejaId, 6);
  return linhas.map((p) => ({
    ...p,
    whatsappFormatado: formatarWhatsapp(p.whatsapp),
    aniversario: formatarAniversario(p.aniversarioDia, p.aniversarioMes),
    ultimas: historicoDaPessoa(p, historico).map((h) => h.veio),
  }));
}

export async function contarPessoas(ctx: ContextoIgreja) {
  const [c] = await db
    .select({
      total: sql<number>`count(*)::int`,
      membros: sql<number>`count(*) filter (where ${pessoas.situacao} = 'membro')::int`,
      frequentadores: sql<number>`count(*) filter (where ${pessoas.situacao} = 'frequentador')::int`,
      visitantes: sql<number>`count(*) filter (where ${pessoas.situacao} = 'visitante')::int`,
      semWhatsapp: sql<number>`count(*) filter (where ${pessoas.whatsapp} is null)::int`,
    })
    .from(pessoas)
    .where(and(eq(pessoas.igrejaId, ctx.igrejaId), eq(pessoas.ativo, true)));
  return c;
}

// ---------- Ficha ----------

export async function obterPessoa(ctx: ContextoIgreja, id: string) {
  exigir(ctx, "ver_pessoas");
  const [p] = await db
    .select({ pessoa: pessoas, familia: familias })
    .from(pessoas)
    .leftJoin(familias, eq(familias.id, pessoas.familiaId))
    .where(and(eq(pessoas.id, id), eq(pessoas.igrejaId, ctx.igrejaId)))
    .limit(1);
  if (!p) throw new ErroDeNegocio("Pessoa não encontrada.", "nao_encontrado");

  const [daFamilia, seusCargos, historico, ultimosContatos] = await Promise.all([
    p.pessoa.familiaId
      ? db
          .select({ id: pessoas.id, nome: pessoas.nome, parentesco: pessoas.parentesco, situacao: pessoas.situacao })
          .from(pessoas)
          .where(and(eq(pessoas.familiaId, p.pessoa.familiaId), eq(pessoas.igrejaId, ctx.igrejaId), eq(pessoas.ativo, true)))
          .orderBy(asc(pessoas.nome))
      : Promise.resolve([]),
    db
      .select({ id: cargos.id, nome: cargos.nome })
      .from(pessoaCargos)
      .innerJoin(cargos, eq(cargos.id, pessoaCargos.cargoId))
      .where(eq(pessoaCargos.pessoaId, id))
      .orderBy(asc(cargos.ordem)),
    carregarHistorico(ctx.igrejaId, 12),
    db.select({ feitoEm: contatos.feitoEm }).from(contatos).where(and(eq(contatos.pessoaId, id), eq(contatos.igrejaId, ctx.igrejaId))).orderBy(desc(contatos.feitoEm)).limit(3),
  ]);

  return {
    ...p.pessoa,
    whatsappFormatado: formatarWhatsapp(p.pessoa.whatsapp),
    aniversario: formatarAniversario(p.pessoa.aniversarioDia, p.pessoa.aniversarioMes),
    familia: p.familia,
    daFamilia: daFamilia.filter((f) => f.id !== id),
    cargos: seusCargos,
    historico: historicoDaPessoa(p.pessoa, historico),
    ultimosContatos,
  };
}

// ---------- Criar e editar ----------

export type DadosPessoa = {
  nome: string;
  apelido?: string | null;
  whatsapp?: string | null;
  aniversario?: { dia: number; mes: number; ano: number | null } | null;
  situacao?: Situacao;
  familia?: string | null;
  parentesco?: string | null;
  membroDesde?: string | null;
  observacao?: string | null;
  veioCom?: string | null;
  cargoIds?: string[];
};

function valoresBasicos(dados: DadosPessoa) {
  const nome = nomeProprio(dados.nome ?? "");
  if (nome.length < 2) throw new ErroDeNegocio("Digite o nome.", "dados_invalidos");
  const whatsapp = dados.whatsapp ? normalizarWhatsapp(dados.whatsapp) : null;
  if (dados.whatsapp && !whatsapp) throw new ErroDeNegocio("WhatsApp não reconhecido. Use DDD + número.", "dados_invalidos");
  return {
    nome,
    apelido: dados.apelido?.trim() || null,
    whatsapp,
    aniversarioDia: dados.aniversario?.dia ?? null,
    aniversarioMes: dados.aniversario?.mes ?? null,
    aniversarioAno: dados.aniversario?.ano ?? null,
    parentesco: dados.parentesco?.trim() || null,
    membroDesde: dados.membroDesde?.trim() || null,
    observacao: dados.observacao?.trim() || null,
    veioCom: dados.veioCom?.trim() || null,
  };
}

export async function criarPessoa(ctx: ContextoIgreja, dados: DadosPessoa) {
  exigir(ctx, "editar_pessoas");
  const situacao = pode(ctx.papel, "mudar_situacao") ? (dados.situacao ?? "frequentador") : (dados.situacao === "visitante" ? "visitante" : "frequentador");
  return db.transaction(async (tx) => {
    const familiaId = await obterOuCriarFamilia(tx, ctx.igrejaId, dados.familia);
    const [nova] = await tx
      .insert(pessoas)
      .values({ igrejaId: ctx.igrejaId, familiaId, situacao, ...valoresBasicos(dados) })
      .returning({ id: pessoas.id });
    await tx.insert(historicoSituacao).values({ igrejaId: ctx.igrejaId, pessoaId: nova.id, de: null, para: situacao, mudadoPor: ctx.usuario.id });
    if (dados.cargoIds?.length && pode(ctx.papel, "mudar_situacao")) await definirCargosDaPessoa(tx, ctx.igrejaId, nova.id, dados.cargoIds);
    return nova;
  });
}

export async function atualizarPessoa(ctx: ContextoIgreja, id: string, dados: DadosPessoa) {
  exigir(ctx, "editar_pessoas");
  return db.transaction(async (tx) => {
    const [atual] = await tx.select().from(pessoas).where(and(eq(pessoas.id, id), eq(pessoas.igrejaId, ctx.igrejaId))).limit(1);
    if (!atual) throw new ErroDeNegocio("Pessoa não encontrada.", "nao_encontrado");
    const familiaId = dados.familia === undefined ? atual.familiaId : await obterOuCriarFamilia(tx, ctx.igrejaId, dados.familia);
    const mudancas: Partial<typeof pessoas.$inferInsert> = { ...valoresBasicos(dados), familiaId };
    if (dados.situacao && dados.situacao !== atual.situacao && pode(ctx.papel, "mudar_situacao")) {
      mudancas.situacao = dados.situacao;
      await tx.insert(historicoSituacao).values({ igrejaId: ctx.igrejaId, pessoaId: id, de: atual.situacao, para: dados.situacao, mudadoPor: ctx.usuario.id });
    }
    await tx.update(pessoas).set(mudancas).where(eq(pessoas.id, id));
    if (dados.cargoIds && pode(ctx.papel, "mudar_situacao")) await definirCargosDaPessoa(tx, ctx.igrejaId, id, dados.cargoIds);
  });
}

/** Sai da chamada e das listas, mas fica no histórico. */
export async function definirAtivo(ctx: ContextoIgreja, id: string, ativo: boolean) {
  exigir(ctx, "mudar_situacao");
  await db.update(pessoas).set({ ativo }).where(and(eq(pessoas.id, id), eq(pessoas.igrejaId, ctx.igrejaId)));
}

// ---------- Importar ----------

export type ResultadoImportacao = { importadas: number; puladas: { linha: number; nome: string; motivo: string }[] };

/**
 * Importa pessoas numa igreja. Usado pela tela (com contexto) e pelo script de membros (sem sessão).
 * Duplicado (mesmo nome sem acento, ou mesmo WhatsApp) é pulado, nunca sobrescrito.
 */
export async function importarRegistros(
  igrejaId: string,
  feitoPor: string,
  registros: RegistroPessoa[],
  opcoes: { situacaoPadrao: Situacao; origem: string; arquivoNome?: string | null; atribuirCargos: boolean },
): Promise<ResultadoImportacao> {
  return db.transaction(async (tx) => {
    const existentes = await tx.select({ nome: pessoas.nome, whatsapp: pessoas.whatsapp }).from(pessoas).where(eq(pessoas.igrejaId, igrejaId));
    const nomes = new Set(existentes.map((e) => semAcento(e.nome)));
    const telefones = new Set(existentes.map((e) => e.whatsapp).filter(Boolean));
    const mapaCargos = opcoes.atribuirCargos ? await resolverCargos(tx, igrejaId, registros.flatMap((r) => r.cargos)) : new Map<string, string>();
    const cacheFamilias = new Map<string, string | null>();
    const puladas: ResultadoImportacao["puladas"] = [];
    let importadas = 0;

    for (const r of registros) {
      if (nomes.has(semAcento(r.nome))) {
        puladas.push({ linha: r.linha, nome: r.nome, motivo: "Já existe alguém com esse nome." });
        continue;
      }
      if (r.whatsapp && telefones.has(r.whatsapp)) {
        puladas.push({ linha: r.linha, nome: r.nome, motivo: "Já existe alguém com esse WhatsApp." });
        continue;
      }
      const chaveFamilia = r.familia ? semAcento(r.familia) : "";
      let familiaId: string | null = null;
      if (chaveFamilia) {
        if (!cacheFamilias.has(chaveFamilia)) cacheFamilias.set(chaveFamilia, await obterOuCriarFamilia(tx, igrejaId, r.familia));
        familiaId = cacheFamilias.get(chaveFamilia) ?? null;
      }
      const situacao = r.situacao ?? opcoes.situacaoPadrao;
      const [nova] = await tx
        .insert(pessoas)
        .values({
          igrejaId,
          familiaId,
          situacao,
          nome: r.nome,
          apelido: r.apelido,
          whatsapp: r.whatsapp,
          aniversarioDia: r.aniversario?.dia ?? null,
          aniversarioMes: r.aniversario?.mes ?? null,
          aniversarioAno: r.aniversario?.ano ?? null,
          parentesco: r.parentesco,
          membroDesde: r.membroDesde,
          observacao: r.observacao,
        })
        .returning({ id: pessoas.id });
      await tx.insert(historicoSituacao).values({ igrejaId, pessoaId: nova.id, de: null, para: situacao, mudadoPor: feitoPor });
      const ids = r.cargos.map((c) => mapaCargos.get(semAcento(c))).filter((x): x is string => !!x);
      if (ids.length) await tx.insert(pessoaCargos).values(ids.map((cargoId) => ({ pessoaId: nova.id, cargoId, igrejaId }))).onConflictDoNothing();
      nomes.add(semAcento(r.nome));
      if (r.whatsapp) telefones.add(r.whatsapp);
      importadas++;
    }

    await tx.insert(importacoes).values({
      igrejaId,
      origem: opcoes.origem,
      arquivoNome: opcoes.arquivoNome ?? null,
      total: registros.length,
      importadas,
      comProblema: puladas.length,
      feitaPor: feitoPor,
    });
    return { importadas, puladas };
  });
}

export async function importarPessoas(ctx: ContextoIgreja, registros: RegistroPessoa[], opcoes: { situacaoPadrao: Situacao; origem: string; arquivoNome?: string | null }) {
  exigir(ctx, "importar_pessoas");
  const situacaoPadrao = pode(ctx.papel, "mudar_situacao") ? opcoes.situacaoPadrao : "frequentador";
  return importarRegistros(ctx.igrejaId, ctx.usuario.id, registros, { ...opcoes, situacaoPadrao, atribuirCargos: pode(ctx.papel, "mudar_situacao") });
}

/** Nomes já cadastrados (sem acento), para a prévia da importação avisar duplicados. */
export async function chavesExistentes(ctx: ContextoIgreja) {
  const linhas = await db.select({ nome: pessoas.nome, whatsapp: pessoas.whatsapp }).from(pessoas).where(eq(pessoas.igrejaId, ctx.igrejaId));
  return { nomes: new Set(linhas.map((l) => semAcento(l.nome))), telefones: new Set(linhas.map((l) => l.whatsapp).filter(Boolean) as string[]) };
}

// ---------- Exportar ----------

export async function exportarPessoas(ctx: ContextoIgreja) {
  exigir(ctx, "exportar_pessoas");
  const lista = await listarPessoas(ctx);
  const [extras] = await Promise.all([
    db
      .select({ id: pessoas.id, membroDesde: pessoas.membroDesde, observacao: pessoas.observacao, ano: pessoas.aniversarioAno })
      .from(pessoas)
      .where(and(eq(pessoas.igrejaId, ctx.igrejaId), inArray(pessoas.id, lista.length ? lista.map((p) => p.id) : ["00000000-0000-0000-0000-000000000000"]))),
  ]);
  const porId = new Map(extras.map((e) => [e.id, e]));
  const cabecalho = ["nome", "apelido", "whatsapp", "aniversario", "situacao", "familia", "parentesco", "cargos", "membro_desde", "observacao"];
  const linhas = lista.map((p) => {
    const e = porId.get(p.id);
    const aniv = p.aniversario ? (e?.ano ? `${p.aniversario}/${e.ano}` : p.aniversario) : "";
    return [p.nome, p.apelido ?? "", p.whatsappFormatado, aniv, p.situacao, p.familia ?? "", p.parentesco ?? "", p.cargos.join(", "), e?.membroDesde ?? "", e?.observacao ?? ""];
  });
  return [cabecalho, ...linhas];
}
