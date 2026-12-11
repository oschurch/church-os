/** Mensagens sugeridas para o pastor mandar do próprio WhatsApp. Sempre editáveis. */
import type { NivelFalta } from "./frequencia";

export function mensagemDeFalta(opcoes: {
  nome: string;
  nivel: NivelFalta;
  familiaToda: boolean;
  assinatura: string;
}): string {
  const { nome, nivel, familiaToda, assinatura } = opcoes;
  const fim = ` Um abraço, ${assinatura}.`;
  if (familiaToda && nivel !== "faltou_hoje") {
    return `Oi, ${nome}! Tudo bem com vocês? Senti falta de toda a família nos últimos domingos. Está tudo bem em casa? Se eu puder ajudar ou orar por alguma coisa, me conta.${fim}`;
  }
  if (nivel === "sumiu") {
    return `Oi, ${nome}! Tudo bem? Senti sua falta nos últimos domingos. Como você está? Se eu puder ajudar em alguma coisa ou orar por você, me conta.${fim}`;
  }
  if (nivel === "faltou_dois") return `Oi, ${nome}! Sentimos sua falta nos últimos dois domingos. Está tudo bem por aí?${fim}`;
  return `Oi, ${nome}! Senti sua falta domingo. Está tudo bem com você?${fim}`;
}

export function mensagemVisitante(nome: string, assinatura: string): string {
  return `Oi, ${nome}! Foi uma alegria ter você com a gente. Queria saber como você está e dizer que as portas estão sempre abertas. Um abraço, ${assinatura}.`;
}

export function mensagemAniversario(nome: string, assinatura: string): string {
  return `Feliz aniversário, ${nome}! Que Deus abençoe a sua vida e o seu novo ano. Um abraço, ${assinatura}.`;
}
