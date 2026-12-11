/**
 * Leitura de listas e planilhas de pessoas. Funções puras (sem banco), usadas
 * pela tela de importação e pelo script `pnpm membros:importar`.
 */
import { lerAniversario, nomeProprio, normalizarWhatsapp, semAcento } from "./texto";

export type Situacao = "visitante" | "frequentador" | "membro";

export type RegistroPessoa = {
  linha: number;
  nome: string;
  apelido: string | null;
  whatsapp: string | null;
  aniversario: { dia: number; mes: number; ano: number | null } | null;
  situacao: Situacao | null;
  familia: string | null;
  parentesco: string | null;
  membroDesde: string | null;
  observacao: string | null;
  cargos: string[];
  avisos: string[];
};

const COLUNAS: Record<keyof Omit<RegistroPessoa, "linha" | "avisos" | "aniversario"> | "aniversario", string[]> = {
  nome: ["nome", "nome completo", "membro", "pessoa"],
  apelido: ["apelido", "como chamam", "conhecido como"],
  whatsapp: ["whatsapp", "whats", "telefone", "celular", "fone", "contato", "tel"],
  aniversario: ["aniversario", "nascimento", "data de nascimento", "data nascimento", "nasc"],
  situacao: ["situacao", "status", "tipo"],
  familia: ["familia", "família", "casa", "grupo familiar"],
  parentesco: ["parentesco", "relacao", "relação"],
  membroDesde: ["membro_desde", "membro desde", "desde", "data de entrada", "entrada"],
  observacao: ["observacao", "observação", "obs"],
  cargos: ["cargos", "cargo", "funcao", "função", "funcoes", "ministerio"],
};

/** Descobre qual coluna da planilha é qual campo, pelo nome do cabeçalho. */
export function mapearColunas(cabecalho: string[]): Partial<Record<keyof typeof COLUNAS, number>> {
  const mapa: Partial<Record<keyof typeof COLUNAS, number>> = {};
  const normal = cabecalho.map((c) => semAcento(String(c ?? "")).replace(/[_-]+/g, " ").trim());
  (Object.keys(COLUNAS) as (keyof typeof COLUNAS)[]).forEach((campo) => {
    const nomes = COLUNAS[campo].map((n) => semAcento(n).replace(/[_-]+/g, " "));
    const i = normal.findIndex((c) => nomes.includes(c));
    if (i >= 0) mapa[campo] = i;
  });
  return mapa;
}

export function lerSituacao(v: string | null | undefined): Situacao | null {
  const s = semAcento(v ?? "");
  if (!s) return null;
  if (s.startsWith("memb")) return "membro";
  if (s.startsWith("visit")) return "visitante";
  if (s.startsWith("freq") || s.startsWith("congreg")) return "frequentador";
  return null;
}

function limpo(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
}

/** Lê linhas de uma planilha (primeira linha = cabeçalho). */
export function lerTabela(linhas: unknown[][]): { registros: RegistroPessoa[]; erro?: string } {
  const [cabecalho, ...resto] = linhas;
  if (!cabecalho) return { registros: [], erro: "A planilha está vazia." };
  const mapa = mapearColunas(cabecalho.map((c) => String(c ?? "")));
  if (mapa.nome === undefined) return { registros: [], erro: 'Não achei a coluna "nome". Use o modelo de planilha.' };

  const registros: RegistroPessoa[] = [];
  resto.forEach((linha, i) => {
    const pega = (campo: keyof typeof COLUNAS) => (mapa[campo] === undefined ? null : linha[mapa[campo]!]);
    const nomeBruto = limpo(pega("nome"));
    if (!nomeBruto) return;
    const avisos: string[] = [];
    const telBruto = limpo(pega("whatsapp"));
    const whatsapp = normalizarWhatsapp(telBruto);
    if (telBruto && !whatsapp) avisos.push("Telefone não reconhecido.");
    const anivBruto = pega("aniversario");
    const aniversario = lerAniversario(anivBruto as string | number | Date | null);
    if (limpo(anivBruto) && !aniversario) avisos.push("Aniversário não reconhecido.");
    const situacaoBruta = limpo(pega("situacao"));
    const situacao = lerSituacao(situacaoBruta);
    if (situacaoBruta && !situacao) avisos.push(`Situação "${situacaoBruta}" não reconhecida.`);
    const cargos = (limpo(pega("cargos")) ?? "")
      .split(/[;,/|]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    registros.push({
      linha: i + 2,
      nome: nomeProprio(nomeBruto),
      apelido: limpo(pega("apelido")),
      whatsapp,
      aniversario,
      situacao,
      familia: limpo(pega("familia")),
      parentesco: limpo(pega("parentesco")),
      membroDesde: limpo(pega("membroDesde")),
      observacao: limpo(pega("observacao")),
      cargos,
      avisos,
    });
  });
  return { registros };
}

/** Lê CSV com separador "," ou ";" e aspas. */
export function lerCsv(texto: string): unknown[][] {
  const limpoTexto = texto.replace(/^﻿/, "");
  const primeira = limpoTexto.split(/\r?\n/)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) > (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < limpoTexto.length; i++) {
    const c = limpoTexto[i];
    if (aspas) {
      if (c === '"' && limpoTexto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpoTexto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => l.some((v) => v.trim()));
}

/** Decodifica bytes de um CSV: UTF-8 ou, se tiver caracteres inválidos, Latin-1 (Excel brasileiro). */
export function decodificarTexto(bytes: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes);
}

/**
 * Lista colada (um por linha). Separa telefone e avisa casos estranhos.
 * Ex.: "Maria José da Silva 11 98877-6655", "Seu Raimundo", "Ana Lima - (11) 91234-5678".
 */
export function lerLista(texto: string): RegistroPessoa[] {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      const m = l.match(/(\+?\d[\d\s().-]{7,}\d)/);
      const telBruto = m ? m[1] : null;
      const whatsapp = normalizarWhatsapp(telBruto);
      const nome = nomeProprio(
        l
          .replace(telBruto ?? "", "")
          .replace(/[-–—,;:|]+\s*$/, "")
          .replace(/^\s*[-–—•*\d.)]+\s+/, "")
          .trim(),
      );
      const avisos: string[] = [];
      if (/\s(e|&)\s/i.test(nome)) avisos.push("Parecem 2 pessoas. Separe em duas linhas.");
      if (nome.split(" ").length < 2) avisos.push("Só um nome. Dá para completar depois.");
      if (telBruto && !whatsapp) avisos.push("Telefone não reconhecido.");
      return {
        linha: i + 1,
        nome,
        apelido: null,
        whatsapp,
        aniversario: null,
        situacao: null,
        familia: null,
        parentesco: null,
        membroDesde: null,
        observacao: null,
        cargos: [],
        avisos,
      };
    })
    .filter((r) => r.nome.length > 0);
}
