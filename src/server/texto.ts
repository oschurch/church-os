/** Utilidades de texto. Funções puras, testadas em tests/texto.test.ts. */

/** Minúsculas e sem acento, para busca e comparação. */
export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** "maria  da silva" → "Maria da Silva" (preposições em minúsculas). */
export function nomeProprio(s: string): string {
  const minusculas = new Set(["da", "de", "do", "das", "dos", "e"]);
  return s
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

/**
 * Normaliza um celular brasileiro para só dígitos com DDI: "5511987654321".
 * Aceita "(11) 98765-4321", "11987654321", "+55 11 9 8765 4321". Retorna null se não parecer telefone.
 */
export function normalizarWhatsapp(entrada: string | null | undefined): string | null {
  if (!entrada) return null;
  let d = entrada.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!d.startsWith("55") || (d.length !== 12 && d.length !== 13)) return null;
  return d;
}

/** "5511987654321" → "(11) 98765-4321" */
export function formatarWhatsapp(d: string | null | undefined): string {
  if (!d) return "";
  const n = d.startsWith("55") ? d.slice(2) : d;
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return d;
}

/** Link do WhatsApp do próprio usuário, com texto pronto. */
export function linkWhatsapp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/**
 * Aniversário em vários formatos: "15/03", "15/03/1980", "1980-03-15", "15-3".
 * Também aceita número serial de data do Excel.
 */
export function lerAniversario(entrada: string | number | Date | null | undefined): { dia: number; mes: number; ano: number | null } | null {
  if (entrada === null || entrada === undefined || entrada === "") return null;
  if (entrada instanceof Date && !isNaN(entrada.getTime())) {
    return { dia: entrada.getUTCDate(), mes: entrada.getUTCMonth() + 1, ano: entrada.getUTCFullYear() };
  }
  if (typeof entrada === "number" || /^\d{5}$/.test(String(entrada).trim())) {
    const serial = Number(entrada);
    if (serial > 1000 && serial < 80000) {
      const data = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      return { dia: data.getUTCDate(), mes: data.getUTCMonth() + 1, ano: data.getUTCFullYear() };
    }
    return null;
  }
  const s = String(entrada).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valida(Number(m[3]), Number(m[2]), Number(m[1]));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (m) {
    let ano = m[3] ? Number(m[3]) : null;
    if (ano !== null && ano < 100) ano += ano > 30 ? 1900 : 2000;
    return valida(Number(m[1]), Number(m[2]), ano);
  }
  return null;
}

function valida(dia: number, mes: number, ano: number | null) {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  if (ano !== null && (ano < 1900 || ano > 2100)) ano = null;
  return { dia, mes, ano };
}

export function formatarAniversario(dia: number | null, mes: number | null): string {
  if (!dia || !mes) return "";
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

/** Data de hoje (AAAA-MM-DD) no fuso informado. */
export function hojeNoFuso(fuso: string, agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Dia da semana (0 = domingo) de uma data AAAA-MM-DD. */
export function diaDaSemana(data: string): number {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const nova = new Date(Date.UTC(a, m - 1, d + dias));
  return nova.toISOString().slice(0, 10);
}

/** Última data (hoje ou antes) que cai no dia da semana pedido. */
export function ultimaOcorrencia(hoje: string, dia: number): string {
  const diff = (diaDaSemana(hoje) - dia + 7) % 7;
  return somarDias(hoje, -diff);
}

/** "2026-12-06" → "6 de dezembro" (ou com dia da semana). */
export function dataPorExtenso(data: string, { comDiaDaSemana = false } = {}): string {
  const [a, m, d] = data.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(comDiaDaSemana ? { weekday: "long" } : {}),
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

/** "2026-12-06" → "06/12" */
export function dataCurta(data: string): string {
  const [, m, d] = data.split("-");
  return `${d}/${m}`;
}
