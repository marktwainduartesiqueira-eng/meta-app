import { describe, expect, it } from "vitest";
import { ehAdmin } from "./acesso";

const perfil = (papel: "admin" | "consultor") => ({ id: "1", nome: "Ana", apelido: null, email: null, papel, ativo: true, whatsapp: null });

describe("ehAdmin", () => {
  it("só o papel admin passa; visitante e consultor não", () => {
    expect(ehAdmin(perfil("admin"))).toBe(true);
    expect(ehAdmin(perfil("consultor"))).toBe(false);
    expect(ehAdmin(null)).toBe(false);
    expect(ehAdmin(undefined)).toBe(false);
  });
});
