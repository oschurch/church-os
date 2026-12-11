import type { Papel } from "./permissoes";

/**
 * Contexto de quem está agindo. A camada `server/` nunca lê cookie nem sessão:
 * quem chama (Server Action hoje, API amanhã) resolve a sessão e passa este contexto.
 * Assim a regra de negócio pode virar uma API separada sem ser reescrita.
 */
export type Usuario = {
  id: string;
  email: string;
  nome: string;
};

export type ContextoIgreja = {
  usuario: Usuario;
  igrejaId: string;
  papel: Papel;
};

export class ErroDeNegocio extends Error {
  constructor(
    message: string,
    public readonly codigo:
      | "nao_encontrado"
      | "sem_permissao"
      | "convite_invalido"
      | "convite_outro_email"
      | "dados_invalidos",
  ) {
    super(message);
    this.name = "ErroDeNegocio";
  }
}
