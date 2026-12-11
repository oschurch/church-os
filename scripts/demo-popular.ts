/**
 * Preenche uma igreja de TESTE com pessoas fictícias, cargos e 10 domingos de chamada,
 * para ver "quem não veio" funcionando. Nunca use numa igreja real.
 *
 * Uso: pnpm demo:popular --igreja "Igreja Teste" --confirmar
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });
import { parseArgs } from "node:util";

const FAMILIAS: [string, [string, string, string, string, string?][]][] = [
  // [família, [nome, parentesco, situação, padrão, cargos?]]
  ["Souza", [["Maria Aparecida Souza", "responsável", "membro", "fiel", "Diácono"], ["José Carlos Souza", "marido", "membro", "fiel", "Ecônomo"], ["Pedro Souza", "filho", "frequentador", "sumiu"]]],
  ["Oliveira", [["Ricardo Oliveira", "responsável", "membro", "familia_sumiu"], ["Juliana Oliveira", "esposa", "membro", "familia_sumiu", "Líder das mulheres"], ["Laura Oliveira", "filha", "frequentador", "familia_sumiu"]]],
  ["Freitas", [["Marcos Freitas", "responsável", "membro", "fiel", "Candidato ao ministério"], ["Lúcia Freitas", "esposa", "membro", "fiel", "Líder de crianças"]]],
  ["Almeida", [["Antônio Almeida", "responsável", "membro", "fiel", "Delegado"], ["Benedita Almeida", "esposa", "membro", "falta2"]]],
  ["Cardoso", [["Fernanda Cardoso", "responsável", "membro", "fiel", "Tesoureiro(a)"], ["Gustavo Cardoso", "filho", "frequentador", "vezes"], ["Helena Cardoso", "filha", "frequentador", "fiel"]]],
  ["Martins", [["Paulo Martins", "responsável", "membro", "falta1", "Líder dos homens"], ["Simone Martins", "esposa", "membro", "falta1"], ["Davi Martins", "filho", "frequentador", "falta1"]]],
  ["Prado", [["Rosângela Prado", "responsável", "membro", "sumiu"]]],
  ["Nascimento", [["Elias Nascimento", "responsável", "membro", "fiel", "Líder do grupo de louvor"], ["Débora Nascimento", "esposa", "membro", "fiel"], ["Samuel Nascimento", "filho", "frequentador", "falta2", "Líder de adolescentes"], ["Ester Nascimento", "filha", "frequentador", "fiel"]]],
  ["Costa", [["Wellington Costa", "responsável", "frequentador", "vezes"], ["Priscila Costa", "esposa", "frequentador", "vezes"]]],
  ["Ribeiro", [["Gabriel Ribeiro", "responsável", "membro", "fiel", "Líder de jovens"], ["Tainá Ribeiro", "esposa", "membro", "fiel"], ["Miguel Ribeiro", "filho", "frequentador", "fiel"]]],
  ["Moraes", [["Cláudia Moraes", "responsável", "membro", "fiel", "Líder de ecônomos"], ["Rafael Moraes", "filho", "frequentador", "sumiu"]]],
  ["Barbosa", [["Sérgio Barbosa", "responsável", "membro", "fiel", "Diretor de patrimônio"], ["Márcia Barbosa", "esposa", "membro", "fiel", "Ecônomo"]]],
  ["Batista", [["Joaquim Batista", "responsável", "membro", "fiel", "Diácono"], ["Ivone Batista", "esposa", "membro", "fiel"], ["Lucas Batista", "filho", "membro", "fiel"], ["Renata Batista", "nora", "frequentador", "fiel"]]],
  ["Cunha", [["Silvana Cunha", "responsável", "membro", "falta1"]]],
  ["Araújo", [["Eliane Araújo", "responsável", "membro", "fiel"], ["Jonas Araújo", "marido", "membro", "fiel"], ["Sara Araújo", "filha", "frequentador", "fiel"]]],
  ["Lima", [["Ana Lima", "responsável", "visitante", "visitante_novo"]]],
  ["Rocha", [["Leandro Rocha", "responsável", "visitante", "visitante_sumiu"]]],
];

function presencaNoDomingo(padrao: string, i: number, total: number, aleatorio: () => number): boolean {
  const ultimo = total - 1;
  switch (padrao) {
    case "fiel": return i >= ultimo - 1 ? true : aleatorio() < 0.9;
    case "vezes": return aleatorio() < 0.5;
    case "falta1": return i < ultimo;
    case "falta2": return i < ultimo - 1;
    case "sumiu": return i < ultimo - 3;
    case "familia_sumiu": return i < ultimo - 2;
    case "visitante_novo": return i === ultimo;
    case "visitante_sumiu": return i === ultimo - 3;
    default: return false;
  }
}

async function main() {
  const { values } = parseArgs({ options: { igreja: { type: "string" }, confirmar: { type: "boolean", default: false } } });
  if (!values.igreja) throw new Error('Uso: pnpm demo:popular --igreja "<nome>" --confirmar');

  const { db } = await import("../src/server/db");
  const s = await import("../src/server/db/schema");
  const { semAcento, hojeNoFuso, ultimaOcorrencia, somarDias, normalizarWhatsapp } = await import("../src/server/texto");
  const { resolverCargos } = await import("../src/server/cargos");
  const { eq, sql } = await import("drizzle-orm");

  const todas = await db.select().from(s.igrejas);
  const alvo = todas.filter((i) => semAcento(i.nome).includes(semAcento(values.igreja!)));
  if (alvo.length !== 1) throw new Error(`Igreja não encontrada ou ambígua. Existentes: ${todas.map((i) => i.nome).join(", ")}`);
  const igreja = alvo[0];
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.pessoas).where(eq(s.pessoas.igrejaId, igreja.id));
  if (n > 0) throw new Error(`"${igreja.nome}" já tem ${n} pessoas. O demo só roda em igreja vazia.`);
  const [tipo] = await db.select().from(s.tiposEncontro).where(eq(s.tiposEncontro.igrejaId, igreja.id)).limit(1);
  if (!tipo) throw new Error("Igreja sem culto configurado.");
  const total = FAMILIAS.reduce((t, f) => t + f[1].length, 0);
  console.log(`Igreja: ${igreja.nome}. Vai criar ${total} pessoas fictícias e 10 domingos de chamada.`);
  if (!values.confirmar) return console.log("Prévia. Rode com --confirmar.");

  let semente = 7;
  const aleatorio = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  const hoje = hojeNoFuso(igreja.fuso);
  const ultimoDomingo = ultimaOcorrencia(somarDias(hoje, -1), tipo.diaSemana);
  const datas = Array.from({ length: 10 }, (_, i) => somarDias(ultimoDomingo, -7 * (9 - i)));
  const mapaCargos = await resolverCargos(db, igreja.id, FAMILIAS.flatMap((f) => f[1].map((p) => p[4] ?? "")).filter(Boolean));

  const criadas: { id: string; padrao: string }[] = [];
  let tel = 1000;
  for (const [familia, membros] of FAMILIAS) {
    const [f] = await db.insert(s.familias).values({ igrejaId: igreja.id, nome: familia }).returning();
    for (const [nome, parentesco, situacao, padrao, cargo] of membros) {
      const [p] = await db
        .insert(s.pessoas)
        .values({
          igrejaId: igreja.id,
          familiaId: f.id,
          nome,
          parentesco,
          situacao: situacao as "membro",
          whatsapp: normalizarWhatsapp(`11 9${8000 + (tel += 37)}-${1000 + tel}`),
          aniversarioDia: 1 + Math.floor(aleatorio() * 28),
          aniversarioMes: 1 + Math.floor(aleatorio() * 12),
          observacao: "Dados de demonstração",
          criadoEm: new Date(`${datas[0]}T00:00:00Z`),
        })
        .returning({ id: s.pessoas.id });
      if (cargo) await db.insert(s.pessoaCargos).values({ pessoaId: p.id, cargoId: mapaCargos.get(semAcento(cargo))!, igrejaId: igreja.id });
      criadas.push({ id: p.id, padrao });
    }
  }
  for (const [i, data] of datas.entries()) {
    const [e] = await db
      .insert(s.encontros)
      .values({ igrejaId: igreja.id, tipoId: tipo.id, data, status: "fechada", fechadaEm: new Date(), ultimaMarcacaoEm: new Date() })
      .onConflictDoNothing()
      .returning();
    if (!e) continue;
    const presentes = criadas.filter((p) => presencaNoDomingo(p.padrao, i, datas.length, aleatorio));
    if (presentes.length) await db.insert(s.presencas).values(presentes.map((p) => ({ encontroId: e.id, pessoaId: p.id, igrejaId: igreja.id, marcadaPor: "demo" })));
  }
  console.log(`✓ Pronto: ${criadas.length} pessoas e ${datas.length} chamadas (${datas[0]} a ${datas.at(-1)}).`);
  process.exit(0);
}

main().catch((e) => {
  console.error("Erro:", e instanceof Error ? e.message : e);
  process.exit(1);
});
