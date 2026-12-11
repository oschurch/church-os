import { contextoOuNulo } from "@/lib/auth/sessao";
import { ErroDeNegocio } from "@/server/contexto";
import { exportarPessoas } from "@/server/pessoas";

/** Baixa a planilha (CSV) no mesmo formato da importação. O BOM faz o Excel abrir os acentos certos. */
export async function GET() {
  const sessao = await contextoOuNulo();
  if (!sessao) return new Response("Não autorizado", { status: 401 });
  try {
    const linhas = await exportarPessoas(sessao.ctx);
    const csv = linhas
      .map((l) => l.map((v) => (/[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(";"))
      .join("\r\n");
    const nome = `pessoas-${sessao.igreja.nome.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}.csv`;
    return new Response("﻿" + csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nome}"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    if (e instanceof ErroDeNegocio) return new Response(e.message, { status: 403 });
    throw e;
  }
}
