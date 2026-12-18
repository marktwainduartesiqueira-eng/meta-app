"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { parseSheet, type ParsedSheet, type Rows } from "@/lib/collect/sheet";
import { buildCollections } from "@/lib/collect/pipeline";
import { indexTemplate, matchAllToTemplate, type MatchResult, type MetodoCasamento, type TemplateEntry, type TemplateIndex } from "@/lib/collect/template";
import { fillTemplate, type FillItem } from "@/lib/collect/fill-template";
import { MODALITY_ORDER, type SheetCollection } from "@/lib/collect/types";
import { chaveDaMemoria, lerMemoria, montarMemoria, type Salvo } from "@/lib/collect/memoria";
import {
  celulasPrevistas,
  diagnosticarBase,
  mensagemDownload,
  resumirPorModalidade,
  type DiagnosticoBase,
  type ResumoModalidade,
} from "@/lib/collect/avisos";
import { MODALIDADE_PADRAO } from "@/lib/dominio";
import { campoFiltroComRotulo } from "@/lib/ui";

type NumKey = "inscritos" | "preSelecionados" | "postergados" | "desistentes" | "reprovados" | "posicaoUltimoChamado" | "notaUltimoAprovado";
const NUM_FIELDS: { key: NumKey; label: string }[] = [
  { key: "inscritos", label: "Inscritos" },
  { key: "preSelecionados", label: "Pré-sel." },
  { key: "postergados", label: "Posterg." },
  { key: "desistentes", label: "Desist." },
  { key: "reprovados", label: "Reprov." },
  { key: "posicaoUltimoChamado", label: "Pos. último" },
  { key: "notaUltimoAprovado", label: "Nota último" },
];

interface Job {
  key: string;
  c: SheetCollection;
  match: MatchResult;
  chosen: TemplateEntry | null;
  confirmedMatch: boolean;
  values: Record<NumKey, number | null>;
  manual: NumKey[];
  /** Valor recalculado que divergiu de uma correção manual preservada. */
  divergent: NumKey[];
  approved: boolean;
}


const entryKey = (e: TemplateEntry) => `${e.sheet}#${e.rowIndex}`;

function sheetRows(ws: XLSX.WorkSheet): { rows: Rows; offset: number } {
  const offset = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]).s.r : 0;
  return { rows: XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" }) as Rows, offset };
}

const tick = () => new Promise((r) => setTimeout(r, 30));

/** Por que uma faculdade foi ligada a uma linha da base sem ser pelos códigos de IES e de curso. */
const MOTIVO_DO_CASAMENTO: Record<Exclude<MetodoCasamento, "codigo">, string> = {
  "ies-cidade": "Mesmo código da IES e mesma cidade (o código do curso mudou ou não está na base)",
  nome: "Linha da base sem código da IES: casada por estado, cidade e nome da IES",
  "ies-unica": "A IES tem uma única linha neste estado, mas a cidade não está escrita nela",
  campus: "Mesmo campus e cidade, mas a IES tem outro código ou outro nome na base",
};

