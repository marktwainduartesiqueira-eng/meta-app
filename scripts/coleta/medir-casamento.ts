/**
 * Mede o casamento (lista do MEC → linha da planilha-base) com as planilhas reais, só lendo.
 *
 *   npx tsx scripts/coleta/medir-casamento.ts <bruta.xlsx> <Tabela Modelo.xlsx> [--salvar base.json] [--comparar base.json]
 *
 * --salvar    grava o que casa hoje (chave da faculdade → aba#linha) para servir de linha de base;
 * --comparar  confere que TODA faculdade que estava casada continua na MESMA linha (regressão do PRD);
 *             termina com código 1 se alguma mudou ou sumiu.
 * Nunca escreve nas planilhas. Os arquivos .json ficam em Tabelas/ (fora do git).
 */
import XLSX from "xlsx";
import { readFileSync, writeFileSync } from "node:fs";
import { parseSheet } from "../../src/lib/collect/sheet";
import { buildCollections } from "../../src/lib/collect/pipeline";
import * as T from "../../src/lib/collect/template";
import type { SheetCollection } from "../../src/lib/collect/types";

const args = process.argv.slice(2);
const [rawFile, tplFile] = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const opt = (nome: string) => (args.includes(nome) ? args[args.indexOf(nome) + 1] : undefined);
if (!rawFile || !tplFile) {
  console.error("Uso: npx tsx scripts/coleta/medir-casamento.ts <bruta.xlsx> <Tabela Modelo.xlsx> [--salvar x.json] [--comparar x.json]");
  process.exit(2);
}

const rd = (f: string) => XLSX.read(readFileSync(f), { type: "buffer" });
const rows = (ws: XLSX.WorkSheet) => XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" }) as never;

const tpl = rd(tplFile);
const idx = T.indexTemplate(tpl.SheetNames.map((name) => ({ name, rows: rows(tpl.Sheets[name]) })));
const raw = rd(rawFile);
const parsed = raw.SheetNames.flatMap((n) => {
  const p = parseSheet(n, rows(raw.Sheets[n]));
  return p ? [p] : [];
});
const cols = buildCollections(parsed);

// Usa a resolução em lote quando ela existir (etapa 3 do PRD); antes, o casamento individual.
const lote = (T as unknown as Record<string, unknown>)["matchAllToTemplate"] as
  | ((cs: SheetCollection[], i: T.TemplateIndex) => T.MatchResult[])
  | undefined;
const resultados = lote ? lote(cols.map((c) => c.collection), idx) : cols.map((c) => T.matchToTemplate(c.collection, idx));

const entryKey = (e: T.TemplateEntry) => `${e.sheet}#${e.rowIndex}`;
const atual: Record<string, string> = {};
const contagem: Record<string, number> = {};
const motivos: Record<string, number> = {};
resultados.forEach((m, i) => {
  contagem[m.status] = (contagem[m.status] ?? 0) + 1;
  if (m.status === "auto" && m.entry) atual[cols[i].key] = entryKey(m.entry);
  else motivos[m.reason || m.status] = (motivos[m.reason || m.status] ?? 0) + 1;
});

const pendentes = resultados.length - (contagem["auto"] ?? 0);
console.log("Registros:", cols.length, "| resolução em lote:", lote ? "sim" : "não (individual)");
console.log("Por nível:", contagem);
console.log("Pendências (não automáticas):", pendentes, motivos);

const salvar = opt("--salvar");
if (salvar) {
  writeFileSync(salvar, JSON.stringify(atual, null, 1));
  console.log(`Linha de base gravada em ${salvar}: ${Object.keys(atual).length} faculdades casadas.`);
}

const comparar = opt("--comparar");
if (comparar) {
  const antes = JSON.parse(readFileSync(comparar, "utf8")) as Record<string, string>;
  const problemas = Object.entries(antes).filter(([k, v]) => atual[k] !== v);
  console.log(`Regressão: ${Object.keys(antes).length - problemas.length} de ${Object.keys(antes).length} faculdades seguem na mesma linha.`);
  for (const [k, v] of problemas) console.log(`  MUDOU/SUMIU: ${k} era ${v}, agora ${atual[k] ?? "(não automática)"}`);
  const novas = Object.keys(atual).filter((k) => !(k in antes)).length;
  console.log(`Novas casadas automaticamente: ${novas}`);
  const emRevisar = contagem["revisar"] ?? 0;
  console.log(
    `Meta do PRD: no máximo 9 em revisar (antes: ${resultados.length - Object.keys(antes).length}); agora: ${emRevisar} em revisar + ${contagem["provavel"] ?? 0} prováveis (um clique) → ${emRevisar <= 9 ? "ATINGIDA" : "ainda acima da meta"}`,
  );
  if (problemas.length) process.exit(1);
}
