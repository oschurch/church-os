import "server-only";
import { and, asc, eq, isNull, lt, sql } from "drizzle-orm";
import { db } from "./db";
import { encontros, familias, historicoSituacao, igrejas, linksChamada, pessoas, presencas, tiposEncontro } from "./db/schema";
import { ErroDeNegocio, type ContextoIgreja } from "./contexto";
import { carregarHistorico, historicoDaPessoa } from "./historico";
import { exigir, pode } from "./permissoes";
import { costumaVir } from "./regras/frequencia";
import { gerarToken, hashToken } from "./seguranca/token";
import { hojeNoFuso, nomeProprio, normalizarWhatsapp, ultimaOcorrencia } from "./texto";

/**
 * Quem está marcando a chamada: um usuário logado (com papel) ou alguém pelo link sem conta.
 * Nos dois casos a igreja vem do servidor (sessão ou token), nunca do navegador.
 */
export type AcessoChamada =
  | { tipo: "usuario"; igrejaId: string; usuarioId: string; podeCorrigir: boolean }
  | { tipo: "link"; igrejaId: string; linkId: string };

export function acessoDoContexto(ctx: ContextoIgreja): AcessoChamada {
  exigir(ctx, "fazer_chamada");
  return { tipo: "usuario", igrejaId: ctx.igrejaId, usuarioId: ctx.usuario.id, podeCorrigir: pode(ctx.papel, "corrigir_chamada") };
}

function quemMarcou(acesso: AcessoChamada) {
  return acesso.tipo === "usuario" ? acesso.usuarioId : `link:${acesso.linkId}`;
}

// ---------- Link da chamada (sem conta) ----------

export async function gerarLinkChamada(ctx: ContextoIgreja) {
  exigir(ctx, "gerenciar_link_chamada");
  const { token, hash } = gerarToken();
  await db.transaction(async (tx) => {
    await tx.update(linksChamada).set({ revogadoEm: new Date() }).where(and(eq(linksChamada.igrejaId, ctx.igrejaId), isNull(linksChamada.revogadoEm)));
    await tx.insert(linksChamada).values({ igrejaId: ctx.igrejaId, tokenHash: hash, criadoPor: ctx.usuario.id });
  });
  return token;
}

export async function revogarLinkChamada(ctx: ContextoIgreja) {
  exigir(ctx, "gerenciar_link_chamada");
  await db.update(linksChamada).set({ revogadoEm: new Date() }).where(and(eq(linksChamada.igrejaId, ctx.igrejaId), isNull(linksChamada.revogadoEm)));
}

export async function linkChamadaAtivo(igrejaId: string) {
  const [l] = await db
    .select({ criadoEm: linksChamada.criadoEm })
    .from(linksChamada)
    .where(and(eq(linksChamada.igrejaId, igrejaId), isNull(linksChamada.revogadoEm)))
    .limit(1);
  return l ?? null;
}

/** Valida o token do link e devolve o acesso. Null se não vale. */
export async function acessoPorLink(token: string): Promise<(AcessoChamada & { igrejaNome: string }) | null> {
  if (!token || token.length < 20) return null;
  const [l] = await db
    .select({ id: linksChamada.id, igrejaId: linksChamada.igrejaId, igrejaNome: igrejas.nome })
    .from(linksChamada)
    .innerJoin(igrejas, eq(igrejas.id, linksChamada.igrejaId))
    .where(and(eq(linksChamada.tokenHash, hashToken(token)), isNull(linksChamada.revogadoEm)))
    .limit(1);
  return l ? { tipo: "link", igrejaId: l.igrejaId, linkId: l.id, igrejaNome: l.igrejaNome } : null;
}

// ---------- Encontro da vez ----------

/**
 * A chamada "da vez": o culto de hoje, se hoje for dia de culto; senão, o último que passou.
 * Cria o encontro na primeira vez e já pré-marca quem costuma vir.
 */
export async function encontroDaVez(igrejaId: string) {
  const [igreja] = await db.select({ fuso: igrejas.fuso }).from(igrejas).where(eq(igrejas.id, igrejaId)).limit(1);
  const [tipo] = await db
    .select()
    .from(tiposEncontro)
    .where(and(eq(tiposEncontro.igrejaId, igrejaId), eq(tiposEncontro.ativo, true)))
    .orderBy(asc(tiposEncontro.criadoEm))
    .limit(1);
  if (!igreja || !tipo) throw new ErroDeNegocio("Nenhum culto configurado.", "nao_encontrado");
  const hoje = hojeNoFuso(igreja.fuso);
  const data = ultimaOcorrencia(hoje, tipo.diaSemana);

  let [encontro] = await db.select().from(encontros).where(and(eq(encontros.tipoId, tipo.id), eq(encontros.data, data))).limit(1);
  if (!encontro) {
    const criados = await db.insert(encontros).values({ igrejaId, tipoId: tipo.id, data }).onConflictDoNothing().returning();
    if (criados.length) {
      encontro = criados[0];
      await preMarcar(igrejaId, encontro.id);
    } else {
      [encontro] = await db.select().from(encontros).where(and(eq(encontros.tipoId, tipo.id), eq(encontros.data, data))).limit(1);
    }
  }
  return { encontro, tipo, ehHoje: data === hoje };
}