/** Diagnóstico da planilha-base ao carregar: o que costuma passar em silêncio (seção 5.1 do PRD). */
function DiagnosticoPanel({ d }: { d: DiagnosticoBase }) {
  const semCodigo = d.semCodigoIes + d.semCodigoCurso + d.semNenhumCodigo;
  const tudoCerto = semCodigo === 0 && d.duplicadas.length === 0 && d.abasSemTitulos.length === 0;
  if (tudoCerto) return <p className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">Diagnóstico da base: sem problemas encontrados.</p>;
  return (
    <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <h2 className="font-bold text-brand-dark">Diagnóstico da planilha-base</h2>
      {d.abasSemTitulos.length > 0 && (
        <p className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-800">
          Atenção: as colunas de coleta (F:M, linha 2) estão sem título na aba {d.abasSemTitulos.join(", ")}. Nada será gravado nessa aba, mesmo que
          haja faculdades aprovadas. Corrija os títulos na planilha-base antes de baixar.
        </p>
      )}
      {semCodigo > 0 && (
        <p>
          <b>{semCodigo}</b> linhas de faculdade (somadas as abas) estão sem algum código: {d.semNenhumCodigo} sem nenhum código, {d.semCodigoCurso} sem o
          código do curso e {d.semCodigoIes} sem o código da IES. O app agora tenta casá-las por nome e cidade, e lista o que casou assim.
        </p>
      )}
      {d.duplicadas.length > 0 && (
        <div>
          <p>
            <b>{d.duplicadas.length}</b> {d.duplicadas.length === 1 ? "linha repetida" : "linhas repetidas"} na base (mesma IES, mesmo curso e mesmo campus). O app
            não casa sozinho com linhas repetidas; limpe a duplicata na planilha:
          </p>
          <ul className="ml-5 list-disc text-muted">
            {d.duplicadas.slice(0, 8).map((x) => (
              <li key={`${x.modalidade}${x.iesCodigo}${x.cursoCodigo}${x.campus}`}>
                aba {x.modalidade}: IES {x.iesCodigo}, curso {x.cursoCodigo}, {x.campus} ({x.linhas} linhas)
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ColetaForm() {
  const [edition, setEdition] = useState("");
  const [tplFile, setTplFile] = useState<File | null>(null);
  const [rawFiles, setRawFiles] = useState<File[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tpl, setTpl] = useState<{ bytes: ArrayBuffer; index: TemplateIndex; offsets: Record<string, number> } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [diag, setDiag] = useState<DiagnosticoBase | null>(null);
  const [resumo, setResumo] = useState<ResumoModalidade[] | null>(null);

  // Memória no navegador, por edição (mesma chave dos valores à mão): valores digitados, linha confirmada ou
  // trocada e "Aprovar mesmo assim" não se perdem ao sair da tela. Parte B (banco) não está implementada.
  function loadSaved(): Record<string, Salvo> {
    try {
      return lerMemoria(localStorage.getItem(chaveDaMemoria(edition)));
    } catch {
      return {};
    }
  }
  function persist(next: Job[]) {
    const out = montarMemoria(
      next.map((j) => ({
        key: j.key,
        valoresManuais: Object.fromEntries(j.manual.map((k) => [k, j.values[k]])),
        linhaConfirmada: j.confirmedMatch && j.chosen ? entryKey(j.chosen) : null,
        aprovada: j.approved,
      })),
    );
    try {
      localStorage.setItem(chaveDaMemoria(edition), JSON.stringify(out));
    } catch {
      /* armazenamento indisponível: as decisões valem só nesta sessão */
    }
  }

  async function process() {
    if (!tplFile || rawFiles.length === 0) return;
    setBusy(true);
    setJobs([]);
    setDiag(null);
    setResumo(null);
    try {
      setMsg("Lendo a planilha-base…");
      await tick();
      const tplBytes = await tplFile.arrayBuffer();
      const twb = XLSX.read(tplBytes, { type: "array" });
      const offsets: Record<string, number> = {};
      const tplSheets = twb.SheetNames.map((name) => {
        const { rows, offset } = sheetRows(twb.Sheets[name]);
        offsets[name] = offset;
        return { name, rows };
      });
      const index = indexTemplate(tplSheets);
      setTpl({ bytes: tplBytes, index, offsets });
      setDiag(diagnosticarBase(tplSheets));

      const parsed: ParsedSheet[] = [];
      for (const file of rawFiles) {
        setMsg(`Lendo ${file.name}…`);
        await tick();
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        for (const name of wb.SheetNames) {
          const p = parseSheet(`${file.name.replace(/\.xlsx$/i, "")} / ${name}`, sheetRows(wb.Sheets[name]).rows);
          if (p) parsed.push(p);
        }
      }

      setMsg("Aplicando as regras de coleta…");
      await tick();
      const saved = loadSaved();
      const entryByKey = new Map(index.entries.map((e) => [entryKey(e), e]));
      const colecoes = buildCollections(parsed);
      // Casa todas de uma vez: cada linha da base recebe no máximo uma faculdade (em disputa, vence o melhor casamento).
      const casamentos = matchAllToTemplate(colecoes.map((x) => x.collection), index);
      const built: Job[] = colecoes.map(({ key, collection }, i) => {
        const match = casamentos[i];
        const sv = saved[key];
        const r = collection.result;
        const values: Record<NumKey, number | null> = {
          inscritos: r.inscritos,
          preSelecionados: r.corteClassificacao === null ? null : r.preSelecionados,
          postergados: r.corteClassificacao === null ? null : r.postergados,
          desistentes: r.corteClassificacao === null ? null : r.desistentes,
          reprovados: r.corteClassificacao === null ? null : r.reprovados,
          posicaoUltimoChamado: r.posicaoUltimoChamado,
          notaUltimoAprovado: r.notaUltimoAprovado,
        };
        const manual: NumKey[] = [];
        const divergent: NumKey[] = [];
        for (const [k, v] of Object.entries(sv?.values ?? {}) as [NumKey, number | null][]) {
          if (values[k] !== v) divergent.push(k);
          values[k] = v;
          manual.push(k);
        }
        const savedEntry = sv?.entryKey ? entryByKey.get(sv.entryKey) : undefined;
        return {
          key,
          c: collection,
          match,
          // "Provável" já vem pré-preenchida, mas só entra na planilha depois do clique de confirmação.
          chosen: savedEntry ?? (match.status !== "revisar" ? match.entry : null),
          confirmedMatch: !!savedEntry,
          values,
          manual,
          divergent,
          approved: !!sv?.approved,
        };
      });
      built.sort((a, b) => (a.c.meta.uf + a.c.meta.iesNome).localeCompare(b.c.meta.uf + b.c.meta.iesNome));
      setJobs(built);
      setMsg(`${built.length} faculdades/modalidades processadas a partir de ${parsed.length} abas.`);
    } catch (e) {
      setMsg(`ERRO — ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const rowUse = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach((j) => j.chosen && m.set(entryKey(j.chosen), (m.get(entryKey(j.chosen)) ?? 0) + 1));
    return m;
  }, [jobs]);

  function reasons(j: Job): string[] {
    const out = [...j.c.result.revisar];
    if (!j.chosen) out.push(`REVISAR — ${j.match.reason || "FACULDADE NÃO CORRESPONDIDA"}`);
    else if (j.match.status !== "auto" && !j.confirmedMatch) {
      out.push(j.match.status === "provavel" ? "REVISAR — CORRESPONDÊNCIA PROVÁVEL: CONFIRME A LINHA" : "REVISAR — CONFIRME A CORRESPONDÊNCIA");
    }
    if (j.chosen && (rowUse.get(entryKey(j.chosen)) ?? 0) > 1) out.push("LINHA DA PLANILHA-BASE USADA POR MAIS DE UMA FACULDADE");
    if (j.divergent.length) out.push("CORREÇÃO MANUAL PRESERVADA DIFERE DO NOVO CÁLCULO");
    return out;
  }

  function update(key: string, fn: (j: Job) => Job) {
    setJobs((prev) => {
      const next = prev.map((j) => (j.key === key ? fn(j) : j));
      persist(next);
      return next;
    });
  }

  const status = (j: Job) => reasons(j);
  const exportable = (j: Job) => !!j.chosen && (status(j).length === 0 || j.approved) && (rowUse.get(entryKey(j.chosen)) ?? 0) === 1;

  const counts = {
    total: jobs.length,
    ok: jobs.filter((j) => status(j).length === 0).length,
    out: jobs.filter(exportable).length,
  };

  async function download() {
    if (!tpl) return;
    setBusy(true);
    try {
      const items: FillItem[] = jobs.filter(exportable).map((j) => ({ entry: j.chosen!, values: j.values }));
      const { bytes, written, skipped, heightsAdjusted } = await fillTemplate(tpl.bytes, tpl.index, items, tpl.offsets);
      setResumo(resumirPorModalidade(celulasPrevistas(tpl.index, items)));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `Dados Coletados - FIES ${edition}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg(mensagemDownload({ faculdades: items.length, celulas: written, formulasPreservadas: skipped, alturasAjustadas: heightsAdjusted }));
    } catch (e) {
      setMsg(`ERRO ao gerar a planilha — ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const tabStats = MODALITY_ORDER.map((m) => {
    const list = jobs.filter((j) => (j.c.modality ?? "?") === m);
    return { m, total: list.length, pending: list.filter((j) => status(j).length > 0).length };
  });
  const unknown = jobs.filter((j) => !j.c.modality).length;
  const activeTab = tab ?? tabStats.find((t) => t.total > 0)?.m ?? MODALIDADE_PADRAO;
  const shown = jobs.filter(
    (j) => (j.c.modality ?? "?") === activeTab && (!onlyPending || status(j).length > 0),
  );
  // Casadas por nome ou cidade (e não só pelos códigos): nunca silenciosas, o Mark confere antes de baixar.
  // Os de maior risco primeiro (aguardando confirmação, nome, campus, IES única); os de IES + cidade, que são a maioria, depois.
  const RISCO: Record<MetodoCasamento, number> = { "ies-unica": 0, campus: 1, nome: 2, "ies-cidade": 3, codigo: 4 };
  const porNomeOuCidade = jobs
    .filter((j) => j.chosen && j.chosen === j.match.entry && j.match.method && j.match.method !== "codigo")
    .sort((x, y) => RISCO[x.match.method!] - RISCO[y.match.method!]);
  const aguardandoConfirmacao = porNomeOuCidade.filter((j) => j.match.status === "provavel" && !j.confirmedMatch).length;
  const cell = "px-3 py-2";
  const fileInput = "mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-4 file:py-2 file:text-white";

  return (
    <div className="space-y-6">
      <div className="grid gap-5 rounded-2xl border border-border bg-card p-6 md:grid-cols-3">
        <label className="text-sm font-semibold">
          1. Planilha-base (Tabela Modelo.xlsx)
          <input type="file" accept=".xlsx" className={fileInput} onChange={(e) => setTplFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="text-sm font-semibold">
          2. Planilhas brutas do MEC (uma ou mais)
          <input type="file" accept=".xlsx" multiple className={fileInput} onChange={(e) => setRawFiles([...(e.target.files ?? [])])} />
          <span className="mt-1 block text-xs font-normal text-muted">Tabela 1 e Tabela 2 da mesma modalidade são consolidadas.</span>
        </label>
        <div className="flex flex-col justify-between gap-3">
          <label className="text-sm font-semibold">
            Edição
            <input value={edition} onChange={(e) => setEdition(e.target.value)} placeholder="ex.: 2026.2" className={campoFiltroComRotulo} />
          </label>
          <button onClick={process} disabled={busy || !tplFile || rawFiles.length === 0 || !edition.trim()} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {busy ? "Processando…" : "Processar"}
          </button>
        </div>
      </div>

      {msg && <p className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-800">{msg}</p>}

      {diag && <DiagnosticoPanel d={diag} />}

      {resumo && (
        <div className="rounded-2xl border border-border bg-card p-4 text-sm">
          <h2 className="mb-2 font-bold text-brand-dark">Resumo por modalidade (o que foi gravado em cada aba)</h2>
          <table className="w-full max-w-xl text-left">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-4">Aba</th>
                <th className="py-1 pr-4">Faculdades</th>
                <th className="py-1 pr-4">Células</th>
                <th className="py-1">Situação</th>
              </tr>
            </thead>
            <tbody>
              {resumo.map((r) => (
                <tr key={r.modality} className="border-t border-border">
                  <td className="py-1 pr-4 font-medium">{r.modality}</td>
                  <td className="py-1 pr-4 tabular">{r.faculdades}</td>
                  <td className="py-1 pr-4 tabular">{r.celulas.toLocaleString("pt-BR")}</td>
                  <td className="py-1">
                    {r.alerta ? (
                      <span className="font-semibold text-red-700">
                        Nenhuma célula gravada nesta aba. Confira os títulos das colunas F:M (linha 2) da planilha-base.
                      </span>
                    ) : r.faculdades === 0 ? (
                      <span className="text-muted">sem faculdades</span>
                    ) : (
                      <span className="text-emerald-700">ok</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {jobs.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <div className="text-sm">
              <b>{counts.total}</b> registros · <b className="text-emerald-700">{counts.ok}</b> validados ·{" "}
              <b className="text-amber-700">{counts.total - counts.ok}</b> para revisar · <b>{counts.out}</b> serão preenchidos
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} /> Só pendências
            </label>
            <button onClick={download} disabled={busy || counts.out === 0} className="ml-auto rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              Baixar planilha preenchida
            </button>
          </div>
          {porNomeOuCidade.length > 0 && (
            <details open={aguardandoConfirmacao > 0} className="rounded-2xl border border-border bg-card p-4 text-sm">
              <summary className="cursor-pointer font-bold text-brand-dark">
                Casadas por nome, cidade ou campus ({porNomeOuCidade.length})
                {aguardandoConfirmacao > 0 && <span className="ml-2 font-semibold text-amber-800">· {aguardandoConfirmacao} aguardando sua confirmação</span>}
              </summary>
              <p className="mt-1 text-xs text-muted">
                Estas faculdades não foram ligadas pelos códigos de IES e de curso. Confira a linha da base escolhida antes de baixar.
              </p>
              <div className="scroll-shadow mt-2 max-h-80 overflow-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-card text-muted">
                    <tr>
                      <th className="py-1 pr-3">Faculdade da lista do MEC</th>
                      <th className="py-1 pr-3">Linha da base escolhida</th>
                      <th className="py-1">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {porNomeOuCidade.map((j) => (
                      <tr key={j.key} className="border-t border-border align-top">
                        <td className="py-1.5 pr-3">
                          <div className="font-medium">{j.c.meta.iesNome}</div>
                          <div className="text-muted">{j.c.meta.uf} · {j.c.meta.municipio} · {j.c.modality}</div>
                        </td>
                        <td className="py-1.5 pr-3">
                          <div className="font-medium">{j.chosen!.iesNome}</div>
                          <div className="text-muted">{j.chosen!.campus} · aba {j.chosen!.sheet}, linha {j.chosen!.rowIndex + (tpl?.offsets[j.chosen!.sheet] ?? 0) + 1}</div>
                        </td>
                        <td className="py-1.5">
                          {MOTIVO_DO_CASAMENTO[j.match.method as Exclude<MetodoCasamento, "codigo">]}
                          {j.match.status === "provavel" && (
                            <div className={j.confirmedMatch ? "font-semibold text-emerald-700" : "font-semibold text-amber-800"}>
                              {j.confirmedMatch ? "Confirmada" : "Aguardando confirmação"}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          <p className="text-xs text-muted">
            Linhas com pendência só entram na planilha se você marcar “Aprovar mesmo assim”. As “prováveis” pedem um clique em “Confirmar esta linha”. TX rotação nunca é preenchida.
            Valores que você editar, linhas confirmadas ou trocadas e aprovações ficam salvos neste navegador (por edição) e não se perdem ao sair da tela nem ao reprocessar.
          </p>

          <div className="flex flex-wrap gap-2">
            {tabStats.map((t) => (
              <button
                key={t.m}
                onClick={() => setTab(t.m)}
                disabled={t.total === 0}
                className={`rounded-full border px-5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                  activeTab === t.m ? "border-brand bg-brand text-white" : "border-border bg-card"
                }`}
              >
                {t.m}
                <span className="ml-2 text-xs">
                  {t.total === 0 ? "não enviada" : t.pending === 0 ? `${t.total} ✓` : `${t.total} · ${t.pending} a revisar`}
                </span>
              </button>
            ))}
          </div>
          {unknown > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {unknown} registro(s) com modalidade não reconhecida não aparecem nas abas e não serão preenchidos.
            </p>
          )}

          <div className="rise scroll-shadow max-h-[75dvh] overflow-auto rounded-2xl border border-border bg-card">
            <table className="sticky-first w-full text-sm">
              <thead className="sticky top-0 z-10 bg-brand-dark text-left text-white">
                <tr>
                  <th className={cell}>UF</th>
                  <th className={cell}>Faculdade / município</th>
                  <th className={cell}>Cód. IES / curso</th>
                  {NUM_FIELDS.map((f) => (
                    <th key={f.key} className={cell}>{f.label}</th>
                  ))}
                  <th className={cell}>Linha na planilha-base</th>
                  <th className={`${cell} min-w-64`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((j) => {
                  const rs = status(j);
                  return (
                    <tr key={j.key} className="border-t border-border align-top">
                      <td className={cell}>{j.c.meta.uf}</td>
                      <td className={cell}>
                        <div className="font-medium">{j.c.meta.iesNome}</div>
                        <div className="text-muted">{j.c.meta.municipio}</div>
                      </td>
                      <td className={cell}>{j.c.meta.iesCodigo}<br />{j.c.meta.cursoCodigo}</td>
                      {NUM_FIELDS.map((f) => (
                        <td key={f.key} className={cell}>
                          <input
                            defaultValue={j.values[f.key] ?? ""}
                            onBlur={(e) => {
                              const raw = e.target.value.trim().replace(",", ".");
                              const v = raw === "" ? null : Number(raw);
                              if (v !== null && !Number.isFinite(v)) return;
                              if (v === j.values[f.key]) return;
                              update(j.key, (x) => ({
                                ...x,
                                values: { ...x.values, [f.key]: v },
                                manual: x.manual.includes(f.key) ? x.manual : [...x.manual, f.key],
                                divergent: x.divergent.filter((d) => d !== f.key),
                              }));
                            }}
                            className={`w-20 rounded border px-1.5 py-1 ${j.manual.includes(f.key) ? "border-accent bg-amber-50" : "border-border"}`}
                          />
                        </td>
                      ))}
                      <td className={`${cell} min-w-72`}>
                        {j.chosen ? (
                          <div className="mb-1.5 rounded-lg bg-slate-50 p-2">
                            <div className="font-medium">{j.chosen.iesNome}</div>
                            <div className="text-muted">{j.chosen.campus}</div>
                            <div className="text-muted">
                              Cód. {j.chosen.iesCodigo}/{j.chosen.cursoCodigo} · aba {j.chosen.sheet}, linha{" "}
                              {j.chosen.rowIndex + (tpl?.offsets[j.chosen.sheet] ?? 0) + 1}
                            </div>
                          </div>
                        ) : (
                          <div className="mb-1.5 text-amber-800">Nenhuma linha escolhida</div>
                        )}
                        <select
                          value={j.chosen ? entryKey(j.chosen) : ""}
                          onChange={(e) => {
                            const all = [...j.match.suggestions.map((s) => s.entry), ...(j.chosen ? [j.chosen] : [])];
                            const found = all.find((x) => entryKey(x) === e.target.value) ?? null;
                            update(j.key, (x) => ({ ...x, chosen: found, confirmedMatch: !!found }));
                          }}
                          title="Trocar a linha da planilha-base"
                          className="w-full rounded border border-border px-1 py-1"
                        >
                          <option value="">— nenhuma —</option>
                          {[...new Map([...(j.chosen ? [j.chosen] : []), ...j.match.suggestions.map((s) => s.entry)].map((e) => [entryKey(e), e])).values()].map((e) => (
                            <option key={entryKey(e)} value={entryKey(e)}>
                              {e.iesNome} — {e.campus} ({e.iesCodigo}/{e.cursoCodigo})
                            </option>
                          ))}
                        </select>
                        <div className="mt-0.5 text-xs text-muted">Trocar correspondência (5 sugestões)</div>
                      </td>
                      <td className={cell}>
                        {rs.length === 0 ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">VALIDADO</span>
                        ) : (
                          <div className="space-y-1">
                            {rs.map((r) => (
                              <div key={r} className="text-amber-800">{r.startsWith("REVISAR") ? r : `REVISAR — ${r}`}</div>
                            ))}
                            {j.match.status === "provavel" && !j.confirmedMatch && j.chosen && (
                              <button
                                type="button"
                                onClick={() => update(j.key, (x) => ({ ...x, confirmedMatch: true }))}
                                className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white"
                              >
                                Confirmar esta linha
                              </button>
                            )}
                            <label className="flex items-center gap-1 text-muted">
                              <input type="checkbox" checked={j.approved} onChange={(e) => update(j.key, (x) => ({ ...x, approved: e.target.checked }))} />
                              Aprovar mesmo assim
                            </label>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
