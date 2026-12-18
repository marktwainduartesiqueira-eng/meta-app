import { describe, expect, it } from "vitest";
import { chaveCidade, cidadeNoCampus, dicaDeCampus, limparCampus, normalizar, palavrasUteis } from "./texto";

describe("normalizar e palavras úteis", () => {
  it("tira acento, pontuação e excesso de espaço", () => {
    expect(normalizar("  São  Luíz-MA | CEP: 65056-470 ")).toBe("SAO LUIZ MA CEP 65056 470");
    expect(normalizar("Cittá")).toBe("CITTA");
  });
  it("ignora de, da, do, e, campus, unidade, sede e polo", () => {
    expect(palavrasUteis("Campus Sede da Universidade de Santa Cruz")).toEqual(["UNIVERSIDADE", "SANTA", "CRUZ"]);
    expect(palavrasUteis("Unidade Polo Central")).toEqual(["CENTRAL"]);
  });
});

describe("chaveCidade — grafias da mesma cidade", () => {
  it("“São Luíz” = “São Luís”", () => {
    expect(chaveCidade("São Luíz")).toBe(chaveCidade("SÃO LUÍS"));
  });
  it("“Lauro Freitas” = “Lauro de Freitas”", () => {
    expect(chaveCidade("Lauro Freitas")).toBe(chaveCidade("LAURO DE FREITAS"));
  });
  it("acentos e caixa não importam (a lista do MEC traz “SãO LUíS”)", () => {
    expect(chaveCidade("SãO LUíS")).toBe(chaveCidade("São Luís"));
    expect(chaveCidade("Aracajú")).toBe(chaveCidade("ARACAJU"));
  });
  it("cidades diferentes continuam diferentes", () => {
    expect(chaveCidade("Santa Cruz do Sul")).not.toBe(chaveCidade("Santa Cruz"));
    expect(chaveCidade("Maceió")).not.toBe(chaveCidade("Macapá"));
  });
});

describe("limparCampus", () => {
  it("remove códigos entre parênteses, CEP e o que vem depois de |", () => {
    expect(limparCampus("Campus Cittá - Rio de Janeiro/RJ (1108141)")).toBe("Campus Cittá - Rio de Janeiro/RJ");
    expect(limparCampus("CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470")).toBe("CAMPUS TURU (SEDE): São Luíz-MA");
    expect(limparCampus("Campus - Estância - Aracajú/SE (518)")).toBe("Campus - Estância - Aracajú/SE");
  });
});

describe("cidadeNoCampus — a cidade é procurada só no campus", () => {
  it("acha a cidade com estado colado (“/RJ”, “- SP”, “-MA”)", () => {
    expect(cidadeNoCampus("RIO DE JANEIRO", "Campus Cittá - Rio de Janeiro/RJ (1108141)")).toBe(true);
    expect(cidadeNoCampus("ARAPONGAS", "Campus Principal - Arapongas / PR")).toBe(true);
    expect(cidadeNoCampus("SÃO LUÍS", "CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470")).toBe(true);
  });
  it("tolera grafia: Lauro Freitas / Lauro de Freitas", () => {
    expect(cidadeNoCampus("LAURO DE FREITAS", "Campus - Lauro Freitas/BA (105059)")).toBe(true);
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

import { palavrasDeLugar, pontuacaoCampus, similaridadeNomes } from "./texto";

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
  it("palavrasDeLugar unifica Z/S e tira o estado colado", () => {
    expect(palavrasDeLugar("CAMPUS TURU (SEDE): São Luíz-MA | CEP 65056470")).toEqual(["TURU", "SAO", "LUIS", "MA"]);
  });
});
