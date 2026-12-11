import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { contatos, encontros, familias, igrejas, pessoas, presencas, tiposEncontro } from "./db/schema";
import { ErroDeNegocio, type ContextoIgreja } from "./contexto";
import { carregarHistorico, historicoDaPessoa } from "./historico";
import { exigir } from "./permissoes";
import { leituraDaFamilia, nivelDeFalta, sequenciaDeFaltas, tinhaHabito, type LeituraFamilia, type NivelFalta } from "./regras/frequencia";
import { formatarWhatsapp, hojeNoFuso, somarDias } from "./texto";

export type PessoaFalta = {
  id: string;
  nome: string;
  apelido: string | null;
  whatsapp: string | null;
  whatsappFormatado: string;
  situacao: "visitante" | "frequentador" | "membro";
};

export type CartaoFalta = {
  chave: string;
  pessoa: PessoaFalta;
  /** Quando a família toda faltou, o cartão é da família: lista todos aqui. */
  familiaToda: PessoaFalta[] | null;
  familiaNome: string | null;
  nivel: NivelFalta;
  sequencia: number;
  ultimaVez: string | null;
  leitura: LeituraFamilia;
  quemDaFamiliaVeio: string[];
  ultimos: boolean[];
  jaFalei: boolean;
};

/**
 * Quem não veio no último encontro com chamada fechada, só entre quem tinha o hábito de vir,
 * com a leitura da família. Família toda faltando vira um cartão só.
 */
export async function quemNaoVeio(ctx: ContextoIgreja) {
  exigir(ctx, "ver_faltas");
  const historico = await carregarHistorico(ctx.igrejaId, 12);
  const ultimo = historico.encontros.at(-1) ?? null;
  if (!ultimo) return { ultimo: null, cartoes: [] as CartaoFalta[], visitantesQueNaoVoltaram: [] };

  const lista = await db
    .select({
      id: pessoas.id,
      nome: pessoas.nome,
      apelido: pessoas.apelido,
      whatsapp: pessoas.whatsapp,
      situacao: pessoas.situacao,
      familiaId: pessoas.familiaId,
      familiaNome: familias.nome,
      criadoEm: pessoas.criadoEm,
      veioCom: pessoas.veioCom,
    })
    .from(pessoas)
    .leftJoin(familias, eq(familias.id, pessoas.familiaId))
    .where(and(eq(pessoas.igrejaId, ctx.igrejaId), eq(pessoas.ativo, true)))
    .orderBy(asc(pessoas.nome));

  const contatosRecentes = await db
    .select({ pessoaId: contatos.pessoaId })
    .from(contatos)
    .where(and(eq(contatos.igrejaId, ctx.igrejaId), gte(contatos.feitoEm, sql`${ultimo.data}::date`)));
  const falados = new Set(contatosRecentes.map((c) => c.pessoaId));

  const comHistorico = lista.map((p) => ({ ...p, h: historicoDaPessoa(p, historico).map((x) => x.veio) }));
  const porFamilia = new Map<string, typeof comHistorico>();
  comHistorico.forEach((p) => {
    if (!p.familiaId) return;
    if (!porFamilia.has(p.familiaId)) porFamilia.set(p.familiaId, []);
    porFamilia.get(p.familiaId)!.push(p);
  });

  const enxuta = (p: (typeof comHistorico)[number]): PessoaFalta => ({
    id: p.id,
    nome: p.nome,
    apelido: p.apelido,
    whatsapp: p.whatsapp,
    whatsappFormatado: formatarWhatsapp(p.whatsapp),
    situacao: p.situacao,
  });

  const cartoes: CartaoFalta[] = [];
  const familiasJaEmCartao = new Set<string>();
  for (const p of comHistorico) {
    if (!tinhaHabito(p.h, p.situacao)) continue;
    const nivel = nivelDeFalta(p.h);
    if (!nivel) continue;
    const outros = (p.familiaId ? porFamilia.get(p.familiaId)! : []).filter((o) => o.id !== p.id && o.situacao !== "visitante");
    const leitura = leituraDaFamilia(outros.map((o) => ({ historico: o.h, situacao: o.situacao })));
    const sequencia = sequenciaDeFaltas(p.h);
    const ultimaPresenca = historicoDaPessoa(p, historico).filter((x) => x.veio).at(-1)?.data ?? null;

    if (leitura === "familia_toda" && p.familiaId) {
      if (familiasJaEmCartao.has(p.familiaId)) continue;
      familiasJaEmCartao.add(p.familiaId);
      const membros = [p, ...outros.filter((o) => tinhaHabito(o.h, o.situacao))];
      const responsavel = membros.find((m) => m.whatsapp) ?? p;
      cartoes.push({
        chave: `familia:${p.familiaId}`,
        pessoa: enxuta(responsavel),
        familiaToda: membros.map(enxuta),
        familiaNome: p.familiaNome,
        nivel,
        sequencia,
        ultimaVez: ultimaPresenca,
        leitura,
        quemDaFamiliaVeio: [],
        ultimos: p.h.slice(-6),
        jaFalei: membros.some((m) => falados.has(m.id)),
      });
      continue;
    }

    cartoes.push({
      chave: p.id,
      pessoa: enxuta(p),
      familiaToda: null,
      familiaNome: p.familiaNome,
      nivel,
      sequencia,
      ultimaVez: ultimaPresenca,
      leitura,
      quemDaFamiliaVeio: outros.filter((o) => o.h.at(-1)).map((o) => o.apelido || o.nome.split(" ")[0]),
      ultimos: p.h.slice(-6),
      jaFalei: falados.has(p.id),
    });
  }
  cartoes.sort((a, b) => b.sequencia - a.sequencia || a.pessoa.nome.localeCompare(b.pessoa.nome, "pt"));

  // Visitante que veio e não voltou nos 2 últimos domingos (nas últimas 8 semanas)
  const desde = somarDias(ultimo.data, -56);
  const visitantesQueNaoVoltaram = comHistorico
    .filter((p) => p.situacao === "visitante")
    .map((p) => {
      const h = historicoDaPessoa(p, historico);
      const ultimaVisita = h.filter((x) => x.veio).at(-1)?.data ?? null;
      return { ...enxuta(p), veioCom: p.veioCom, ultimaVisita, ultimos: h.slice(-2).map((x) => x.veio), jaFalei: falados.has(p.id) };
    })
    .filter((v) => v.ultimaVisita && v.ultimaVisita >= desde && v.ultimaVisita < ultimo.data && !v.ultimos.some(Boolean));

  return { ultimo, cartoes, visitantesQueNaoVoltaram };
}

