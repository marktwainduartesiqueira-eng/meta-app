export const fmtNota = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/** Nota digitada pela equipe (filtro da URL): aceita vírgula; texto vazio ou inválido vira null. */
export function lerNotaLivre(entrada: string | undefined): number | null {
  const n = entrada ? Number(entrada.replace(",", ".")) : null;
  return n !== null && Number.isFinite(n) ? n : null;
}

/** Nota do aluno: vírgula ou ponto; maior que 0 e até 1000; no máximo 2 casas. */
export function lerNota(entrada: string): number | null {
  const t = entrada.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 1000 ? n : null;
}
