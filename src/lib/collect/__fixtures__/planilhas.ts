/**
 * Fixtures pequenas e ANÔNIMAS dos testes de casamento: faculdades e cidades inventadas que reproduzem
 * cada causa de pendência observada na lista AC 2026.2. Nenhuma planilha real é copiada para o repositório.
 * Só para testes (não é importado pelo app).
 */
import type { Rows } from "../../import/compilado";
import type { ModalityCode, SheetCollection } from "../types";

/** Linha 0 = legenda; linha 1 = títulos (as colunas de coleta são lidas daqui); dados a partir da linha 2. */
const TITULOS = ["", "", "", "", "", "Nº inscritos faculdade", "Nº Pré- selecionados", "Nº postergados", "Nº Desistentes", "Nº reprovados", "Posição último chamado", "NOTA ENEM - último aprovado", "TX rotacao"];

export const linha = (uf: string, b: string, c = ""): Rows[number] => [uf, b, c];

/** Aba da planilha-base com os títulos de coleta (ou sem eles, para o caso do CAD). */
export function abaBase(nome: ModalityCode, dados: Rows, opts: { semTitulos?: boolean } = {}): { name: string; rows: Rows } {
  return {
    name: nome,
    rows: [["", "Legenda: quadrados em VERMELHO só abriram vagas p/ veteranos"], opts.semTitulos ? ["", ""] : TITULOS, ...dados],
  };
}

export interface Faculdade {
  uf: string;
  municipio: string;
  iesNome: string;
  iesCodigo: string;
  cursoCodigo: string;
  /** Rótulo do campus como vem da lista do MEC: "NOME DA IES - CAMPUS ...". */
  campus: string;
  modality?: ModalityCode;
}

/** Uma faculdade coletada (lista do MEC), sem indicadores relevantes para o casamento. */
export function faculdade(f: Faculdade): SheetCollection {
  return {
    sheetName: `${f.iesNome} / ${f.cursoCodigo}`,
    modality: f.modality ?? "AC",
    meta: {
      uf: f.uf,
      municipio: f.municipio,
      cursoNome: "MEDICINA",
      cursoCodigo: f.cursoCodigo,
      iesNome: f.iesNome,
      iesCodigo: f.iesCodigo,
      conceito: "4",
      tipoVaga: "FIES",
      modalidadeConcorrencia: "AMPLA",
      campus: f.campus,
    },
    result: {
      inscritos: 10, preSelecionados: 3, postergados: 0, desistentes: 0, reprovados: 0,
      posicaoUltimoChamado: 3, notaUltimoAprovado: 700, txRotacao: null,
      corteClassificacao: 6, ultimoChamadoNome: "X", ultimoChamadoSituacao: "PRE-SELECIONADO", revisar: [],
    },
  };
}

/** Base fictícia: cada linha reproduz uma causa da seção 3 do PRD. */
export const BASE_AC: Rows = [
  // A — códigos da IES e do curso presentes
  linha("SP", "FACULDADE ALFA DE SAÚDE (100)", "Campus Central (200) - Alfaville"),
  // B — código do curso mudou entre edições; a cidade só aparece no campus
  linha("SP", "FACULDADE GAMA (110)", "Campus Gama Norte (210) - Gamaville"),
  // D — linha sem NENHUM código (hoje ignorada)
  linha("TO", "FACULDADE BETA DO NORTE", "Campus Central - Palmeira / TO"),
  // E1 — grafia da cidade (z/s); IES com código, sem código de curso (hoje ignorada)
  linha("MA", "FACULDADE DELTA DE SÃO LUÍZ (120)", "CAMPUS TURU (SEDE): São Luíz-MA | CEP 00000000"),
  // E2 — "Lauro Freitas" x "Lauro de Freitas"; sem nenhum código
  linha("BA", "FACULDADE ÔMEGA DE FREITAS", "Campus - Lauro Freitas/BA"),
  // F — o nome da IES contém a cidade (Marialva) e há outro campus (Sarandi)
  linha("PR", "UNIVERSIDADE DE MARIALVA (130)", "Campus Marialva (220)"),
  linha("PR", "UNIVERSIDADE DE MARIALVA (130)", "Campus Sarandi (221)"),
  // G — mesma IES e mesma cidade; o campus desempata
  linha("RJ", "UNIVERSIDADE ZETA (140)", "Campus Cittá - Rio de Janeiro/RJ (230)"),
  linha("RJ", "UNIVERSIDADE ZETA (140)", "Campus Vista Carioca - Rio de Janeiro/RJ (231)"),
  // G2 — mesma IES e cidade, campus que NÃO desempata ("Sede" não diz qual)
  linha("SE", "UNIVERSIDADE KAPPA (160)", "Campus Aracaju - Centro (250)"),
  linha("SE", "UNIVERSIDADE KAPPA (160)", "Campus Aracaju - Centro II (251)"),
  // linha duplicada na base (limpeza manual, fora do app)
  linha("CE", "CENTRO UNIVERSITÁRIO ÍOTA (150)", "Campus Sede (240) - Quixadá/CE"),
  linha("CE", "CENTRO UNIVERSITÁRIO ÍOTA (150)", "Campus Sede (240) - Quixadá/CE"),
  // J — IES com uma única linha no estado, sem a cidade no texto
  linha("PA", "CENTRO UNIVERSITÁRIO LAMBDA (170)", "Unidade Principal (261)"),
  // H — mesmo nome em OUTRO estado (nunca pode casar com uma faculdade do RS)
  linha("SP", "FACULDADE SIGMA", "Campus Central - Sigmaville / SP"),
  // I — uma linha disputada por duas faculdades
  linha("SP", "FACULDADE TAU (180)", "Campus Único - Tauville/SP (270)"),
  // Estrutura da planilha (não são faculdades): não podem entrar no índice
  linha("SP", "Estado: SÃO PAULO - SP"),
  linha("SP", "Mesorregião: Exemplo 1"),
  linha("SP", "TOTAL da mesorregião"),
];

