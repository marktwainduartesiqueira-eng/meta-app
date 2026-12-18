import { describe, expect, it } from "vitest";
import { lerNotaLivre } from "./nota";

describe("lerNotaLivre (filtro da equipe)", () => {
  it("aceita vírgula ou ponto; vazio e texto viram null", () => {
    expect(lerNotaLivre("745,3")).toBe(745.3);
    expect(lerNotaLivre("745.3")).toBe(745.3);
    expect(lerNotaLivre(undefined)).toBeNull();
    expect(lerNotaLivre("")).toBeNull();
    expect(lerNotaLivre("abc")).toBeNull();
  });
});
