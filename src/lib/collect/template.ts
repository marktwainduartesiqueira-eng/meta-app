import { mapColumns, sheetModality, type Rows } from "../import/compilado";
import { normalizeText } from "./status";
import { cidadeNoCampus, dicaDeCampus, normalizar, palavrasDistintivas, pontuacaoCampus, similaridadeNomes } from "./texto";
import type { ModalityCode, SheetCollection } from "./types";

export interface TemplateEntry {
  sheet: string;
  modality: ModalityCode;
  /** Índice da linha (base 0) dentro do array de linhas da aba. */
  rowIndex: number;
  uf: string;
  /** Vazio quando a linha da base não tem o código da IES (casa só pelo caminho por nome). */
  iesCodigo: string;
  iesNome: string;
  campus: string;
  municipio: string;
  /** Vazio quando a linha da base não tem o código do curso. */
  cursoCodigo: string;
}

export interface TemplateIndex {
  entries: TemplateEntry[];
  /** Colunas (base 0) por modalidade, lidas dos cabeçalhos. */
  columns: Partial<Record<ModalityCode, Record<string, number>>>;
}

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim());

/** Linhas de estrutura da planilha (não são faculdades): "Estado: ...", "Mesorregião: ...", "TOTAL da mesorregião". */
const LINHA_DE_ESTRUTURA = /^(ESTADO|MESORREGIAO|TOTAL)\b/;

/**
 * Indexa as linhas de faculdade de cada aba da planilha-base (IES na coluna B, curso/campus na coluna C).
 * Linhas com o código da IES e o do curso entram como sempre. Linhas SEM algum dos códigos (antes ignoradas)
 * também entram, desde que tenham estado válido e não sejam linhas de estrutura; elas só casam pelos
 * caminhos de IES + cidade e de nome (ver matchToTemplate). Nenhuma linha é criada, movida ou apagada.
 */
export function indexTemplate(sheets: { name: string; rows: Rows }[]): TemplateIndex {
  const entries: TemplateEntry[] = [];
  const columns: TemplateIndex["columns"] = {};
  for (const sh of sheets) {
    const modality = sheetModality(sh.name);
    if (!modality) continue;
    columns[modality] = mapColumns(sh.rows) as Record<string, number>;
    sh.rows.forEach((row, rowIndex) => {
      if (rowIndex < 2) return;
      const b = str(row[1]);
      const iesCode = b.match(/\((\d+)\)/);
      const campusRaw = str(row[2]);
      const courseCode = campusRaw.match(/\((\d+)\)/);
      const uf = str(row[0]).toUpperCase().slice(0, 2);
      if (!iesCode || !courseCode) {
        // Linha sem algum código: só vale se for mesmo uma faculdade (nome, estado válido, não é estrutura).
        if (!b || !/^[A-Z]{2}$/.test(uf) || LINHA_DE_ESTRUTURA.test(normalizar(b))) return;
      }
      const campus = campusRaw.replace(/\s*\(\d+\)\s*$/, "").trim();
      entries.push({
        sheet: sh.name,
        modality,
        rowIndex,
        uf,
        iesCodigo: iesCode ? iesCode[1] : "",
        iesNome: b.replace(/\s*\(\d+\).*$/, "").trim(),
        campus,
        municipio: (campus.includes(":") ? campus.split(":").pop()! : campus).trim(),
        cursoCodigo: courseCode ? courseCode[1] : "",
      });
    });
  }
  return { entries, columns };
}

export interface Suggestion {
  entry: TemplateEntry;
  score: number;
}

/** Como a faculdade foi ligada à linha da base. Tudo que não for "codigo" precisa de conferência na tela. */
export type MetodoCasamento =
  | "codigo" // código da IES e do curso iguais
  | "ies-cidade" // mesmo código de IES + cidade (no campus ou, como último recurso, no nome da IES)
  | "nome" // linha da base sem código da IES: estado, cidade e nome parecidos
  | "ies-unica" // a IES só tem uma linha no estado, sem a cidade confirmada (nível "provável")
  | "campus"; // outra IES (código diferente) com o MESMO campus na mesma cidade e estado (nível "provável")