/** Pré-marca quem costuma vir (3+ dos últimos 6 e não sumido). A pessoa da chamada só corrige. */
async function preMarcar(igrejaId: string, encontroId: string) {
  const historico = await carregarHistorico(igrejaId, 6);
  if (!historico.encontros.length) return;
  const lista = await db
    .select({ id: pessoas.id, criadoEm: pessoas.criadoEm, situacao: pessoas.situacao })
    .from(pessoas)
    .where(and(eq(pessoas.igrejaId, igrejaId), eq(pessoas.ativo, true)));
  const marcar = lista.filter((p) => p.situacao !== "visitante" && costumaVir(historicoDaPessoa(p, historico).map((h) => h.veio)));
  if (marcar.length) {
    await db
      .insert(presencas)
      .values(marcar.map((p) => ({ encontroId, pessoaId: p.id, igrejaId, marcadaPor: "pre" })))
      .onConflictDoNothing();
  }
}

// ---------- Estado e marcação ----------

async function encontroDaIgreja(acesso: AcessoChamada, encontroId: string) {
  const [e] = await db.select().from(encontros).where(and(eq(encontros.id, encontroId), eq(encontros.igrejaId, acesso.igrejaId))).limit(1);
  if (!e) throw new ErroDeNegocio("Chamada não encontrada.", "nao_encontrado");
  return e;
}

/** Lista para a tela da chamada: todas as pessoas ativas, com família, e quem está marcado. */
export async function listaDaChamada(acesso: AcessoChamada, encontroId: string) {
  const encontro = await encontroDaIgreja(acesso, encontroId);
  const [lista, marcados] = await Promise.all([
    db
      .select({
        id: pessoas.id,
        nome: pessoas.nome,
        apelido: pessoas.apelido,
        situacao: pessoas.situacao,
        parentesco: pessoas.parentesco,
        familiaId: pessoas.familiaId,
        familia: familias.nome,
        veioCom: pessoas.veioCom,
      })
      .from(pessoas)
      .leftJoin(familias, eq(familias.id, pessoas.familiaId))
      .where(and(eq(pessoas.igrejaId, acesso.igrejaId), eq(pessoas.ativo, true)))
      .orderBy(asc(familias.nome), asc(pessoas.nome)),
    presentesDoEncontro(encontroId),
  ]);
  return { encontro, pessoas: lista, presentes: marcados };
}

export async function presentesDoEncontro(encontroId: string) {
  const linhas = await db.select({ pessoaId: presencas.pessoaId }).from(presencas).where(eq(presencas.encontroId, encontroId));
  return linhas.map((l) => l.pessoaId);
}

/** Estado atual (para a atualização a cada poucos segundos). */
export async function estadoDaChamada(acesso: AcessoChamada, encontroId: string) {
  const encontro = await encontroDaIgreja(acesso, encontroId);
  return { status: encontro.status, presentes: await presentesDoEncontro(encontroId) };
}

function podeMexer(acesso: AcessoChamada, status: string) {
  if (status === "aberta") return true;
  return acesso.tipo === "usuario" && acesso.podeCorrigir;
}

/**
 * Marca ou desmarca UMA pessoa. Idempotente: marcar quem já está marcado não duplica.
 * Cada toque vira uma chamada a esta função (é isso que permite duas pessoas marcando juntas).
 */
export async function marcarPresenca(acesso: AcessoChamada, encontroId: string, pessoaId: string, presente: boolean) {
  const encontro = await encontroDaIgreja(acesso, encontroId);
  if (!podeMexer(acesso, encontro.status)) throw new ErroDeNegocio("Esta chamada já foi fechada.", "sem_permissao");
  const [p] = await db.select({ id: pessoas.id }).from(pessoas).where(and(eq(pessoas.id, pessoaId), eq(pessoas.igrejaId, acesso.igrejaId))).limit(1);
  if (!p) throw new ErroDeNegocio("Pessoa não encontrada.", "nao_encontrado");

  if (presente) {
    await db
      .insert(presencas)
      .values({ encontroId, pessoaId, igrejaId: acesso.igrejaId, marcadaPor: quemMarcou(acesso) })
      .onConflictDoUpdate({ target: [presencas.encontroId, presencas.pessoaId], set: { marcadaPor: quemMarcou(acesso), marcadaEm: new Date() } });
  } else {
    await db.delete(presencas).where(and(eq(presencas.encontroId, encontroId), eq(presencas.pessoaId, pessoaId)));
  }
  await db.update(encontros).set({ ultimaMarcacaoEm: new Date() }).where(eq(encontros.id, encontroId));
}

