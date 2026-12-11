import { describe, expect, it } from "vitest";
import { decodificarTexto, lerCsv, lerLista, lerTabela } from "@/server/importacao";
import { formatarWhatsapp, lerAniversario, nomeProprio, normalizarWhatsapp, ultimaOcorrencia } from "@/server/texto";

describe("telefone", () => {
  it("normaliza formatos comuns", () => {
    expect(normalizarWhatsapp("(11) 98765-4321")).toBe("5511987654321");
    expect(normalizarWhatsapp("+55 11 9 8765 4321")).toBe("5511987654321");
    expect(normalizarWhatsapp("011987654321")).toBe("5511987654321");
    expect(normalizarWhatsapp("1133334444")).toBe("551133334444");
    expect(normalizarWhatsapp("123")).toBeNull();
  });
  it("formata para leitura", () => {
    expect(formatarWhatsapp("5511987654321")).toBe("(11) 98765-4321");
  });
});

describe("aniversário", () => {
  it("aceita vários formatos", () => {
    expect(lerAniversario("15/03")).toEqual({ dia: 15, mes: 3, ano: null });
    expect(lerAniversario("15/03/1980")).toEqual({ dia: 15, mes: 3, ano: 1980 });
    expect(lerAniversario("1980-03-15")).toEqual({ dia: 15, mes: 3, ano: 1980 });
    expect(lerAniversario(29295)).toEqual({ dia: 15, mes: 3, ano: 1980 }); // serial do Excel
    expect(lerAniversario("32/13")).toBeNull();
  });
});

describe("nomes", () => {
  it("ajusta maiúsculas e preposições", () => {
    expect(nomeProprio("  MARIA  DA silva ")).toBe("Maria da Silva");
  });
});

describe("datas", () => {
  it("acha o último domingo", () => {
    expect(ultimaOcorrencia("2026-12-10", 0)).toBe("2026-12-06"); // quinta → domingo anterior
    expect(ultimaOcorrencia("2026-12-06", 0)).toBe("2026-12-06"); // no próprio domingo
  });
});

describe("planilha", () => {
  it("lê CSV do Excel brasileiro com ponto e vírgula e acentos em Latin-1", () => {
    const latin1 = new Uint8Array([...Buffer.from("Nome;Telefone;Família;Cargo\r\n", "latin1"), ...Buffer.from("José Antônio;11 98765-4321;Souza;Diácono; Ecônomo\r\n", "latin1")]);
    const texto = decodificarTexto(latin1);
    expect(texto).toContain("José");
    const { registros } = lerTabela(lerCsv(texto));
    expect(registros[0]).toMatchObject({ nome: "José Antônio", whatsapp: "5511987654321", familia: "Souza" });
  });
  it("entende colunas com outros nomes e cargos separados por vírgula", () => {
    const { registros } = lerTabela([
      ["Nome completo", "Celular", "Data de nascimento", "Status", "Cargos"],
      ["ana lima", "(11) 91234-5678", "02/07", "Membro", "Líder de jovens, Ecônomo"],
    ]);
    expect(registros[0]).toMatchObject({ nome: "Ana Lima", situacao: "membro", cargos: ["Líder de jovens", "Ecônomo"] });
  });
  it("avisa sem travar quando o dado é estranho", () => {
    const { registros } = lerTabela([["nome", "whatsapp"], ["Pedro", "123"]]);
    expect(registros[0].avisos).toContain("Telefone não reconhecido.");
  });
  it("sem coluna de nome dá erro claro", () => {
    expect(lerTabela([["telefone"], ["1"]]).erro).toMatch(/nome/);
  });
});

describe("lista colada", () => {
  it("separa nome e telefone e avisa duplas", () => {
    const r = lerLista("Maria José da Silva 11 98877-6655\nKaren e Diego Fontes\nSeu Raimundo");
    expect(r[0]).toMatchObject({ nome: "Maria José da Silva", whatsapp: "5511988776655" });
    expect(r[1].avisos[0]).toMatch(/2 pessoas/);
    expect(r).toHaveLength(3);
  });
});
