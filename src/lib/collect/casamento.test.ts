import { describe, expect, it } from "vitest";
import * as T from "./template";
import { indexTemplate, matchToTemplate, type MatchResult } from "./template";
import type { SheetCollection } from "./types";
import { BASE_AC, FAC, abaBase, faculdade, linha } from "./__fixtures__/planilhas";

/*
 * Casamento da faculdade (lista do MEC) com a linha da planilha-base. Seção 7 do PRD
 * "Casamento de faculdades na coleta". Fixtures anônimas em __fixtures__/planilhas.ts.
 *
 * Etapa 1 (testes primeiro): os de REGRESSÃO passam hoje e devem continuar passando; os NOVOS falham
 * hoje e passam ao fim das etapas 2 e 3.
 */

const idx = indexTemplate([abaBase("AC", BASE_AC)]);
const casa = (c: SheetCollection) => matchToTemplate(c, idx);

/** Campos que o PRD acrescenta ao resultado (ainda não existem no tipo atual). */
const extra = (m: MatchResult) => m as MatchResult & { method?: string };
const status = (m: MatchResult) => m.status as string;

describe("REGRESSÃO — o que casa hoje continua casando, na mesma linha", () => {
  it("códigos de IES e de curso iguais casam automático", () => {
    const m = casa(FAC.codigosIguais);
    expect(status(m)).toBe("auto");
    expect(m.entry?.cursoCodigo).toBe("200");
    expect(m.entry?.campus).toContain("Alfaville");
  });

  it("IES igual, código do curso diferente e cidade única no campus casa automático", () => {
    const m = casa(FAC.cursoMudou);
    expect(status(m)).toBe("auto");
    expect(m.entry?.iesCodigo).toBe("110");
    expect(m.entry?.campus).toContain("Gamaville");
  });

  it("faculdade que não existe na base vai para revisar, com as 5 sugestões", () => {
    const m = casa(FAC.inexistente);
    expect(status(m)).toBe("revisar");
    expect(m.entry).toBeNull();
    expect(m.reason).toBe("FACULDADE NÃO CORRESPONDIDA");
    expect(m.suggestions.length).toBeLessThanOrEqual(5);
  });

  it("modalidade desconhecida continua indo para revisar", () => {
    const m = casa({ ...FAC.codigosIguais, modality: null });
    expect(status(m)).toBe("revisar");
    expect(m.reason).toBe("MODALIDADE NÃO RECONHECIDA");
  });

  it("linhas de estrutura da planilha (Estado, Mesorregião, TOTAL) nunca viram faculdade", () => {
    expect(idx.entries.some((e) => /ESTADO:|MESORREGI|TOTAL/i.test(`${e.iesNome} ${e.campus}`))).toBe(false);
  });
});

describe("NOVO — linhas da base sem código passam a ser indexadas (ação 1)", () => {
  it("linha sem NENHUM código casa por nome da IES, estado e cidade, e fica marcada como casada por nome", () => {
    const m = casa(FAC.semCodigo);
    expect(status(m)).toBe("auto");
    expect(m.entry?.campus).toContain("Palmeira");
    // Nunca silencioso: o app precisa saber que não foi por código.
    expect(extra(m).method).toBe("nome");
  });

  it("linha com código da IES mas sem código do curso também passa a ser considerada", () => {
    const m = casa(FAC.saoLuis);
    expect(status(m)).toBe("auto");
    expect(m.entry?.iesCodigo).toBe("120");
  });

  it("as linhas de estrutura continuam fora do índice mesmo com a indexação ampliada", () => {
    const todas = indexTemplate([abaBase("AC", BASE_AC)]).entries;
    // Há mais linhas do que as com os dois códigos (as sem código entram), mas nenhuma é "Estado:", "Mesorregião:" ou "TOTAL".
    expect(todas.length).toBeGreaterThan(8);
    expect(todas.some((e) => /ESTADO:|MESORREGI|TOTAL/i.test(`${e.iesNome} ${e.campus}`))).toBe(false);
  });
});

describe("NOVO — cidade com grafia diferente (ação 2)", () => {
  it("“SÃO LUÍS” casa com “São Luíz”", () => {
    const m = casa(FAC.saoLuis);
    expect(status(m)).toBe("auto");
    expect(m.entry?.campus).toMatch(/Turu/i);
  });

  it("“LAURO DE FREITAS” casa com “Lauro Freitas”", () => {
    const m = casa(FAC.lauroDeFreitas);
    expect(status(m)).toBe("auto");
    expect(m.entry?.campus).toContain("Lauro Freitas");
  });
});

