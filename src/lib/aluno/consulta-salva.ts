import { z } from "zod";
import type { ChanceResult } from "@/lib/chance";
import { ESTADOS, MODALIDADES, type HistRow } from "@/lib/dominio";
import { lerNota } from "@/lib/nota";
import type { SearchItem } from "@/lib/search";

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

// Cópia do resultado gravada em cada consulta: o PDF antigo não muda quando a base for atualizada.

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
