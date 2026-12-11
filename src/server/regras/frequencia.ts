/**
 * Regras de frequência — o coração do "quem não veio".
 * Funções puras, sem banco, para serem testadas à vontade.
 *
 * `historico` é a presença nos encontros que contam falta, do mais antigo para o mais recente,
 * considerando só os encontros com chamada feita (status "fechada"). true = veio.
 */

export type NivelFalta = "faltou_hoje" | "faltou_dois" | "sumiu";

/** Quantos encontros seguidos, contando do mais recente, a pessoa não veio. */
export function sequenciaDeFaltas(historico: boolean[]): number {
  let n = 0;
  for (let i = historico.length - 1; i >= 0 && !historico[i]; i--) n++;
  return n;
}

/**
 * Tinha o hábito de vir: veio em mais da metade dos encontros anteriores à sequência
 * atual de faltas (olhando os últimos `janela`), com mínimo de 2 e máximo de 4 presenças.
 * Proporcional para funcionar já nas primeiras semanas de uso. Visitante nunca conta.
 */
export function tinhaHabito(
  historico: boolean[],
  situacao: "visitante" | "frequentador" | "membro",
  { janela = 8 } = {},
): boolean {
  if (situacao === "visitante") return false;
  const faltas = sequenciaDeFaltas(historico);
  const antes = historico.slice(0, historico.length - faltas).slice(-janela);
  const minimo = Math.max(2, Math.min(4, Math.floor(antes.length / 2) + 1));
  return antes.filter(Boolean).length >= minimo;
}

/** Nível de gravidade da falta atual, ou null se veio no último encontro. */
export function nivelDeFalta(historico: boolean[]): NivelFalta | null {
  const s = sequenciaDeFaltas(historico);
  if (s === 0) return null;
  if (s === 1) return "faltou_hoje";
  if (s === 2) return "faltou_dois";
  return "sumiu";
}

/** Costuma vir (para pré-marcar a próxima chamada): 3+ nos últimos 6 e não está sumido. */
export function costumaVir(historico: boolean[]): boolean {
  const ultimos = historico.slice(-6).filter(Boolean).length;
  return ultimos >= 3 && sequenciaDeFaltas(historico) < 3;
}

export type LeituraFamilia = "familia_toda" | "so_a_pessoa" | "sem_familia";

/**
 * Leitura da família: se todos da família que têm o hábito de vir faltaram, é "familia_toda";
 * se algum veio, é "so_a_pessoa".
 */
export function leituraDaFamilia(
  outrosDaFamilia: { historico: boolean[]; situacao: "visitante" | "frequentador" | "membro" }[],
): LeituraFamilia {
  const comHabito = outrosDaFamilia.filter((p) => tinhaHabito(p.historico, p.situacao));
  if (comHabito.length === 0) return "sem_familia";
  const todosFaltaram = comHabito.every((p) => !p.historico[p.historico.length - 1]);
  return todosFaltaram ? "familia_toda" : "so_a_pessoa";
}