export const FAC = {
  /** A — casa por códigos iguais. */
  codigosIguais: faculdade({ uf: "SP", municipio: "ALFAVILLE", iesNome: "FACULDADE ALFA DE SAÚDE", iesCodigo: "100", cursoCodigo: "200", campus: "FACULDADE ALFA DE SAÚDE - CAMPUS CENTRAL" }),
  /** B — IES igual, curso diferente, cidade única no campus. */
  cursoMudou: faculdade({ uf: "SP", municipio: "GAMAVILLE", iesNome: "FACULDADE GAMA", iesCodigo: "110", cursoCodigo: "999", campus: "FACULDADE GAMA - CAMPUS NORTE" }),
  /** C — não existe na base. */
  inexistente: faculdade({ uf: "SP", municipio: "NOWHERE", iesNome: "FACULDADE INVENTADA", iesCodigo: "999", cursoCodigo: "888", campus: "FACULDADE INVENTADA - SEDE" }),
  /** D — linha da base sem nenhum código. */
  semCodigo: faculdade({ uf: "TO", municipio: "PALMEIRA", iesNome: "FACULDADE BETA DO NORTE", iesCodigo: "300", cursoCodigo: "301", campus: "FACULDADE BETA DO NORTE - CAMPUS CENTRAL" }),
  /** E1 — "SÃO LUÍS" x "São Luíz". */
  saoLuis: faculdade({ uf: "MA", municipio: "SÃO LUÍS", iesNome: "FACULDADE DELTA DE SÃO LUÍS", iesCodigo: "120", cursoCodigo: "401", campus: "FACULDADE DELTA DE SÃO LUÍS - CAMPUS TURU" }),
  /** E2 — "LAURO DE FREITAS" x "Lauro Freitas". */
  lauroDeFreitas: faculdade({ uf: "BA", municipio: "LAURO DE FREITAS", iesNome: "FACULDADE ÔMEGA DE FREITAS", iesCodigo: "310", cursoCodigo: "311", campus: "FACULDADE ÔMEGA DE FREITAS - UNIDADE SEDE" }),
  /** F — a cidade (Marialva) está no nome da IES. */
  marialva: faculdade({ uf: "PR", municipio: "MARIALVA", iesNome: "UNIVERSIDADE DE MARIALVA", iesCodigo: "130", cursoCodigo: "777", campus: "UNIVERSIDADE DE MARIALVA - UNIDADE SEDE" }),
  /** G — dois campi da mesma IES e cidade, distinguíveis pelo nome do campus. */
  zetaCitta: faculdade({ uf: "RJ", municipio: "RIO DE JANEIRO", iesNome: "UNIVERSIDADE ZETA", iesCodigo: "140", cursoCodigo: "801", campus: "UNIVERSIDADE ZETA - CITTÁ" }),
  zetaVista: faculdade({ uf: "RJ", municipio: "RIO DE JANEIRO", iesNome: "UNIVERSIDADE ZETA", iesCodigo: "140", cursoCodigo: "802", campus: "UNIVERSIDADE ZETA - VISTA CARIOCA" }),
  /** G2 — campus que não desempata. */
  kappaSede: faculdade({ uf: "SE", municipio: "ARACAJU", iesNome: "UNIVERSIDADE KAPPA", iesCodigo: "160", cursoCodigo: "803", campus: "UNIVERSIDADE KAPPA - UNIDADE SEDE" }),
  /** Duplicada na base. */
  iotaQuixada: faculdade({ uf: "CE", municipio: "QUIXADÁ", iesNome: "CENTRO UNIVERSITÁRIO ÍOTA", iesCodigo: "150", cursoCodigo: "240", campus: "CENTRO UNIVERSITÁRIO ÍOTA - SEDE" }),
  /** J — IES com uma única linha no estado. */
  lambdaBelem: faculdade({ uf: "PA", municipio: "BELÉM", iesNome: "CENTRO UNIVERSITÁRIO LAMBDA", iesCodigo: "170", cursoCodigo: "900", campus: "CENTRO UNIVERSITÁRIO LAMBDA - SEDE" }),
  /** H — mesmo nome da linha de SP, mas de outro estado. */
  sigmaOutroEstado: faculdade({ uf: "RS", municipio: "SIGMAVILLE", iesNome: "FACULDADE SIGMA", iesCodigo: "190", cursoCodigo: "191", campus: "FACULDADE SIGMA - CAMPUS CENTRAL" }),
  /** I — as duas disputam a linha "Campus Único - Tauville". */
  tauExata: faculdade({ uf: "SP", municipio: "TAUVILLE", iesNome: "FACULDADE TAU", iesCodigo: "180", cursoCodigo: "270", campus: "FACULDADE TAU - CAMPUS ÚNICO" }),
  tauOutroCurso: faculdade({ uf: "SP", municipio: "TAUVILLE", iesNome: "FACULDADE TAU", iesCodigo: "180", cursoCodigo: "555", campus: "FACULDADE TAU - CAMPUS ÚNICO" }),
};