describe("NOVO — a cidade é procurada só no campus (ação 4.1)", () => {
  it("IES com a cidade no nome não gera mais empate falso (Marialva x Sarandi)", () => {
    const m = casa(FAC.marialva);
    expect(m.reason).not.toBe("VÁRIAS LINHAS COM A MESMA IES E MUNICÍPIO");
    expect(status(m)).toBe("auto");
    expect(m.entry?.campus).toContain("Marialva");
  });
});

describe("NOVO — desempate pelo nome do campus (ação 3)", () => {
  it("duas linhas da mesma IES e cidade são desempatadas pelo campus", () => {
    const citta = casa(FAC.zetaCitta);
    const vista = casa(FAC.zetaVista);
    expect(status(citta)).toBe("auto");
    expect(citta.entry?.campus).toMatch(/Cittá/i);
    expect(status(vista)).toBe("auto");
    expect(vista.entry?.campus).toMatch(/Vista Carioca/i);
  });

  it("se o campus não desempata, vai para revisar com as sugestões", () => {
    const m = casa(FAC.kappaSede);
    expect(status(m)).toBe("revisar");
    expect(m.entry).toBeNull();
    expect(m.suggestions.length).toBeGreaterThanOrEqual(2);
  });

  it("linha duplicada na base (mesma IES, curso e campus) nunca casa sozinha", () => {
    const m = casa(FAC.iotaQuixada);
    expect(status(m)).toBe("revisar");
  });
});

describe("NOVO — nível “provável” (ação 5)", () => {
  it("IES com uma única linha no estado vira “provável” e pede confirmação", () => {
    const m = casa(FAC.lambdaBelem);
    expect(status(m)).toBe("provavel");
    expect(m.entry?.iesCodigo).toBe("170");
  });
});

describe("NOVO — regras de segurança", () => {
  it("estado diferente nunca casa, mesmo com o nome idêntico", () => {
    const m = casa(FAC.sigmaOutroEstado);
    expect(status(m)).not.toBe("auto");
    expect(m.entry?.uf).not.toBe("SP");
  });

  it("uma linha da base nunca recebe duas faculdades: vence o melhor casamento, o outro vai para revisar", () => {
    const matchAll = (T as unknown as Record<string, unknown>)["matchAllToTemplate"] as
      | ((cs: SheetCollection[], i: T.TemplateIndex) => MatchResult[])
      | undefined;
    expect(typeof matchAll, "matchAllToTemplate ainda não existe").toBe("function");
    const [exata, outro] = matchAll!([FAC.tauExata, FAC.tauOutroCurso], idx);
    expect(status(exata)).toBe("auto");
    expect(exata.entry?.cursoCodigo).toBe("270");
    expect(status(outro)).toBe("revisar");
    expect(outro.entry).toBeNull();
  });

  it("a mesma resolução em lote não muda quem já casa sozinho (regressão em lote)", () => {
    const matchAll = (T as unknown as Record<string, unknown>)["matchAllToTemplate"] as
      | ((cs: SheetCollection[], i: T.TemplateIndex) => MatchResult[])
      | undefined;
    expect(typeof matchAll, "matchAllToTemplate ainda não existe").toBe("function");
    const lote = [FAC.codigosIguais, FAC.cursoMudou, FAC.inexistente];
    const emLote = matchAll!(lote, idx);
    lote.forEach((c, i) => {
      const sozinho = casa(c);
      expect(status(emLote[i])).toBe(status(sozinho));
      expect(emLote[i].entry?.rowIndex).toBe(sozinho.entry?.rowIndex);
    });
  });
});

describe("NOVO — o app nunca altera a base", () => {
  it("indexar e casar não muda as linhas da planilha-base", () => {
    const aba = abaBase("AC", BASE_AC);
    const antes = JSON.stringify(aba.rows);
    const i = indexTemplate([aba]);
    casa(FAC.codigosIguais);
    for (const c of Object.values(FAC)) matchToTemplate(c, i);
    expect(JSON.stringify(aba.rows)).toBe(antes);
  });
});