export interface MatchResult {
  /**
   * "auto" = correspondência segura, preenche; "provavel" = candidato claramente à frente, mas falta um sinal
   * (pré-preenche e pede um clique de confirmação); "revisar" = escolha manual necessária.
   */
  status: "auto" | "provavel" | "revisar";
  entry: TemplateEntry | null;
  suggestions: Suggestion[];
  reason: string;
  /** Como casou (null quando não casou). Serve para listar na tela os casamentos que não foram por código. */
  method: MetodoCasamento | null;
  /** Força do casamento, usada para decidir quem fica com a linha numa disputa (maior vence). */
  strength: number;
}

// --- Parâmetros do casamento (calibrados pelos testes e pela medição com a lista AC 2026.2) ---

/** Nomes de IES com parecença a partir disto são "muito parecidos" (casamento automático por nome). */
export const SIMILARIDADE_AUTOMATICO = 0.85;
/** Entre este valor e o anterior: candidato "provável" (pede confirmação). Abaixo: revisar. */
export const SIMILARIDADE_PROVAVEL = 0.6;
/** Vantagem mínima do melhor candidato sobre o segundo no casamento por nome. Abaixo: revisar. */
export const MARGEM_CASAMENTO = 0.2;
/** Desempate pelo campus: vantagem mínima do melhor sobre o segundo, e pontuação mínima do melhor. */
export const MARGEM_CAMPUS = 0.3;
export const PONTUACAO_MINIMA_CAMPUS = 0.5;
/** Casamento "provável" só pelo campus: nome do campus quase igual e com palavras distintivas suficientes. */
export const PONTUACAO_CAMPUS_FORTE = 0.9;
export const MIN_PALAVRAS_CAMPUS_FORTE = 2;

/** Quanto cada método pesa numa disputa por linha: o casamento por código sempre vence os demais. */
const PESO_METODO: Record<MetodoCasamento, number> = { codigo: 4000, "ies-cidade": 3000, nome: 2000, "ies-unica": 1000, campus: 500 };