/** Cadastra um visitante na hora e já marca presença. */
export async function adicionarVisitante(
  acesso: AcessoChamada,
  encontroId: string,
  dados: { nome: string; whatsapp?: string | null; veioCom?: string | null },
) {
  const encontro = await encontroDaIgreja(acesso, encontroId);
  if (!podeMexer(acesso, encontro.status)) throw new ErroDeNegocio("Esta chamada já foi fechada.", "sem_permissao");
  const nome = nomeProprio(dados.nome ?? "");
  if (nome.length < 2) throw new ErroDeNegocio("Digite o nome do visitante.", "dados_invalidos");
  const whatsapp = dados.whatsapp ? normalizarWhatsapp(dados.whatsapp) : null;
  if (dados.whatsapp && !whatsapp) throw new ErroDeNegocio("WhatsApp não reconhecido. Use DDD + número.", "dados_invalidos");

  return db.transaction(async (tx) => {
    const [nova] = await tx
      .insert(pessoas)
      .values({ igrejaId: acesso.igrejaId, nome, whatsapp, situacao: "visitante", veioCom: dados.veioCom?.trim() || null })
      .returning({ id: pessoas.id, nome: pessoas.nome });
    await tx.insert(historicoSituacao).values({
      igrejaId: acesso.igrejaId,
      pessoaId: nova.id,
      de: null,
      para: "visitante",
      mudadoPor: acesso.tipo === "usuario" ? acesso.usuarioId : "00000000-0000-0000-0000-000000000000",
    });
    await tx.insert(presencas).values({ encontroId, pessoaId: nova.id, igrejaId: acesso.igrejaId, marcadaPor: quemMarcou(acesso) });
    await tx.update(encontros).set({ ultimaMarcacaoEm: new Date() }).where(eq(encontros.id, encontroId));
    return nova;
  });
}

export async function fecharChamada(acesso: AcessoChamada, encontroId: string) {
  const encontro = await encontroDaIgreja(acesso, encontroId);
  if (encontro.status === "fechada") return;
  await db
    .update(encontros)
    .set({ status: "fechada", fechadaEm: new Date(), fechadaPor: acesso.tipo === "usuario" ? acesso.usuarioId : null, ultimaMarcacaoEm: encontro.ultimaMarcacaoEm ?? new Date() })
    .where(eq(encontros.id, encontroId));
}

/** Só pastor e ministério reabrem uma chamada fechada para corrigir. */
export async function reabrirChamada(ctx: ContextoIgreja, encontroId: string) {
  exigir(ctx, "corrigir_chamada");
  await db.update(encontros).set({ status: "aberta" }).where(and(eq(encontros.id, encontroId), eq(encontros.igrejaId, ctx.igrejaId)));
}

/**
 * Rotina de segunda-feira: fecha chamadas antigas que ficaram abertas.
 * Se ninguém marcou nada à mão, a chamada vira "não feita" e a pré-marcação é apagada
 * (domingo sem chamada não pode virar presença de mentira nem falta).
 */
export async function fecharChamadasVencidas(agora = new Date()) {
  const abertas = await db
    .select({ id: encontros.id, data: encontros.data, ultimaMarcacaoEm: encontros.ultimaMarcacaoEm, fuso: igrejas.fuso })
    .from(encontros)
    .innerJoin(igrejas, eq(igrejas.id, encontros.igrejaId))
    .where(and(eq(encontros.status, "aberta"), lt(encontros.data, sql`current_date + 1`)));
  let fechadas = 0;
  let naoFeitas = 0;
  for (const e of abertas) {
    if (e.data >= hojeNoFuso(e.fuso, agora)) continue;
    if (e.ultimaMarcacaoEm) {
      await db.update(encontros).set({ status: "fechada", fechadaEm: agora }).where(eq(encontros.id, e.id));
      fechadas++;
    } else {
      await db.delete(presencas).where(eq(presencas.encontroId, e.id));
      await db.update(encontros).set({ status: "nao_feita", fechadaEm: agora }).where(eq(encontros.id, e.id));
      naoFeitas++;
    }
  }
  return { fechadas, naoFeitas };
}