describe("Cidade no nome da IES da base: só como último recurso (ajuste aprovado na etapa 2)", () => {
  // Reproduz as 5 faculdades que casavam só porque o nome da IES da base cita a cidade (Itabuna, Lorena...).
  const base = indexTemplate([
    abaBase("AC", [
      // O campus NÃO cita a cidade; o nome da IES cita. Um único candidato da IES 400 em SP.
      linha("SP", "FACULDADE SANTO ANTÔNIO DE ITAPEVA (400)", "Campus Principal - Avenida Central (410)"),
      // IES 401 em SP: duas linhas cuja IES cita a cidade, e nenhum campus a cita → ambíguo.
      linha("SP", "FACULDADE DE ITARARÉ (401)", "Campus Norte (420)"),
      linha("SP", "FACULDADE DE ITARARÉ (401)", "Campus Sul (421)"),
      // IES 402: um campus cita a cidade; o outro só tem a cidade no nome da IES → o campus manda (sem empate).
      linha("SP", "FACULDADE DE PIRACAIA (402)", "Campus Piracaia (430)"),
      linha("SP", "FACULDADE DE PIRACAIA (402)", "Campus Bragança (431)"),
    ]),
  ]);
  const f = (iesNome: string, iesCodigo: string, municipio: string, uf = "SP") =>
    faculdade({ uf, municipio, iesNome, iesCodigo, cursoCodigo: "999", campus: `${iesNome} - SEDE` });

  it("um único candidato da mesma IES e estado, com a cidade só no nome da IES, ainda casa", () => {
    const m = matchToTemplate(f("FACULDADE SANTO ANTÔNIO DE ITAPEVA", "400", "ITAPEVA"), base);
    expect(status(m)).toBe("auto");
    expect(m.entry?.cursoCodigo).toBe("410");
  });

  it("dois candidatos que só citam a cidade no nome da IES vão para revisar (nunca chuta)", () => {
    const m = matchToTemplate(f("FACULDADE DE ITARARÉ", "401", "ITARARÉ"), base);
    expect(status(m)).toBe("revisar");
    expect(m.entry).toBeNull();
    expect(m.reason).toBe("VÁRIAS LINHAS COM A MESMA IES E MUNICÍPIO");
  });

  it("se um campus cita a cidade, ele manda e o nome da IES não é consultado", () => {
    const m = matchToTemplate(f("FACULDADE DE PIRACAIA", "402", "PIRACAIA"), base);
    expect(status(m)).toBe("auto");
    expect(m.entry?.cursoCodigo).toBe("430");
  });

  it("estado diferente nunca casa, nem pelo nome da IES", () => {
    const m = matchToTemplate(f("FACULDADE SANTO ANTÔNIO DE ITAPEVA", "400", "ITAPEVA", "MG"), base);
    expect(status(m)).toBe("revisar");
    expect(m.entry).toBeNull();
  });
});

describe("Nível “provável” pelo campus (IES renomeada, outro código)", () => {
  const base = indexTemplate([
    abaBase("AC", [
      linha("RJ", "FACULDADE DE MEDICINA OESTE - FMO (475)", "Campus Barão do Rio Branco - Petrópolis/RJ (657924)"),
      linha("RJ", "FACULDADE DE MEDICINA OESTE - FMO (475)", "Campus Sede - Petrópolis/RJ (657925)"),
      // Duas IES diferentes com o mesmo campus na mesma cidade: ambíguo.
      linha("MG", "FACULDADE UM (601)", "Campus Vale do Sol - Pouso Alto/MG (700)"),
      linha("MG", "FACULDADE DOIS (602)", "Campus Vale do Sol - Pouso Alto/MG (701)"),
    ]),
  ]);
  const novo = (campus: string, uf = "RJ", municipio = "PETRÓPOLIS", nome = "CENTRO UNIVERSITÁRIO NOVO NOME") =>
    faculdade({ uf, municipio, iesNome: nome, iesCodigo: "1080", cursoCodigo: "999", campus: `${nome} - ${campus}` });

  it("mesmo campus e cidade, IES com outro código: provável (nunca automático), marcado como casado por campus", () => {
    const m = matchToTemplate(novo("CAMPUS BARÃO DO RIO BRANCO - PETRÓPOLIS/RJ"), base);
    expect(status(m)).toBe("provavel");
    expect(m.entry?.campus).toContain("Barão do Rio Branco");
    expect(extra(m).method).toBe("campus");
  });

  it("campus genérico (“Campus Sede”) não basta", () => {
    const m = matchToTemplate(novo("CAMPUS SEDE"), base);
    expect(status(m)).toBe("revisar");
  });

  it("estado diferente nunca casa pelo campus", () => {
    const m = matchToTemplate(novo("CAMPUS BARÃO DO RIO BRANCO - PETRÓPOLIS/RJ", "SP"), base);
    expect(status(m)).toBe("revisar");
    expect(m.entry).toBeNull();
  });

  it("duas IES diferentes com o mesmo campus na cidade: revisar", () => {
    const m = matchToTemplate(novo("CAMPUS VALE DO SOL - POUSO ALTO/MG", "MG", "POUSO ALTO"), base);
    expect(status(m)).toBe("revisar");
  });
});
