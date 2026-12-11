import { describe, expect, it } from "vitest";
import { costumaVir, leituraDaFamilia, nivelDeFalta, sequenciaDeFaltas, tinhaHabito } from "@/server/regras/frequencia";

const V = true, F = false;

describe("sequência de faltas", () => {
  it("conta só as faltas seguidas mais recentes", () => {
    expect(sequenciaDeFaltas([V, F, V, F, F])).toBe(2);
    expect(sequenciaDeFaltas([V, V])).toBe(0);
    expect(sequenciaDeFaltas([])).toBe(0);
  });
});

describe("tinha o hábito de vir", () => {
  it("frequentador fiel que sumiu tinha o hábito", () => {
    expect(tinhaHabito([V, V, V, V, V, F, F, F], "membro")).toBe(true);
  });
  it("quem vem às vezes não conta como hábito", () => {
    expect(tinhaHabito([V, F, F, V, F, F, F, F, F], "frequentador")).toBe(false);
  });
  it("funciona já nas primeiras semanas (proporcional)", () => {
    expect(tinhaHabito([V, V, V, F, F], "membro")).toBe(true);
    expect(tinhaHabito([V, F], "membro")).toBe(false); // 1 presença só não é hábito
  });
  it("visitante nunca conta", () => {
    expect(tinhaHabito([V, V, V, V, V, V, F], "visitante")).toBe(false);
  });
});

describe("nível da falta", () => {
  it("separa faltou hoje, dois domingos e sumiu", () => {
    expect(nivelDeFalta([V, V, F])).toBe("faltou_hoje");
    expect(nivelDeFalta([V, F, F])).toBe("faltou_dois");
    expect(nivelDeFalta([V, F, F, F, F])).toBe("sumiu");
    expect(nivelDeFalta([F, V])).toBeNull();
  });
});

describe("costuma vir (pré-marcação da chamada)", () => {
  it("pré-marca quem veio 3+ das últimas 6 e não sumiu", () => {
    expect(costumaVir([V, V, V, F, V, V])).toBe(true);
    expect(costumaVir([V, V, V, F, F, F])).toBe(false);
    expect(costumaVir([F, F, F, F, V, V])).toBe(false);
  });
});

describe("leitura da família", () => {
  const fiel = (ultimo: boolean) => ({ historico: [V, V, V, V, V, V, V, ultimo], situacao: "membro" as const });
  it("família toda faltou", () => {
    expect(leituraDaFamilia([fiel(false), fiel(false)])).toBe("familia_toda");
  });
  it("a família veio, só a pessoa faltou", () => {
    expect(leituraDaFamilia([fiel(true), fiel(false)])).toBe("so_a_pessoa");
  });
  it("sem família com hábito", () => {
    expect(leituraDaFamilia([])).toBe("sem_familia");
  });
});
