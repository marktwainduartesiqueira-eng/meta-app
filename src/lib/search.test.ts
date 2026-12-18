import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { MAX_RESULTS, runSearch } from "./search";
import { type HistRow } from "@/lib/dominio";

const row = (course_id: number, edicao: string, nota: number, uf = "SP"): HistRow => ({
  course_id,
  ies_codigo: String(course_id),
  ies_nome: `Faculdade ${String(course_id).padStart(2, "0")}`,
  campus: null,
  municipio: null,
  uf,
  regiao: "Sudeste",
  edicao,
  nota_corte: nota,
  nota_ultimo_aprovado: null,
  vagas: null,
  pos_ultimo_chamado: null,
});

/** Simula o encadeamento do supabase-js: qualquer filtro devolve o próprio objeto; await devolve as linhas. */
function fakeSupabase(rows: HistRow[]) {
  const q: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "order", "limit", "in", "or"]) q[m] = () => q;
  q.then = (ok: (v: { data: HistRow[]; error: null }) => unknown) => ok({ data: rows, error: null });
  return q as unknown as SupabaseClient;
}

// 12 faculdades em SP, notas de 640 a 750 (uma edição cada).
const rows = Array.from({ length: 12 }, (_, i) => row(i + 1, "2025.2", 640 + i * 10));

describe("runSearch (pesquisa da equipe) continua igual", () => {
  it("mostra no máximo 5 e informa o total", async () => {
    const out = await runSearch(fakeSupabase(rows), { nota: "700", modalidade: "AC" });
    expect(out.list).toHaveLength(MAX_RESULTS);
    expect(out.total).toBe(12);
  });
  it("ordena pelas melhores chances", async () => {
    const out = await runSearch(fakeSupabase(rows), { nota: "700", modalidade: "AC" });
    expect(out.list.every((x) => x.res.chance === "Alta")).toBe(true);
    // No empate (todas Alta), a referência mais alta primeiro.
    expect(out.list[0].id).toBe(7);
  });
  it("filtro “só chance Alta/Média” e cota por estado", async () => {
    const so = await runSearch(fakeSupabase(rows), { nota: "700", modalidade: "AC", so_chances: "1" });
    expect(so.total).toBe(7);
    const cota = await runSearch(fakeSupabase(rows), { nota: "700", modalidade: "AC", uf: "SP:9" });
    expect(cota.list).toHaveLength(9);
  });
});
