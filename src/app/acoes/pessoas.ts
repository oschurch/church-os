"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirIgreja } from "@/lib/auth/sessao";
import { ErroDeNegocio } from "@/server/contexto";
import { lerLista, type RegistroPessoa } from "@/server/importacao";
import { atualizarPessoa, chavesExistentes, criarPessoa, definirAtivo, importarPessoas } from "@/server/pessoas";
import { lerPlanilha } from "@/server/planilha";
import { lerAniversario, semAcento } from "@/server/texto";

export type EstadoPessoa = { erro?: string; ok?: string } | null;

const esquemaPessoa = z.object({
  nome: z.string().trim().min(2, "Digite o nome."),
  apelido: z.string().trim().optional(),
  whatsapp: z.string().trim().optional(),
  aniversario: z.string().trim().optional(),
  situacao: z.enum(["visitante", "frequentador", "membro"]).optional(),
  familia: z.string().trim().optional(),
  parentesco: z.string().trim().optional(),
  membroDesde: z.string().trim().optional(),
  observacao: z.string().trim().max(500, "Observação muito longa.").optional(),
});

function dadosDoForm(form: FormData) {
  const bruto = Object.fromEntries(["nome", "apelido", "whatsapp", "aniversario", "situacao", "familia", "parentesco", "membroDesde", "observacao"].map((k) => [k, form.get(k) ?? undefined]));
  const d = esquemaPessoa.safeParse(bruto);
  if (!d.success) return { erro: d.error.issues[0].message } as const;
  const aniversario = d.data.aniversario ? lerAniversario(d.data.aniversario) : null;
  if (d.data.aniversario && !aniversario) return { erro: "Aniversário inválido. Use dia/mês, como 15/03." } as const;
  return {
    dados: {
      ...d.data,
      aniversario,
      cargoIds: form.has("cargosEnviados") ? form.getAll("cargos").map(String) : undefined,
    },
  } as const;
}

export async function salvarPessoa(_: EstadoPessoa, form: FormData): Promise<EstadoPessoa> {
  const { ctx } = await exigirIgreja();
  const r = dadosDoForm(form);
  if ("erro" in r) return { erro: r.erro };
  const id = String(form.get("id") ?? "");
  let destino = "";
  try {
    if (id) {
      await atualizarPessoa(ctx, id, r.dados);
      destino = `/pessoas/${id}`;
    } else {
      const nova = await criarPessoa(ctx, r.dados);
      destino = `/pessoas/${nova.id}`;
    }
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
  revalidatePath("/pessoas");
  redirect(destino);
}

export async function alternarAtivo(form: FormData) {
  const { ctx } = await exigirIgreja();
  const id = String(form.get("id"));
  await definirAtivo(ctx, id, form.get("ativo") === "1");
  revalidatePath("/pessoas");
  revalidatePath(`/pessoas/${id}`);
}

// ---------- Importação ----------

export type LinhaPrevia = RegistroPessoa & { duplicada: boolean; motivoDuplicada?: string };
export type EstadoPrevia = { erro?: string; linhas?: LinhaPrevia[]; origem?: string; arquivoNome?: string } | null;

/** Lê a lista colada ou o arquivo e devolve a prévia (nada é gravado aqui). */
export async function previaImportacao(_: EstadoPrevia, form: FormData): Promise<EstadoPrevia> {
  const { ctx } = await exigirIgreja();
  const arquivo = form.get("arquivo");
  let registros: RegistroPessoa[] = [];
  let origem = "lista";
  let arquivoNome: string | undefined;

  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > 4 * 1024 * 1024) return { erro: "Arquivo grande demais (máximo 4 MB)." };
    origem = arquivo.name.toLowerCase().endsWith(".xlsx") ? "xlsx" : "csv";
    arquivoNome = arquivo.name;
    const lido = await lerPlanilha(new Uint8Array(await arquivo.arrayBuffer()), arquivo.name);
    if (lido.erro) return { erro: lido.erro };
    registros = lido.registros;
  } else {
    const texto = String(form.get("texto") ?? "");
    if (!texto.trim()) return { erro: "Cole a lista ou escolha um arquivo." };
    registros = lerLista(texto);
  }
  if (!registros.length) return { erro: "Não encontrei nenhum nome." };
  if (registros.length > 2000) return { erro: "Máximo de 2.000 pessoas por vez." };

  const { nomes, telefones } = await chavesExistentes(ctx);
  // Também marca quem aparece duas vezes na mesma lista (fica a primeira)
  const vistosNome = new Set<string>();
  const vistosTelefone = new Set<string>();
  const linhas: LinhaPrevia[] = registros.map((r) => {
    const chave = semAcento(r.nome);
    let motivoDuplicada: string | undefined;
    if (nomes.has(chave) || (!!r.whatsapp && telefones.has(r.whatsapp))) motivoDuplicada = "Já está cadastrada: fica de fora.";
    else if (vistosNome.has(chave) || (!!r.whatsapp && vistosTelefone.has(r.whatsapp))) motivoDuplicada = "Repetida nesta lista: fica só a primeira.";
    vistosNome.add(chave);
    if (r.whatsapp) vistosTelefone.add(r.whatsapp);
    return { ...r, duplicada: !!motivoDuplicada, motivoDuplicada };
  });
  return { origem, arquivoNome, linhas };
}

export type EstadoImportacao = { erro?: string; importadas?: number; puladas?: { linha: number; nome: string; motivo: string }[] } | null;

export async function confirmarImportacao(_: EstadoImportacao, form: FormData): Promise<EstadoImportacao> {
  const { ctx } = await exigirIgreja();
  let registros: RegistroPessoa[];
  try {
    registros = JSON.parse(String(form.get("registros") ?? "[]"));
  } catch {
    return { erro: "Não foi possível ler a prévia. Tente de novo." };
  }
  const escolhidas = new Set(form.getAll("linha").map(Number));
  registros = registros.filter((r) => escolhidas.has(r.linha));
  if (!registros.length) return { erro: "Nenhuma pessoa marcada para entrar." };
  const situacao = z.enum(["visitante", "frequentador", "membro"]).catch("frequentador").parse(form.get("situacao"));
  try {
    const r = await importarPessoas(ctx, registros, {
      situacaoPadrao: situacao,
      origem: String(form.get("origem") ?? "lista"),
      arquivoNome: (form.get("arquivoNome") as string) || null,
    });
    revalidatePath("/pessoas");
    revalidatePath("/inicio");
    return r;
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    throw e;
  }
}
