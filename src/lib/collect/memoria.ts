/**
 * Memória das decisões do Mark na tela de coleta, guardada no navegador (localStorage), uma por edição
 * (chave `metta-coleta-manual:<edição>`, a mesma dos valores digitados à mão). PRD "Casamento de faculdades
 * na coleta", seção 6, parte A. A parte B (guardar no banco) NÃO está aqui: exige nova autorização.
 *
 * O formato é retrocompatível: o que já estava salvo (valores à mão e linha confirmada) continua valendo;
 * `approved` é o campo novo.
 */

export type NumKey = "inscritos" | "preSelecionados" | "postergados" | "desistentes" | "reprovados" | "posicaoUltimoChamado" | "notaUltimoAprovado";

const CAMPOS_NUMERICOS: NumKey[] = ["inscritos", "preSelecionados", "postergados", "desistentes", "reprovados", "posicaoUltimoChamado", "notaUltimoAprovado"];

export interface Salvo {
  /** Valores digitados à mão (preservados ao reprocessar). */
  values: Partial<Record<NumKey, number | null>>;
  /** Linha da base confirmada ou trocada pelo Mark ("aba#linha"). */
  entryKey?: string;
  /** "Aprovar mesmo assim" marcado. */
  approved?: boolean;
}

export const chaveDaMemoria = (edicao: string) => `metta-coleta-manual:${edicao}`;

/** O que a tela sabe de cada faculdade no momento de gravar. */
export interface EstadoDaFaculdade {
  key: string;
  valoresManuais: Partial<Record<NumKey, number | null>>;
  /** Linha confirmada ou trocada ("aba#linha"), ou null se o Mark não decidiu nada. */
  linhaConfirmada: string | null;
  aprovada: boolean;
}

/** Monta o que vai para o navegador: só as faculdades com alguma decisão do Mark. */
export function montarMemoria(itens: EstadoDaFaculdade[]): Record<string, Salvo> {
  const out: Record<string, Salvo> = {};
  for (const it of itens) {
    const temValores = Object.keys(it.valoresManuais).length > 0;
    if (!temValores && !it.linhaConfirmada && !it.aprovada) continue;
    const s: Salvo = { values: { ...it.valoresManuais } };
    if (it.linhaConfirmada) s.entryKey = it.linhaConfirmada;
    if (it.aprovada) s.approved = true;
    out[it.key] = s;
  }
  return out;
}

const ehNumeroOuNulo = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));

/** Lê o que estava salvo, ignorando com segurança JSON quebrado ou entradas fora do formato. */
export function lerMemoria(bruto: string | null | undefined): Record<string, Salvo> {
  if (!bruto) return {};
  let dados: unknown;
  try {
    dados = JSON.parse(bruto);
  } catch {
    return {};
  }
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return {};
  const out: Record<string, Salvo> = {};
  for (const [key, v] of Object.entries(dados as Record<string, unknown>)) {
    if (!v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const values: Salvo["values"] = {};
    if (o.values && typeof o.values === "object") {
      for (const [campo, valor] of Object.entries(o.values as Record<string, unknown>)) {
        if ((CAMPOS_NUMERICOS as string[]).includes(campo) && ehNumeroOuNulo(valor)) values[campo as NumKey] = valor as number | null;
      }
    }
    const s: Salvo = { values };
    if (typeof o.entryKey === "string" && o.entryKey) s.entryKey = o.entryKey;
    if (o.approved === true) s.approved = true;
    out[key] = s;
  }
  return out;
}
