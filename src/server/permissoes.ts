/**
 * Quem pode fazer o quê. Única fonte de verdade das permissões.
 * A tela usa para esconder botões; o servidor usa `exigir()` para BLOQUEAR de verdade.
 */
import { ErroDeNegocio } from "./contexto";

export const PAPEIS = ["pastor", "ministerio", "lider", "administrativo", "tesouraria"] as const;
export type Papel = (typeof PAPEIS)[number];

export const NOME_PAPEL: Record<Papel, string> = {
  pastor: "Pastor",
  ministerio: "Ministério",
  lider: "Líder",
  administrativo: "Administrativo",
  tesouraria: "Tesouraria",
};

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  pastor: "Tudo, inclusive equipe, cargos e configurações.",
  ministerio: "Candidato ao ministério e diácono. Cuida das pessoas, chamada e faltas.",
  lider: "Líderes em geral. Faz a chamada, vê pessoas e quem não veio.",
  administrativo: "Delegado e diretor de patrimônio. Vê e exporta o rol de pessoas.",
  tesouraria: "Tesoureiro(a). Vê o rol de pessoas (finanças chegam depois).",
};

export type Acao =
  | "ver_pessoas"
  | "editar_pessoas"
  | "mudar_situacao"
  | "importar_pessoas"
  | "exportar_pessoas"
  | "fazer_chamada"
  | "corrigir_chamada"
  | "ver_faltas"
  | "registrar_contato"
  | "gerenciar_equipe"
  | "gerenciar_cargos"
  | "gerenciar_link_chamada";

const TABELA: Record<Acao, Papel[]> = {
  ver_pessoas: ["pastor", "ministerio", "lider", "administrativo", "tesouraria"],
  editar_pessoas: ["pastor", "ministerio", "lider", "administrativo"],
  mudar_situacao: ["pastor", "ministerio"],
  importar_pessoas: ["pastor", "ministerio", "administrativo"],
  exportar_pessoas: ["pastor", "ministerio", "administrativo"],
  fazer_chamada: ["pastor", "ministerio", "lider"],
  corrigir_chamada: ["pastor", "ministerio"],
  ver_faltas: ["pastor", "ministerio", "lider"],
  registrar_contato: ["pastor", "ministerio", "lider"],
  gerenciar_equipe: ["pastor"],
  gerenciar_cargos: ["pastor"],
  gerenciar_link_chamada: ["pastor", "ministerio"],
};

export function pode(papel: Papel, acao: Acao): boolean {
  return TABELA[acao].includes(papel);
}

export function exigir(ctx: { papel: Papel }, acao: Acao): void {
  if (!pode(ctx.papel, acao)) {
    throw new ErroDeNegocio("Seu acesso não permite fazer isso. Fale com o pastor.", "sem_permissao");
  }
}
