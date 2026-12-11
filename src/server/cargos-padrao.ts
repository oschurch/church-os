import type { Papel } from "./permissoes";

/**
 * Cargos que toda igreja nova já recebe (estrutura da Igreja Metodista Livre).
 * O pastor pode desativar, renomear ou criar outros em Configurações.
 * `papel` é o acesso sugerido ao convidar alguém com esse cargo para o sistema.
 */
export const CARGOS_PADRAO: { nome: string; papel: Papel }[] = [
  { nome: "Pastor", papel: "pastor" },
  { nome: "Candidato ao ministério", papel: "ministerio" },
  { nome: "Diácono", papel: "ministerio" },
  { nome: "Tesoureiro(a)", papel: "tesouraria" },
  { nome: "Delegado", papel: "administrativo" },
  { nome: "Diretor de patrimônio", papel: "administrativo" },
  { nome: "Líder de ecônomos", papel: "lider" },
  { nome: "Ecônomo", papel: "lider" },
  { nome: "Líder de jovens", papel: "lider" },
  { nome: "Líder de adolescentes", papel: "lider" },
  { nome: "Líder de crianças", papel: "lider" },
  { nome: "Líder do grupo de louvor", papel: "lider" },
  { nome: "Líder dos homens", papel: "lider" },
  { nome: "Líder das mulheres", papel: "lider" },
];
