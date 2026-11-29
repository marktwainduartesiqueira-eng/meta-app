/**
 * Código do aluno: MT-XXXX-XXXX, alfabeto sem caracteres confusos (sem O, 0, I, 1 e L).
 * O código é gerado no banco (public.gerar_codigo_aluno); aqui só normalizamos o que o aluno digita.
 */
export const ALFABETO_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const PADRAO = /^MT-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

/**
 * Aceita minúsculas, espaços, falta de hífens e falta do prefixo "MT".
 * Devolve o código no formato canônico, ou null se não puder ser um código válido.
 */
export function normalizarCodigo(entrada: string): string | null {
  let s = entrada.toUpperCase().replace(/[\s\-_.]/g, "");
  if (s.length === 10 && s.startsWith("MT")) s = s.slice(2);
  if (s.length !== 8) return null;
  const codigo = `MT-${s.slice(0, 4)}-${s.slice(4)}`;
  return PADRAO.test(codigo) ? codigo : null;
}

export function codigoValido(codigo: string): boolean {
  return PADRAO.test(codigo);
}
