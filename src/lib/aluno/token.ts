import { createHash, randomBytes } from "node:crypto";

/** Nome do cookie da sessão do aluno (HttpOnly; o valor é o token, o banco guarda só o hash). */
export const COOKIE_ALUNO = "metta_aluno";

/** Token aleatório de 256 bits, seguro para cookie. */
export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 em hexadecimal. Usado no token da sessão e no IP (com tempero), para nunca gravar o valor puro. */
export function hashHex(valor: string, tempero = ""): string {
  return createHash("sha256").update(tempero).update(valor).digest("hex");
}

/** Token com formato plausível (evita consultar o banco com lixo). */
export function tokenPlausivel(token: string | undefined): token is string {
  return !!token && /^[A-Za-z0-9_-]{43}$/.test(token);
}