/** "Já falei": registra o contato (ou desfaz o registrado depois do último domingo). */
export async function registrarContato(ctx: ContextoIgreja, pessoaIds: string[], feito: boolean) {
  exigir(ctx, "registrar_contato");
  if (!pessoaIds.length) return;
  const validos = await db.select({ id: pessoas.id }).from(pessoas).where(and(eq(pessoas.igrejaId, ctx.igrejaId), inArray(pessoas.id, pessoaIds)));
  if (!validos.length) throw new ErroDeNegocio("Pessoa não encontrada.", "nao_encontrado");
  const ids = validos.map((v) => v.id);
  if (feito) {
    await db.insert(contatos).values(ids.map((pessoaId) => ({ igrejaId: ctx.igrejaId, pessoaId, feitoPor: ctx.usuario.id })));
  } else {
    const historico = await carregarHistorico(ctx.igrejaId, 1);
    const desde = historico.encontros.at(-1)?.data ?? "1970-01-01";
    await db
      .delete(contatos)
      .where(and(eq(contatos.igrejaId, ctx.igrejaId), inArray(contatos.pessoaId, ids), gte(contatos.feitoEm, sql`${desde}::date`)));
  }
}

/** Números do Início: último domingo, série das últimas semanas e aniversários. */
export async function resumoDoInicio(ctx: ContextoIgreja) {
  const historico = await carregarHistorico(ctx.igrejaId, 12);
  const serie = historico.encontros.map((e) => ({
    data: e.data,
    presentes: [...historico.presentes.values()].filter((s) => s.has(e.id)).length,
  }));
  const ultimo = historico.encontros.at(-1) ?? null;
  let visitantesNoUltimo = 0;
  if (ultimo) {
    const [v] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(presencas)
      .innerJoin(pessoas, eq(pessoas.id, presencas.pessoaId))
      .where(and(eq(presencas.encontroId, ultimo.id), eq(pessoas.situacao, "visitante")));
    visitantesNoUltimo = v?.n ?? 0;
  }

  const [igreja] = await db.select({ fuso: igrejas.fuso }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId)).limit(1);
  const hoje = hojeNoFuso(igreja?.fuso ?? "America/Sao_Paulo");
  const proximos7 = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i));
  const chaves = proximos7.map((d) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`);
  const aniversariantes = await db
    .select({
      id: pessoas.id,
      nome: pessoas.nome,
      apelido: pessoas.apelido,
      whatsapp: pessoas.whatsapp,
      dia: pessoas.aniversarioDia,
      mes: pessoas.aniversarioMes,
    })
    .from(pessoas)
    .where(
      and(
        eq(pessoas.igrejaId, ctx.igrejaId),
        eq(pessoas.ativo, true),
        sql`(${pessoas.aniversarioDia}::text || '/' || ${pessoas.aniversarioMes}::text) in ${chaves}`,
      ),
    );
  aniversariantes.sort((a, b) => chaves.indexOf(`${a.dia}/${a.mes}`) - chaves.indexOf(`${b.dia}/${b.mes}`));

  // Chamada aberta de agora (se houver) e status da próxima
  const [aberta] = await db
    .select({ id: encontros.id, data: encontros.data })
    .from(encontros)
    .innerJoin(tiposEncontro, eq(tiposEncontro.id, encontros.tipoId))
    .where(and(eq(encontros.igrejaId, ctx.igrejaId), eq(encontros.status, "aberta")))
    .orderBy(desc(encontros.data))
    .limit(1);

  return {
    ultimo,
    presentesNoUltimo: serie.at(-1)?.presentes ?? 0,
    visitantesNoUltimo,
    serie,
    media: serie.length > 1 ? Math.round(serie.slice(0, -1).reduce((s, x) => s + x.presentes, 0) / (serie.length - 1)) : null,
    aniversariantes: aniversariantes.map((a) => ({ ...a, whatsappFormatado: formatarWhatsapp(a.whatsapp) })),
    chamadaAberta: aberta ?? null,
  };
}
