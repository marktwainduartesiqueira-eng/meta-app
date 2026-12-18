import { describe, expect, it } from "vitest";
import { cidadeNoCampus, dicaDeCampus, normalizar, pontuacaoCampus, similaridadeNomes } from "./texto";

describe("normalizar", () => {
  it("tira acento, pontuação e excesso de espaço", () => {
    expect(normalizar("  São  Luíz-MA | CEP: 65056-470 ")).toBe("SAO LUIZ MA CEP 65056 470");
    expect(normalizar("Cittá")).toBe("CITTA");
  });
});

describe("cidadeNoCampus — a cidade é procurada só no campus", () => {
  it("acha a cidade com estado colado (“/RJ”, “- SP”, “-MA”)", () => {
    expect(cidadeNoCampus("RIO DE JANEIRO", "Campus Cittá - Rio de Janeiro/RJ (1108141)")).toBe(true);
    expect(cidadeNoCampus("ARAPONGAS", "Campus Principal - Arapongas / PR")).toBe(true);
    expect(cidadeNoCampus("SÃO LUÍS", "CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470")).toBe(true);
  });
  it("tolera grafia: Lauro Freitas / Lauro de Freitas, São Luíz / São Luís, acento e caixa", () => {
    expect(cidadeNoCampus("LAURO DE FREITAS", "Campus - Lauro Freitas/BA (105059)")).toBe(true);
    expect(cidadeNoCampus("SÃO LUÍS", "Campus Renascença - São Luíz/MA")).toBe(true);
    expect(cidadeNoCampus("SãO LUíS", "CAMPUS - SÃO LUÍS/MA")).toBe(true);
    expect(cidadeNoCampus("ARACAJU", "Campus - Estância - Aracajú/SE (518)")).toBe(true);
  });
  it("ignora o código entre parênteses, o CEP e o que vem depois de |", () => {
    expect(cidadeNoCampus("MACEIÓ", "Campus Maceió (1108141)")).toBe(true);
    expect(cidadeNoCampus("MACAPÁ", "Campus Maceió | Macapá CEP 65056470")).toBe(false);
  });
  it("compara palavras inteiras e em sequência (não acha “Rio” em “Riozinho”, nem “Santa Cruz” em “Santa Luzia Cruz”)", () => {
    expect(cidadeNoCampus("RIO", "Campus Riozinho")).toBe(false);
    expect(cidadeNoCampus("SANTA CRUZ", "Campus Santa Luzia Cruz")).toBe(false);
  });
  it("não acha cidade que só está no nome da IES (o campus não a cita)", () => {
    // O nome da IES é "Centro Universitário de Mineiros", mas o campus Trindade não é em Mineiros.
    expect(cidadeNoCampus("MINEIROS", "Campus Trindade (1103533)")).toBe(false);
    expect(cidadeNoCampus("MINEIROS", "Campus Mineiros (1040930)")).toBe(true);
  });
  it("cidade vazia nunca casa", () => {
    expect(cidadeNoCampus("", "Campus Central")).toBe(false);
  });
});

describe("dicaDeCampus (lista do MEC)", () => {
  it("usa o trecho depois do “ - ” como dica de desempate", () => {
    expect(dicaDeCampus("UNIVERSIDADE ESTÁCIO DE SÁ - CITTÁ")).toBe("CITTÁ");
    expect(dicaDeCampus("UNIVERSIDADE TIRADENTES - CAMPUS ARACAJU FAROLÂNDIA")).toBe("CAMPUS ARACAJU FAROLÂNDIA");
  });
  it("vazio quando não há “ - ”", () => {
    expect(dicaDeCampus("FACULDADE SEM HIFEN")).toBe("");
  });
});

describe("similaridadeNomes", () => {
  it("nomes iguais valem 1, mesmo com caixa, acento e palavras pequenas diferentes", () => {
    expect(similaridadeNomes("FACULDADE ÔMEGA DE FREITAS", "Faculdade Omega Freitas")).toBe(1);
  });
  it("aceita sigla e “Novo nome” na base", () => {
    expect(similaridadeNomes("CENTRO UNIVERSITÁRIO DE MINEIROS", "Centro Universitário de Mineiros - UNIFIMES (4396)")).toBe(1);
    expect(
      similaridadeNomes(
        "AFYA FACULDADE DE CIÊNCIAS MÉDICAS DE GARANHUNS",
        "FACULDADE DE MEDICINA DE GARANHUNS // Novo nome: Afya Faculdade de Ciências Médicas de Garanhuns - AFYA GARANHUNS",
      ),
    ).toBeGreaterThanOrEqual(0.9);
  });
  it("faculdades diferentes ficam bem abaixo", () => {
    expect(similaridadeNomes("FACULDADE ALFA DE SAÚDE", "FACULDADE BETA DO NORTE")).toBeLessThan(0.5);
    expect(similaridadeNomes("UNIVERSIDADE ZETA", "")).toBe(0);
  });
});

describe("pontuacaoCampus — desempate pelo nome do campus", () => {
  const args = (dica: string, campus: string) => pontuacaoCampus(dica, campus, "UNIVERSIDADE ESTÁCIO DE SÁ", "RIO DE JANEIRO");
  it("o campus certo pontua e o outro não", () => {
    expect(args("CITTÁ", "Campus Cittá - Rio de Janeiro/RJ (1108141)")).toBe(1);
    expect(args("CITTÁ", "Campus Vista Carioca - rio de Janeiro/RJ (1129356)")).toBe(0);
  });
  it("palavras do nome da IES e da cidade não contam como dica", () => {
    expect(pontuacaoCampus("UNIVERSIDADE CEUMA - UNICEUMA - CAMPUS RENASCENÇA", "Campus Renascença - São Luíz/MA", "UNIVERSIDADE CEUMA", "SÃO LUÍS")).toBe(0.5);
  });
  it("sem dica útil devolve null (campus não desempata)", () => {
    expect(args("UNIDADE SEDE", "Campus Aracaju - Centro")).toBeNull();
    expect(args("", "Campus Qualquer")).toBeNull();
  });
  it("grafias com Z/S e o estado colado não atrapalham a comparação", () => {
    expect(pontuacaoCampus("TURU", "CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470", "UNIVERSIDADE CEUMA", "SÃO LUÍS")).toBe(1);
  });
});
