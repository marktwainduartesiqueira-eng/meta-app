import { z } from "zod";
import type { ChanceResult } from "@/lib/chance";
import { ESTADOS, MODALIDADES, type HistRow, type SearchItem } from "@/lib/search";

/** Nomes das modalidades para leigos. */
export const MODALIDADE_NOME: Record<string, string> = {
  AC: "Ampla concorrência",
  "AC - PPIQ": "Ampla concorrência · PPIQ",
  "AC - PcD": "Ampla concorrência · PcD",
  CAD: "FIES Social (CadÚnico)",
  "CAD - PPIQ": "FIES Social · PPIQ",
  "CAD - PcD": "FIES Social · PcD",
};

export const nomeEstado = (uf: string) => ESTADOS.find(([u]) => u === uf)?.[1] ?? uf;

export const fmtNota = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/** Nota: vírgula ou ponto; maior que 0 e até 1000; no máximo 2 casas. */
export function lerNota(entrada: string): number | null {
  const t = entrada.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 1000 ? n : null;
}

/** Validação do pedido de consulta no servidor (o navegador nunca é confiável). */
export const pedidoConsulta = z.object({
  nota: z.string().transform((v, ctx) => {
    const n = lerNota(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: "Digite uma nota entre 0 e 1000 (ex.: 745,3)." });
      return z.NEVER;
    }
    return n;
  }),
  modalidade: z.enum(MODALIDADES as [string, ...string[]], { message: "Escolha a modalidade." }),
  uf: z.enum(ESTADOS.map(([u]) => u) as [string, ...string[]], { message: "Escolha o estado." }),
});

/** Link wa.me com o número normalizado (código do país 55) e a mensagem pronta. */
export function linkWhatsApp(numero: string, texto: string): string {
  let d = numero.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`; // só DDD + número: acrescenta o Brasil
  return `https://wa.me/${d}?text=${encodeURIComponent(texto)}`;
}

/** Mensagem do aluno para o consultor (PRD 3.5). Sem consulta, só a saudação e o nome. */
export function mensagemConsultor(
  consultor: string,
  aluno: string,
  ultima: { uf: string; modalidade: string; nota: number } | null,
): string {
  const base = `Olá, ${consultor}! Sou ${aluno}.`;
  if (!ultima) return base;
  return `${base} Fiz uma consulta em ${nomeEstado(ultima.uf)}, ${MODALIDADE_NOME[ultima.modalidade] ?? ultima.modalidade}, com nota ${fmtNota(ultima.nota)}, e quero conversar sobre o resultado.`;
}

// --- Cópia do resultado gravada em cada consulta (o PDF antigo não muda quando a base for atualizada) ---

export interface ItemSalvo {
  id: number;
  info: HistRow;
  byEd: [string, HistRow][];
  res: ChanceResult;
}

export interface ResultadoSalvo {
  editions: string[];
  items: ItemSalvo[];
}

export function salvarResultado(editions: string[], items: SearchItem[]): ResultadoSalvo {
  return { editions, items: items.map((it) => ({ id: it.id, info: it.info, byEd: [...it.byEd.entries()], res: it.res })) };
}

export function lerResultado(r: ResultadoSalvo): { editions: string[]; items: SearchItem[] } {
  return { editions: r.editions, items: r.items.map((it) => ({ ...it, byEd: new Map(it.byEd) })) };
}
