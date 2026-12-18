import { describe, expect, it } from "vitest";
import { agruparCursos } from "./search";
import type { HistRow } from "./dominio";
import { respostaRelatorioPdf } from "./relatorio-pdf";

const linha = (course_id: number, edicao: string, nota: number): HistRow => ({
  course_id, ies_codigo: String(course_id), ies_nome: `Faculdade ${course_id}`, campus: "Centro", municipio: "São Paulo",
  uf: "SP", regiao: "Sudeste", edicao, nota_corte: nota, nota_ultimo_aprovado: null, vagas: 10, pos_ultimo_chamado: null,
});
const { editions, list } = agruparCursos([linha(1, "2025.1", 700), linha(1, "2025.2", 710)], 705);
const dados = (aluno: string) => ({ aluno, nota: 705, modalidade: "AC", filtros: "", editions, items: list, total: list.length, data: new Date("2026-12-18T15:00:00Z") });

describe("respostaRelatorioPdf", () => {
  it("devolve um PDF de verdade, com o cabeçalho de cache da rota", async () => {
    const r = await respostaRelatorioPdf(dados("Ana Souza"), "private, no-store");
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  });
  it("nome do arquivo sem acento e sem espaço; sem nome vira “geral”", async () => {
    const a = await respostaRelatorioPdf(dados("José da Silva"), "no-store");
    expect(a.headers.get("content-disposition")).toBe('inline; filename="relatorio_fies_Jose_da_Silva.pdf"');
    const b = await respostaRelatorioPdf(dados(""), "no-store");
    expect(b.headers.get("content-disposition")).toBe('inline; filename="relatorio_fies_geral.pdf"');
  });
});