function tokens(s: string): Set<string> {
  return new Set(
    normalizeText(s)
      .replace(/[^A-Z0-9 ]/g, " ")
      .split(" ")
      .filter((t) => t.length > 2 && !["DE", "DA", "DO", "DOS", "DAS", "CAMPUS", "CENTRO", "UNIVERSIDADE", "FACULDADE"].includes(t)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  a.forEach((t) => b.has(t) && inter++);
  return inter / (a.size + b.size - inter);
}

/**
 * O município da lista aparece no texto do campus da planilha-base (ex.: "Campus Palmas/TO")?
 * Só o campus conta: procurar também no nome da IES gerava empate falso quando o nome contém a cidade
 * (Mineiros GO, Ribeirão Preto SP). A comparação ignora acento, "de/da", z/s e o estado colado ao nome.
 */
function cityMatches(c: SheetCollection, e: TemplateEntry): boolean {
  return cidadeNoCampus(c.meta.municipio, e.campus);
}

/** Último recurso: a cidade só aparece no NOME da IES da base ("Faculdade Santo Agostinho de Itabuna"). */
function cityInIesName(c: SheetCollection, e: TemplateEntry): boolean {
  return cidadeNoCampus(c.meta.municipio, e.iesNome);
}

/** Pontuação do campus da base frente à dica de campus da lista do MEC (null = a lista não deu dica útil). */
const dica = (c: SheetCollection, e: TemplateEntry) =>
  pontuacaoCampus(dicaDeCampus(c.meta.campus), e.campus, c.meta.iesNome, c.meta.municipio);

function score(c: SheetCollection, e: TemplateEntry): number {
  const m = c.meta;
  let s = 0;
  if (e.iesCodigo && m.iesCodigo === e.iesCodigo) s += 50;
  if (e.cursoCodigo && m.cursoCodigo === e.cursoCodigo) s += 40;
  if (m.uf && m.uf === e.uf) s += 10;
  if (cityMatches(c, e)) s += 25;
  else if (cityInIesName(c, e)) s += 10;
  s += 20 * similaridadeNomes(m.iesNome, e.iesNome);
  s += 10 * jaccard(tokens(m.campus), tokens(e.campus));
  s += 10 * (dica(c, e) ?? 0);
  return s;
}

/**
 * Desempata candidatos da mesma IES e cidade pelo nome do campus. Só decide se a lista do MEC deu uma dica de
 * campus útil, o melhor candidato pontua bem e está claramente à frente do segundo. Senão devolve null (revisar).
 */
function desempatarPorCampus(c: SheetCollection, candidatos: TemplateEntry[]): TemplateEntry | null {
  const pontos = candidatos.map((e) => ({ e, p: dica(c, e) }));
  if (pontos.some((x) => x.p === null)) return null;
  const ord = pontos.map((x) => ({ e: x.e, p: x.p as number })).sort((a, b) => b.p - a.p);
  if (ord[0].p < PONTUACAO_MINIMA_CAMPUS) return null;
  if (ord.length > 1 && ord[0].p - ord[1].p < MARGEM_CAMPUS) return null;
  return ord[0].e;
}

const resultado = (
  status: MatchResult["status"],
  entry: TemplateEntry | null,
  suggestions: Suggestion[],
  reason: string,
  method: MetodoCasamento | null,
  bonus = 0,
): MatchResult => ({ status, entry, suggestions, reason, method, strength: method ? PESO_METODO[method] + bonus : 0 });

/**
 * Casa uma faculdade coletada com uma linha da planilha-base da mesma modalidade. O primeiro passo continua
 * sendo o de sempre (código da IES + código do curso; senão IES + estado + cidade); o que há de novo vem depois:
 *  1. códigos iguais → automático;
 *  2. mesmo código de IES e estado + cidade no campus → automático (empate: desempata pelo campus);
 *     sem cidade no campus: cidade no nome da IES, só com um candidato; uma única linha da IES no estado → provável;
 *  3. linha da base sem código da IES: estado + cidade + nome muito parecido com um só candidato → automático;
 *     parecido, mas com um sinal faltando → provável; empate ou pouco parecido → revisar;
 *  4. IES renomeada ou com outro código: um único candidato na mesma cidade e estado com o MESMO campus
 *     (nome distintivo, 2+ palavras) → provável, nunca automático.
 * Estado diferente nunca casa. Nunca cria, move nem apaga linhas da base.
 */
export function matchToTemplate(c: SheetCollection, idx: TemplateIndex): MatchResult {
  const semMatch = (reason: string, suggestions: Suggestion[] = []) => resultado("revisar", null, suggestions, reason, null);
  if (!c.modality) return semMatch("MODALIDADE NÃO RECONHECIDA");
  const pool = idx.entries.filter((e) => e.modality === c.modality);
  const suggestions = pool
    .map((entry) => ({ entry, score: score(c, entry) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const VARIAS_IES = "VÁRIAS LINHAS COM A MESMA IES E MUNICÍPIO";

  // 1. Códigos de IES e de curso iguais.
  const exact = pool.filter((e) => e.iesCodigo && e.iesCodigo === c.meta.iesCodigo && e.cursoCodigo === c.meta.cursoCodigo);
  if (exact.length === 1) return resultado("auto", exact[0], suggestions, "", "codigo");
  if (exact.length > 1) {
    const unico = desempatarPorCampus(c, exact);
    if (unico) return resultado("auto", unico, suggestions, "", "codigo");
    return semMatch("VÁRIAS LINHAS COM O MESMO CÓDIGO DE CURSO", suggestions);
  }

  // 2. Mesmo código de IES e estado. Os códigos de curso mudam entre edições; IES + UF + cidade é seguro.
  const sameIes = pool.filter((e) => e.iesCodigo && e.iesCodigo === c.meta.iesCodigo && (!c.meta.uf || c.meta.uf === e.uf));
  const sameCity = sameIes.filter((e) => cityMatches(c, e));
  if (sameCity.length === 1) return resultado("auto", sameCity[0], suggestions, "", "ies-cidade");
  if (sameCity.length > 1) {
    const unico = desempatarPorCampus(c, sameCity);
    if (unico) return resultado("auto", unico, suggestions, "", "ies-cidade", 10);
    return semMatch(VARIAS_IES, suggestions);
  }
  // Nenhuma linha cita a cidade no campus: só então olha o nome da IES, e só com um único candidato.
  const byName = sameIes.filter((e) => cityInIesName(c, e));
  if (byName.length === 1) return resultado("auto", byName[0], suggestions, "", "ies-cidade");
  if (byName.length > 1) {
    const unico = desempatarPorCampus(c, byName);
    if (unico) return resultado("auto", unico, suggestions, "", "ies-cidade", 10);
    return semMatch(VARIAS_IES, suggestions);
  }
  // A IES só tem uma linha neste estado, mas a cidade não está escrita nela: provável, pede confirmação.
  if (sameIes.length === 1) {
    return resultado("provavel", sameIes[0], suggestions, "A IES tem uma única linha neste estado; confirme.", "ies-unica");
  }

  // 3. Linhas da base sem o código da IES: estado + cidade + nome da IES.
  const semCodigo = pool
    .filter((e) => !e.iesCodigo && (!c.meta.uf || c.meta.uf === e.uf) && (cityMatches(c, e) || cityInIesName(c, e)))
    .map((e) => ({ e, sim: similaridadeNomes(c.meta.iesNome, e.iesNome), camp: dica(c, e) ?? 0 }))
    .filter((x) => x.sim >= SIMILARIDADE_PROVAVEL)
    .map((x) => ({ ...x, total: x.sim + 0.5 * x.camp }))
    .sort((a, b) => b.total - a.total);
  if (semCodigo.length > 0) {
    const [melhor, segundo] = semCodigo;
    if (!segundo || melhor.total - segundo.total >= MARGEM_CASAMENTO) {
      const status = melhor.sim >= SIMILARIDADE_AUTOMATICO ? "auto" : "provavel";
      return resultado(
        status,
        melhor.e,
        suggestions,
        status === "auto" ? "" : "Nome da IES parecido, mas não igual; confirme.",
        "nome",
        Math.round(melhor.total * 100),
      );
    }
    return semMatch(VARIAS_IES, suggestions);
  }

  // 4. Outra IES (código diferente ou ausente) com o mesmo campus, na mesma cidade e estado: só "provável".
  const palavras = palavrasDistintivas(dicaDeCampus(c.meta.campus), c.meta.iesNome, c.meta.municipio);
  if (palavras.length >= MIN_PALAVRAS_CAMPUS_FORTE) {
    const mesmoCampus = pool.filter(
      (e) => (!c.meta.uf || c.meta.uf === e.uf) && cityMatches(c, e) && (dica(c, e) ?? 0) >= PONTUACAO_CAMPUS_FORTE,
    );
    if (mesmoCampus.length === 1) {
      return resultado("provavel", mesmoCampus[0], suggestions, "Mesmo campus e cidade, mas a IES tem outro código ou nome; confirme.", "campus");
    }
  }

  return semMatch("FACULDADE NÃO CORRESPONDIDA", suggestions);
}

/**
 * Casa várias faculdades de uma vez e garante que cada linha da base receba UMA faculdade. Em disputa, vence o
 * melhor casamento (por código > IES+cidade > nome > provável; depois, o de maior força) e as outras vão para
 * revisar. Quem casa sozinho (sem disputa) fica exatamente como em matchToTemplate.
 */
export function matchAllToTemplate(collections: SheetCollection[], idx: TemplateIndex): MatchResult[] {
  const individuais = collections.map((c) => matchToTemplate(c, idx));
  const porLinha = new Map<string, number[]>();
  individuais.forEach((m, i) => {
    if (!m.entry || m.status === "revisar") return;
    const k = `${m.entry.sheet}#${m.entry.rowIndex}`;
    porLinha.set(k, [...(porLinha.get(k) ?? []), i]);
  });
  const saida = [...individuais];
  for (const indices of porLinha.values()) {
    if (indices.length < 2) continue;
    const ord = [...indices].sort((a, b) => individuais[b].strength - individuais[a].strength);
    const empate = individuais[ord[0]].strength === individuais[ord[1]].strength;
    // Empate perfeito: ninguém leva a linha (a escolha é do Mark). Senão o melhor fica e os demais vão para revisar.
    ord.slice(empate ? 0 : 1).forEach((i) => {
      saida[i] = {
        ...individuais[i],
        status: "revisar",
        entry: null,
        method: null,
        strength: 0,
        reason: "LINHA DA PLANILHA-BASE DISPUTADA POR OUTRA FACULDADE",
      };
    });
  }
  return saida;
}
