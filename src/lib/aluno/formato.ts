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

// --- Equipe: cadastro do aluno e WhatsApp ---

/**
 * WhatsApp no formato wa.me: 55 + DDD + número. Aceita "(11) 91234-5678", "11912345678",
 * "+55 11 91234-5678". Devolve null se não parecer um telefone brasileiro.
 */
export function normalizarWhatsapp(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return /^55[1-9][0-9][0-9]{8,9}$/.test(d) ? d : null; // 55 + DDD (2) + 8 ou 9 dígitos
}

/** 5511912345678 → (11) 91234-5678 */
export function formatarTelefone(wa: string): string {
  const d = wa.replace(/^55/, "");
  const ddd = d.slice(0, 2);
  const n = d.slice(2);
  return `(${ddd}) ${n.slice(0, n.length - 4)}-${n.slice(-4)}`;
}

const zWhatsapp = z.string().transform((v, ctx) => {
  const n = normalizarWhatsapp(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "WhatsApp inválido. Use DDD + número, ex.: (11) 91234-5678." });
    return z.NEVER;
  }
  return n;
});

/** Validação de toda escrita de dados pessoais do aluno (nome e WhatsApp). */
export const cadastroAluno = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Digite o nome do aluno.")
    .max(120, "Nome muito longo (máximo 120 caracteres)."),
  whatsapp: zWhatsapp,
  consultantId: z.uuid("Escolha o consultor responsável."),
});

export const whatsappConsultor = zWhatsapp;

/** Mensagem que o consultor envia ao aluno com o código (PRD 3.2). */
export function mensagemCodigo(nome: string, link: string, codigo: string): string {
  return `Olá, ${nome}! Seu acesso à pesquisa da Metta Estudantil está pronto. Entre em ${link}, toque em "Sou aluno" e digite o código ${codigo}. Você tem 1 consulta por dia, por 3 meses a partir do primeiro acesso. O código é pessoal.`;
}

export type Situacao = "Ainda não acessou" | "Ativo" | "Vencido" | "Bloqueado";

export function situacaoAluno(
  s: { first_access_at: string | null; expires_at: string | null; blocked_at: string | null },
  agora = new Date(),
): Situacao {
  if (s.blocked_at) return "Bloqueado";
  if (!s.first_access_at || !s.expires_at) return "Ainda não acessou";
  return new Date(s.expires_at) > agora ? "Ativo" : "Vencido";
}
