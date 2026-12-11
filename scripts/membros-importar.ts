/**
 * Carrega pessoas de uma planilha (CSV ou XLSX) como membros de uma igreja, com família e cargos.
 *
 * Uso:
 *   pnpm membros:importar --igreja "Metodista Livre" --arquivo membros.xlsx
 *   pnpm membros:importar --igreja <id> --arquivo membros.csv --situacao frequentador --confirmar
 *
 * - Sem --confirmar, só mostra a prévia (nada é gravado).
 * - Usa o banco do .env.local (DATABASE_URL). Para hml/produção, aponte para o branch certo.
 * - Colunas reconhecidas: nome, apelido, whatsapp/telefone, aniversario, situacao, familia,
 *   parentesco, cargos (separados por vírgula ou ;), membro_desde, observacao.
 * - Quem já existe (mesmo nome ou WhatsApp) é pulado, nunca sobrescrito.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

async function main() {
  const { values } = parseArgs({
    options: {
      igreja: { type: "string" },
      arquivo: { type: "string" },
      situacao: { type: "string", default: "membro" },
      confirmar: { type: "boolean", default: false },
    },
  });
  if (!values.igreja || !values.arquivo) {
    console.error('Uso: pnpm membros:importar --igreja "<nome ou id>" --arquivo <planilha.csv|.xlsx> [--situacao membro] [--confirmar]');
    process.exit(1);
  }
  const situacao = values.situacao as "membro" | "frequentador" | "visitante";
  if (!["membro", "frequentador", "visitante"].includes(situacao)) throw new Error("--situacao deve ser membro, frequentador ou visitante");

  const { lerPlanilha } = await import("../src/server/planilha");
  const { importarRegistros } = await import("../src/server/pessoas");
  const { db } = await import("../src/server/db");
  const { igrejas } = await import("../src/server/db/schema");
  const { semAcento } = await import("../src/server/texto");

  const todas = await db.select({ id: igrejas.id, nome: igrejas.nome, criadaPor: igrejas.criadaPor }).from(igrejas);
  const alvo = todas.filter((i) => i.id === values.igreja || semAcento(i.nome).includes(semAcento(values.igreja!)));
  if (alvo.length !== 1) {
    console.error(alvo.length ? "Mais de uma igreja com esse nome:" : "Igreja não encontrada. Igrejas neste banco:");
    (alvo.length ? alvo : todas).forEach((i) => console.error(`  ${i.id}  ${i.nome}`));
    process.exit(1);
  }
  const igreja = alvo[0];

  const caminho = path.resolve(values.arquivo);
  const { registros, erro } = await lerPlanilha(new Uint8Array(readFileSync(caminho)), path.basename(caminho));
  if (erro) throw new Error(erro);

  console.log(`\nIgreja: ${igreja.nome}`);
  console.log(`Arquivo: ${caminho}`);
  console.log(`${registros.length} pessoas na planilha (situação padrão: ${situacao})\n`);
  for (const r of registros) {
    const extra = [r.familia && `família ${r.familia}`, r.cargos.length && r.cargos.join(", "), r.avisos.join(" ")].filter(Boolean).join(" · ");
    console.log(`  ${String(r.linha).padStart(4)}  ${r.nome}${extra ? `  (${extra})` : ""}`);
  }

  if (!values.confirmar) {
    console.log("\nPrévia apenas. Rode de novo com --confirmar para gravar.");
    process.exit(0);
  }
  const resultado = await importarRegistros(igreja.id, igreja.criadaPor, registros, {
    situacaoPadrao: situacao,
    origem: "script",
    arquivoNome: path.basename(caminho),
    atribuirCargos: true,
  });
  console.log(`\n✓ ${resultado.importadas} pessoas gravadas.`);
  if (resultado.puladas.length) {
    console.log(`${resultado.puladas.length} puladas:`);
    resultado.puladas.forEach((p) => console.log(`  linha ${p.linha}: ${p.nome} (${p.motivo})`));
  }
  process.exit(0);
}

main().catch((e) => {
  console.error("Erro:", e instanceof Error ? e.message : e);
  process.exit(1);
});
