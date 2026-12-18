import { describe, expect, it } from "vitest";
import { chaveDaMemoria, lerMemoria, montarMemoria, type EstadoDaFaculdade } from "./memoria";

const f = (over: Partial<EstadoDaFaculdade> & { key: string }): EstadoDaFaculdade => ({
  valoresManuais: {},
  linhaConfirmada: null,
  aprovada: false,
  ...over,
});

describe("memória das confirmações (parte A, no navegador)", () => {
  it("usa a mesma chave por edição dos valores digitados à mão", () => {
    expect(chaveDaMemoria("2026.2")).toBe("metta-coleta-manual:2026.2");
  });

  it("guarda só as faculdades com alguma decisão do Mark", () => {
    const m = montarMemoria([
      f({ key: "a" }), // nada decidido: não entra
      f({ key: "b", aprovada: true }),
      f({ key: "c", linhaConfirmada: "AC#42" }),
      f({ key: "d", valoresManuais: { inscritos: 10, notaUltimoAprovado: null } }),
    ]);
    expect(Object.keys(m).sort()).toEqual(["b", "c", "d"]);
    expect(m.b).toEqual({ values: {}, approved: true });
    expect(m.c).toEqual({ values: {}, entryKey: "AC#42" });
    expect(m.d.values).toEqual({ inscritos: 10, notaUltimoAprovado: null });
  });

  it("aprovações e trocas de correspondência sobrevivem à ida e volta (sair da tela e voltar)", () => {
    const antes = montarMemoria([f({ key: "x", aprovada: true, linhaConfirmada: "AC - PPIQ#7", valoresManuais: { posicaoUltimoChamado: 12 } })]);
    const depois = lerMemoria(JSON.stringify(antes));
    expect(depois.x).toEqual({ values: { posicaoUltimoChamado: 12 }, entryKey: "AC - PPIQ#7", approved: true });
  });

  it("entende o formato antigo (sem o campo de aprovação)", () => {
    const antigo = JSON.stringify({ "100|200|AC": { values: { inscritos: 5 }, entryKey: "AC#9" } });
    expect(lerMemoria(antigo)["100|200|AC"]).toEqual({ values: { inscritos: 5 }, entryKey: "AC#9" });
  });

  it("ignora com segurança JSON quebrado, vazio ou com entradas fora do formato", () => {
    expect(lerMemoria(null)).toEqual({});
    expect(lerMemoria("")).toEqual({});
    expect(lerMemoria("{quebrado")).toEqual({});
    expect(lerMemoria("[1,2]")).toEqual({});
    const sujo = JSON.stringify({
      ok: { values: { inscritos: 3 }, approved: true },
      ruim1: "texto",
      ruim2: { values: { inscritos: "abc", campoInventado: 1, reprovados: 2 }, approved: "sim", entryKey: 5 },
    });
    const r = lerMemoria(sujo);
    expect(r.ok).toEqual({ values: { inscritos: 3 }, approved: true });
    expect(r.ruim1).toBeUndefined();
    expect(r.ruim2).toEqual({ values: { reprovados: 2 } }); // só o que é válido
  });

  it("não inventa aprovação: só `true` conta", () => {
    expect(lerMemoria(JSON.stringify({ a: { values: {}, approved: false } })).a.approved).toBeUndefined();
    expect(lerMemoria(JSON.stringify({ a: { values: {}, approved: 1 } })).a.approved).toBeUndefined();
  });
});
