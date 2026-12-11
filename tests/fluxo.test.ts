/**
 * Fluxo completo no banco: importar membros com cargos, chamadas de vários domingos,
 * quem não veio (com leitura da família), link da chamada e permissões por papel.
 * Roda num Postgres local (TEST_DATABASE_URL). Sem ele, é pulado.
 */
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { beforeAll, describe, expect, it } from "vitest";

const URL_TESTE = process.env.TEST_DATABASE_URL;
const descrever = URL_TESTE ? describe : describe.skip;

descrever("fluxo de membresia, chamada e faltas", () => {
  let s: typeof import("@/server/igrejas") &
    typeof import("@/server/pessoas") &
    typeof import("@/server/encontros") &
    typeof import("@/server/faltas") &
    typeof import("@/server/cargos") &
    typeof import("@/server/importacao");
  let pg: Client;
  const dono = { id: randomUUID(), email: "dono@teste.com", nome: "Dono" };
  const pastor = { id: randomUUID(), email: "pastor@teste.com", nome: "Pastor" };
  let igrejaId = "";
  const ctx = (papel: "pastor" | "ministerio" | "lider" | "administrativo" | "tesouraria" = "pastor") => ({ usuario: pastor, igrejaId, papel });

  beforeAll(async () => {
    pg = new Client({ connectionString: URL_TESTE });
    await pg.connect();
    await pg.query("drop schema if exists public cascade; create schema public; drop schema if exists neon_auth cascade; drop schema if exists drizzle cascade;");
    await pg.query(`create schema neon_auth; create table neon_auth."user" (id uuid primary key, name text, email text);`);
    const pasta = path.resolve(import.meta.dirname, "../drizzle");
    for (const arquivo of readdirSync(pasta).filter((a) => a.endsWith(".sql")).sort()) {
      for (const comando of readFileSync(path.join(pasta, arquivo), "utf8").split("--> statement-breakpoint")) {
        if (comando.trim()) await pg.query(comando);
      }
    }
    process.env.DATABASE_URL = URL_TESTE;
    s = {
      ...(await import("@/server/igrejas")),
      ...(await import("@/server/pessoas")),
      ...(await import("@/server/encontros")),
      ...(await import("@/server/faltas")),
      ...(await import("@/server/cargos")),
      ...(await import("@/server/importacao")),
    };
    const igreja = await s.criarIgreja(dono, { nome: "Igreja Teste" });
    igrejaId = igreja.id;
  });

  it("igreja nova já vem com os cargos da Metodista Livre", async () => {
    const lista = await s.listarCargos(ctx());
    expect(lista.map((c) => c.nome)).toContain("Delegado");
    expect(lista.find((c) => c.nome === "Tesoureiro(a)")?.papelSugerido).toBe("tesouraria");
  });

  it("importa membros com família e cargos, e pula duplicados", async () => {
    const { registros } = s.lerTabela([
      ["nome", "whatsapp", "familia", "cargos", "situacao"],
      ["Ana Souza", "11 98765-0001", "Souza", "Diácono", "membro"],
      ["João Souza", "11 98765-0002", "Souza", "Líder de jovens; Ecônomo", "membro"],
      ["Pedro Souza", "", "Souza", "", ""],
      ["Carla Lima", "11 98765-0003", "Lima", "Cargo Novo Inventado", "membro"],
      ["Bruno Lima", "", "Lima", "", "membro"],
      ["Ana Souza", "", "", "", ""],
    ]);
    const r = await s.importarPessoas(ctx(), registros, { situacaoPadrao: "membro", origem: "csv" });
    expect(r.importadas).toBe(5);
    expect(r.puladas).toHaveLength(1);
    const joao = (await s.listarPessoas(ctx(), { busca: "joao" }))[0];
    expect(joao.cargos).toContain("Líder de jovens");
    expect(joao.familia).toBe("Souza");
    const novos = await s.listarCargos(ctx());
    expect(novos.map((c) => c.nome)).toContain("Cargo Novo Inventado");
  });

  it("tesouraria vê mas não importa; líder não muda situação", async () => {
    await expect(s.importarPessoas(ctx("tesouraria"), [], { situacaoPadrao: "membro", origem: "lista" })).rejects.toThrow(/acesso/);
    expect((await s.listarPessoas(ctx("tesouraria"))).length).toBe(5);
    const nova = await s.criarPessoa(ctx("lider"), { nome: "Teste Lider", situacao: "membro" });
    const ficha = await s.obterPessoa(ctx(), nova.id);
    expect(ficha.situacao).toBe("frequentador");
    await s.definirAtivo(ctx(), nova.id, false);
  });

  it("chamadas de 5 domingos e quem não veio com leitura da família", async () => {
    const pessoas = await s.listarPessoas(ctx());
    const id = (nome: string) => pessoas.find((p) => p.nome === nome)!.id;
    // Todo mundo cadastrado "antes" dos domingos
    await pg.query("update pessoas set criado_em = '2026-10-01' where igreja_id = $1", [igrejaId]);
    const [{ id: tipoId }] = (await pg.query("select id from tipos_encontro where igreja_id = $1", [igrejaId])).rows;
    const datas = ["2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22", "2026-11-29"];
    const acesso = { tipo: "usuario" as const, igrejaId, usuarioId: pastor.id, podeCorrigir: true };
    for (const [i, data] of datas.entries()) {
      const { rows: [e] } = await pg.query("insert into encontros (igreja_id, tipo_id, data) values ($1,$2,$3) returning id", [igrejaId, tipoId, data]);
      const ultimos = i >= 3;
      const presentes = ultimos ? [id("Ana Souza"), id("João Souza")] : pessoas.map((p) => p.id); // família Lima some; Pedro some
      for (const pid of presentes) await s.marcarPresenca(acesso, e.id, pid, true);
      await s.fecharChamada(acesso, e.id);
    }
    const r = await s.quemNaoVeio(ctx());
    expect(r.ultimo?.data).toBe("2026-11-29");
    const lima = r.cartoes.find((c) => c.familiaNome === "Lima");
    expect(lima?.familiaToda?.length).toBe(2);
    expect(lima?.nivel).toBe("faltou_dois");
    const pedro = r.cartoes.find((c) => c.pessoa.nome === "Pedro Souza");
    expect(pedro?.leitura).toBe("so_a_pessoa");
    expect(pedro?.quemDaFamiliaVeio).toEqual(expect.arrayContaining(["Ana", "João"]));

    await s.registrarContato(ctx(), [pedro!.pessoa.id], true);
    expect((await s.quemNaoVeio(ctx())).cartoes.find((c) => c.pessoa.nome === "Pedro Souza")?.jaFalei).toBe(true);
  });

  it("link da chamada: só vale com o token certo, marca e adiciona visitante; revogado para de valer", async () => {
    const token = await s.gerarLinkChamada(ctx());
    expect(await s.acessoPorLink("token-errado-com-mais-de-vinte-caracteres")).toBeNull();
    const acesso = (await s.acessoPorLink(token))!;
    expect(acesso.igrejaId).toBe(igrejaId);
    const [{ id: tipoId }] = (await pg.query("select id from tipos_encontro where igreja_id = $1", [igrejaId])).rows;
    const { rows: [e] } = await pg.query("insert into encontros (igreja_id, tipo_id, data) values ($1,$2,'2026-12-06') returning id", [igrejaId, tipoId]);
    const v = await s.adicionarVisitante(acesso, e.id, { nome: "visitante novo", whatsapp: "11 91111-2222", veioCom: "Ana Souza" });
    expect(v.nome).toBe("Visitante Novo");
    expect((await s.estadoDaChamada(acesso, e.id)).presentes).toContain(v.id);
    await s.fecharChamada(acesso, e.id);
    await expect(s.marcarPresenca(acesso, e.id, v.id, false)).rejects.toThrow(/fechada/);
    await s.revogarLinkChamada(ctx());
    expect(await s.acessoPorLink(token)).toBeNull();
  });

  it("chamada só aberta e sem marcação manual vira 'não feita' na rotina de segunda", async () => {
    const [{ id: tipoId }] = (await pg.query("select id from tipos_encontro where igreja_id = $1", [igrejaId])).rows;
    const { rows: [e] } = await pg.query("insert into encontros (igreja_id, tipo_id, data) values ($1,$2,'2026-10-25') returning id", [igrejaId, tipoId]);
    const pessoas = await s.listarPessoas(ctx());
    await pg.query("insert into presencas (encontro_id, pessoa_id, igreja_id, marcada_por) values ($1,$2,$3,'pre')", [e.id, pessoas[0].id, igrejaId]);
    await s.fecharChamadasVencidas(new Date("2026-12-07T15:00:00Z"));
    const { rows: [depois] } = await pg.query("select status, (select count(*) from presencas where encontro_id = $1)::int as n from encontros where id = $1", [e.id]);
    expect(depois).toEqual({ status: "nao_feita", n: 0 });
  });

  it("outra igreja não enxerga nada desta", async () => {
    const outra = await s.criarIgreja(dono, { nome: "Outra" });
    const ctxOutra = { usuario: pastor, igrejaId: outra.id, papel: "pastor" as const };
    expect(await s.listarPessoas(ctxOutra)).toHaveLength(0);
    const umaPessoa = (await s.listarPessoas(ctx()))[0];
    await expect(s.obterPessoa(ctxOutra, umaPessoa.id)).rejects.toThrow(/não encontrada/);
    const { encontro } = await s.encontroDaVez(outra.id);
    const acessoOutra = { tipo: "usuario" as const, igrejaId: outra.id, usuarioId: pastor.id, podeCorrigir: true };
    await expect(s.marcarPresenca(acessoOutra, encontro.id, umaPessoa.id, true)).rejects.toThrow(/não encontrada/);
    expect((await s.quemNaoVeio(ctxOutra)).cartoes).toHaveLength(0);
  });
});
