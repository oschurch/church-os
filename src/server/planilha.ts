import "server-only";
import ExcelJS from "exceljs";
import { decodificarTexto, lerCsv, lerTabela, type RegistroPessoa } from "./importacao";

/** Lê um arquivo .csv ou .xlsx e devolve os registros de pessoas. */
export async function lerPlanilha(bytes: Uint8Array, nomeArquivo: string): Promise<{ registros: RegistroPessoa[]; erro?: string }> {
  const nome = nomeArquivo.toLowerCase();
  if (nome.endsWith(".xlsx")) {
    const livro = new ExcelJS.Workbook();
    await livro.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const aba = livro.worksheets[0];
    if (!aba) return { registros: [], erro: "A planilha está vazia." };
    const linhas: unknown[][] = [];
    aba.eachRow({ includeEmpty: false }, (linha) => {
      const valores = (linha.values as unknown[]).slice(1).map((v) => {
        if (v && typeof v === "object" && "text" in (v as object)) return (v as { text: string }).text;
        if (v && typeof v === "object" && "result" in (v as object)) return (v as { result: unknown }).result;
        return v;
      });
      linhas.push(valores);
    });
    return lerTabela(linhas);
  }
  if (nome.endsWith(".csv") || nome.endsWith(".txt")) return lerTabela(lerCsv(decodificarTexto(bytes)));
  if (nome.endsWith(".xls")) return { registros: [], erro: "Arquivo .xls antigo: abra no Excel e salve como .xlsx ou .csv." };
  return { registros: [], erro: "Formato não suportado. Use .xlsx ou .csv." };
}
