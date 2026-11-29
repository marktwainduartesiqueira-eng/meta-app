import { describe, expect, it } from "vitest";
import { ALFABETO_CODIGO, codigoValido, normalizarCodigo } from "./codigo";
import { gerarToken, hashHex, tokenPlausivel } from "./token";

describe("normalizarCodigo", () => {
  it("mantém o formato canônico", () => {
    expect(normalizarCodigo("MT-7K4P-92QX")).toBe("MT-7K4P-92QX");
  });
  it("aceita minúsculas, espaços e falta de hífens", () => {
    expect(normalizarCodigo("mt-7k4p-92qx")).toBe("MT-7K4P-92QX");
    expect(normalizarCodigo("  mt 7k4p 92qx ")).toBe("MT-7K4P-92QX");
    expect(normalizarCodigo("MT7K4P92QX")).toBe("MT-7K4P-92QX");
  });
  it("aceita sem o prefixo MT", () => {
    expect(normalizarCodigo("7k4p92qx")).toBe("MT-7K4P-92QX");
    expect(normalizarCodigo("7K4P-92QX")).toBe("MT-7K4P-92QX");
  });
  it("recusa caracteres confusos (O, 0, I, 1, L) e tamanhos errados", () => {
    expect(normalizarCodigo("MT-7K4P-92QO")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-920X")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-92QI")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-921X")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-92QL")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-92Q")).toBeNull();
    expect(normalizarCodigo("")).toBeNull();
    expect(normalizarCodigo("MT-7K4P-92QXX")).toBeNull();
  });
  it("o alfabeto tem 31 símbolos e nenhum confuso", () => {
    expect(ALFABETO_CODIGO).toHaveLength(31);
    expect(ALFABETO_CODIGO).not.toMatch(/[O0I1L]/);
    expect(codigoValido("MT-ABCD-2345")).toBe(true);
  });
});

describe("token da sessão", () => {
  it("gera tokens únicos e plausíveis", () => {
    const a = gerarToken();
    const b = gerarToken();
    expect(a).not.toBe(b);
    expect(tokenPlausivel(a)).toBe(true);
  });
  it("recusa tokens fora do formato", () => {
    expect(tokenPlausivel(undefined)).toBe(false);
    expect(tokenPlausivel("abc")).toBe(false);
    expect(tokenPlausivel("x".repeat(42) + "!")).toBe(false);
  });
  it("hash é determinístico, de 64 hex, e muda com o tempero", () => {
    expect(hashHex("t")).toBe(hashHex("t"));
    expect(hashHex("t")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashHex("t", "a")).not.toBe(hashHex("t", "b"));
  });
});
