"use client";

import { useActionState, useState } from "react";
import { ESTADOS, MODALIDADES } from "@/lib/dominio";
import { MODALIDADE_NOME, nomeEstado } from "@/lib/dominio";
import { fmtNota, lerNota } from "@/lib/nota";
import { consultar, type EstadoConsulta } from "./actions";

const campo =
  "mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

/**
 * Formulário da consulta: nota, modalidade e um estado. Antes de gastar a consulta do dia,
 * mostra um resumo para o aluno confirmar. A validação final acontece no servidor.
 */
export default function ConsultaForm() {
  const [estado, action, pending] = useActionState<EstadoConsulta, FormData>(consultar, {});
  const [nota, setNota] = useState("");
  const [modalidade, setModalidade] = useState("AC");
  const [uf, setUf] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [aviso, setAviso] = useState("");
  // Erro do servidor que o aluno já viu e corrigiu: não deve travar a próxima confirmação.
  const [ignorado, setIgnorado] = useState<EstadoConsulta | null>(null);
  const erroServidor = estado !== ignorado ? estado.erro : undefined;

  function revisar(e: React.FormEvent) {
    e.preventDefault();
    const n = lerNota(nota);
    if (n === null) return setAviso("Digite uma nota entre 0 e 1000, com vírgula ou ponto (ex.: 745,3).");
    if (!uf) return setAviso("Escolha o estado.");
    setAviso("");
    setIgnorado(estado);
    setConfirmando(true);
  }

  const n = lerNota(nota);
  const erro = aviso || erroServidor;

  if (confirmando && n !== null && !erroServidor) {
    return (
      <form action={action} className="rise rounded-2xl border-2 border-brand bg-white p-5">
        <input type="hidden" name="nota" value={nota} />
        <input type="hidden" name="modalidade" value={modalidade} />
        <input type="hidden" name="uf" value={uf} />
        <p className="t-caps text-muted">Confirme a consulta de hoje</p>
        <p className="mt-2 text-lg font-bold text-brand-dark">
          Nota {fmtNota(n)}, {MODALIDADE_NOME[modalidade].toLowerCase()}, {nomeEstado(uf)}. Confirma?
        </p>
        <p className="mt-1 text-sm text-muted">Você tem 1 consulta por dia. Depois de confirmar, ela é usada.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            disabled={pending}
            className="min-h-11 rounded-full bg-brand px-5 text-sm font-bold text-white transition hover:bg-brand/90 disabled:opacity-60"
          >
            {pending ? "Consultando…" : "Confirmar e consultar"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirmando(false)}
            className="min-h-11 rounded-full border border-border-strong px-5 text-sm font-semibold text-brand transition hover:bg-brand/5"
          >
            Corrigir
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={revisar} className="rounded-2xl border border-border bg-white p-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-bold text-brand-dark">
          Sua nota no ENEM
          <input
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            inputMode="decimal"
            placeholder="ex.: 745,3"
            autoComplete="off"
            className={`${campo} !border-brand tabular text-xl font-bold`}
          />
        </label>
        <label className="text-sm font-semibold">
          Modalidade
          <select value={modalidade} onChange={(e) => setModalidade(e.target.value)} className={campo}>
            {MODALIDADES.map((m) => (
              <option key={m} value={m}>
                {MODALIDADE_NOME[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Estado
          <select value={uf} onChange={(e) => setUf(e.target.value)} className={campo}>
            <option value="">Escolha o estado</option>
            {ESTADOS.map(([u, nome]) => (
              <option key={u} value={u}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      {erro && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}

      <button className="mt-4 min-h-11 w-full rounded-full bg-brand px-5 text-sm font-bold text-white transition hover:bg-brand/90 sm:w-auto">
        Ver minhas 3 faculdades
      </button>
    </form>
  );
}
