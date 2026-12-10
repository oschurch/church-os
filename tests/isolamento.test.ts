/**
 * Teste obrigatório: uma igreja nunca enxerga a outra, e convites só valem para o e-mail certo.
 * Roda num Postgres local (TEST_DATABASE_URL). Sem ele, o teste é pulado.
 */
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { beforeAll, describe, expect, it } from "vitest";

const URL_TESTE = process.env.TEST_DATABASE_URL;
const descrever = URL_TESTE ? describe : describe.skip;

descrever("isolamento entre igrejas", () => {
  let servicos: {
    criarIgreja: typeof import("@/server/igrejas").criarIgreja;
    igrejasDoUsuario: typeof import("@/server/igrejas").igrejasDoUsuario;
    dadosDaIgreja: typeof import("@/server/igrejas").dadosDaIgreja;
    convidarPastor: typeof import("@/server/convites").convidarPastor;
    aceitarConvite: typeof import("@/server/convites").aceitarConvite;
    convidarParaEquipe: typeof import("@/server/convites").convidarParaEquipe;
    listarEquipe: typeof import("@/server/equipe").listarEquipe;
  };

  beforeAll(async () => {
    const c = new Client({ connectionString: URL_TESTE });
    await c.connect();
    await c.query("drop schema if exists public cascade; create schema public; drop schema if exists neon_auth cascade;");
    // Imita a tabela de usuários do Neon Auth
    await c.query(`create schema neon_auth; create table neon_auth."user" (id uuid primary key, name text, email text);`);
    const pasta = path.resolve(__dirname, "../drizzle");
    for (const arquivo of readdirSync(pasta).filter((a) => a.endsWith(".sql")).sort()) {
      for (const comando of readFileSync(path.join(pasta, arquivo), "utf8").split("--> statement-breakpoint")) {
        if (comando.trim()) await c.query(comando);
      }
    }
    await c.end();
    process.env.DATABASE_URL = URL_TESTE;
    const igrejas = await import("@/server/igrejas");
    const convites = await import("@/server/convites");
    const equipe = await import("@/server/equipe");
    servicos = { ...igrejas, ...convites, ...equipe };
  });

  const dono = { id: randomUUID(), email: "dono@teste.com", nome: "Dono" };
  const pastorA = { id: randomUUID(), email: "pastor.a@teste.com", nome: "Pastor A" };
  const pastorB = { id: randomUUID(), email: "pastor.b@teste.com", nome: "Pastor B" };

  it("cada pastor só vê a própria igreja", async () => {
    const a = await servicos.criarIgreja(dono, { nome: "Igreja A" });
    const b = await servicos.criarIgreja(dono, { nome: "Igreja B" });
    const convA = await servicos.convidarPastor(dono, a.id, pastorA.email);
    const convB = await servicos.convidarPastor(dono, b.id, pastorB.email);
    await servicos.aceitarConvite(pastorA, convA.token);
    await servicos.aceitarConvite(pastorB, convB.token);

    const deA = await servicos.igrejasDoUsuario(pastorA.id);
    expect(deA.map((i) => i.nome)).toEqual(["Igreja A"]);

    const equipeA = await servicos.listarEquipe({ usuario: pastorA, igrejaId: a.id, papel: "pastor" });
    expect(equipeA.map((m) => m.usuarioId)).toEqual([pastorA.id]);

    const dadosA = await servicos.dadosDaIgreja({ usuario: pastorA, igrejaId: a.id, papel: "pastor" });
    expect(dadosA.igreja.nome).toBe("Igreja A");
    expect(dadosA.culto?.nome).toBe("Culto de domingo");
  });

  it("convite só vale para o e-mail convidado e só uma vez", async () => {
    const igreja = await servicos.criarIgreja(dono, { nome: "Igreja C" });
    const convite = await servicos.convidarPastor(dono, igreja.id, "Certo@Teste.com");
    const intruso = { id: randomUUID(), email: "outro@teste.com", nome: "Outro" };
    await expect(servicos.aceitarConvite(intruso, convite.token)).rejects.toThrow(/certo@teste.com/);

    const certo = { id: randomUUID(), email: "certo@teste.com", nome: "Certo" };
    await servicos.aceitarConvite(certo, convite.token);
    await expect(servicos.aceitarConvite(certo, convite.token)).rejects.toThrow(/não vale mais/);
  });

  it("só o pastor convida para a equipe", async () => {
    const igreja = await servicos.criarIgreja(dono, { nome: "Igreja D" });
    const membro = { id: randomUUID(), email: "equipe@teste.com", nome: "Equipe" };
    await expect(
      servicos.convidarParaEquipe({ usuario: membro, igrejaId: igreja.id, papel: "equipe" }, "x@teste.com", "equipe"),
    ).rejects.toThrow(/Só o pastor/);
  });
});
