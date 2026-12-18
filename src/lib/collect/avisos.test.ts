import { describe, expect, it } from "vitest";
import { indexTemplate } from "./template";
import type { FillItem } from "./fill-template";
import { BASE_AC, abaBase, linha } from "./__fixtures__/planilhas";

/*
 * Avisos da tela de coleta antes do download (seção 5 do PRD). As funções puras ficarão em
 * `src/lib/collect/avisos.ts` (etapa 4). Etapa 1: estes testes definem o contrato e FALHAM até lá.
 */

interface Avisos {
  diagnosticarBase(sheets: { name: string; rows: ReturnType<typeof abaBase>["rows"] }[]): {
    semCodigoIes: number;
    semCodigoCurso: number;
    semNenhumCodigo: number;
    duplicadas: { modalidade: string; iesCodigo: string; cursoCodigo: string; campus: string }[];
    abasSemTitulos: string[];
  };
  celulasPrevistas(
    index: ReturnType<typeof indexTemplate>,
    items: FillItem[],
  ): Record<string, { faculdades: number; celulas: number }>;
  resumirPorModalidade(porModalidade: Record<string, { faculdades: number; celulas: number }>): {
    modality: string;
    faculdades: number;
    celulas: number;
    alerta: boolean;
  }[];
  mensagemDownload(r: { faculdades: number; celulas: number; formulasPreservadas: number; alturasAjustadas: number }): string;
}

async function carregar(): Promise<Avisos> {
  const caminho = "./avisos"; // variável: o arquivo ainda não existe e o teste deve falhar com mensagem clara
  try {
    return (await import(/* @vite-ignore */ caminho)) as Avisos;
  } catch {
    throw new Error("src/lib/collect/avisos.ts ainda não existe (etapa 4 do PRD)");
  }
}

const valores: FillItem["values"] = {
  inscritos: 10, preSelecionados: 3, postergados: 0, desistentes: 0, reprovados: 0, posicaoUltimoChamado: 3, notaUltimoAprovado: 700,
};

describe("NOVO — diagnóstico da base ao carregar (seção 5.1)", () => {
  it("conta linhas de faculdade sem código da IES, sem código do curso e sem nenhum dos dois", async () => {
    const { diagnosticarBase } = await carregar();
    const d = diagnosticarBase([abaBase("AC", BASE_AC)]);
    // BASE_AC tem 16 faculdades (as 3 linhas de estrutura não contam): 12 com os dois códigos e
    // 4 sem algum. Categorias que não se sobrepõem, como no PRD (63 / 62 / 1).
    expect(d.semCodigoCurso).toBe(1); // Delta de São Luíz: tem (120), não tem código de curso
    expect(d.semNenhumCodigo).toBe(3); // Beta do Norte, Ômega de Freitas, Sigma
    expect(d.semCodigoIes).toBe(0);
  });

  it("lista as linhas duplicadas (mesma IES, mesmo curso e mesmo campus)", async () => {
    const { diagnosticarBase } = await carregar();
    const d = diagnosticarBase([abaBase("AC", BASE_AC)]);
    expect(d.duplicadas).toHaveLength(1);
    expect(d.duplicadas[0].iesCodigo).toBe("150");
    expect(d.duplicadas[0].modalidade).toBe("AC");
  });

  it("avisa as abas com colunas de coleta sem título (caso do CAD: F2:M2 vazios)", async () => {
    const { diagnosticarBase } = await carregar();
    const d = diagnosticarBase([
      abaBase("AC", BASE_AC),
      abaBase("CAD", [linha("SP", "FACULDADE ALFA DE SAÚDE (100)", "Campus Central (200) - Alfaville")], { semTitulos: true }),
    ]);
    expect(d.abasSemTitulos).toEqual(["CAD"]);
  });

  it("base completa não gera aviso de título", async () => {
    const { diagnosticarBase } = await carregar();
    expect(diagnosticarBase([abaBase("AC", BASE_AC)]).abasSemTitulos).toEqual([]);
  });
});

describe("NOVO — resumo por modalidade depois do download (seção 5.3)", () => {
  it("aba CAD sem títulos em F2:M2 grava 0 células e o resumo alerta", async () => {
    const { celulasPrevistas, resumirPorModalidade } = await carregar();
    const dados = [linha("SP", "FACULDADE ALFA DE SAÚDE (100)", "Campus Central (200) - Alfaville")];
    const index = indexTemplate([abaBase("AC", dados), abaBase("CAD", dados, { semTitulos: true })]);
    const entry = (m: "AC" | "CAD") => index.entries.find((e) => e.modality === m)!;
    const itens: FillItem[] = [
      { entry: entry("AC"), values: valores },
      { entry: entry("CAD"), values: valores },
    ];
    const resumo = resumirPorModalidade(celulasPrevistas(index, itens));
    const ac = resumo.find((r) => r.modality === "AC")!;
    const cad = resumo.find((r) => r.modality === "CAD")!;
    expect(ac.celulas).toBeGreaterThan(0);
    expect(ac.alerta).toBe(false);
    expect(cad.faculdades).toBe(1);
    expect(cad.celulas).toBe(0);
    expect(cad.alerta).toBe(true);
  });

  it("devolve as seis modalidades, na ordem oficial, mesmo as não enviadas", async () => {
    const { resumirPorModalidade } = await carregar();
    const r = resumirPorModalidade({ AC: { faculdades: 2, celulas: 14 } });
    expect(r.map((x) => x.modality)).toEqual(["AC", "AC - PPIQ", "AC - PcD", "CAD", "CAD - PPIQ", "CAD - PcD"]);
    expect(r.filter((x) => x.alerta)).toHaveLength(0);
  });
});

describe("NOVO — mensagem pós-download (seção 5, correção de texto)", () => {
  it("separa faculdades e células, com rótulos claros", async () => {
    const { mensagemDownload } = await carregar();
    const m = mensagemDownload({ faculdades: 538, celulas: 2212, formulasPreservadas: 0, alturasAjustadas: 4 });
    expect(m).toContain("538 faculdades");
    expect(m).toContain("2.212 células");
    expect(m).not.toMatch(/linhas preenchidas/);
  });

  it("singular quando há uma só faculdade", async () => {
    const { mensagemDownload } = await carregar();
    expect(mensagemDownload({ faculdades: 1, celulas: 7, formulasPreservadas: 0, alturasAjustadas: 0 })).toContain("1 faculdade,");
  });
});
