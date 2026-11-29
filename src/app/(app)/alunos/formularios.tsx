"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  bloquearAluno,
  criarAluno,
  editarAluno,
  liberarExtra,
  renovarAluno,
  transferirAluno,
  transferirTodos,
  trocarCodigo,
  type Resultado,
} from "./actions";

export interface Consultor {
  id: string;
  nome: string;
  temWhatsapp: boolean;
}

export const campo =
  "mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const botao = "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-bold transition disabled:opacity-60";
const primario = `${botao} bg-brand text-white hover:bg-brand/90`;
const secundario = `${botao} border border-border-strong bg-white text-brand hover:bg-brand/5`;

function Mensagem({ r }: { r: Resultado }) {
  if (r.erro) return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{r.erro}</p>;
  if (r.ok) return <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{r.ok}</p>;
  return null;
}

/** Novo aluno: nome, WhatsApp e consultor responsável (já preenchido com quem está criando). */
export function NovoAlunoForm({ eu, admin, consultores }: { eu: string; admin: boolean; consultores: Consultor[] }) {
  const [estado, action, pending] = useActionState<Resultado, FormData>(criarAluno, {});
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-border bg-white p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          Nome do aluno
          <input name="nome" required maxLength={120} autoComplete="off" className={campo} />
        </label>
        <label className="text-sm font-semibold">
          WhatsApp do aluno
          <input name="whatsapp" required inputMode="tel" placeholder="(11) 91234-5678" autoComplete="off" className={campo} />
        </label>
      </div>
      <label className="text-sm font-semibold">
        Consultor responsável
        <select name="consultantId" defaultValue={eu} disabled={!admin} className={`${campo} disabled:bg-slate-50 disabled:text-muted`}>
          {consultores.map((c) => (
            <option key={c.id} value={c.id} disabled={!c.temWhatsapp}>
              {c.nome}
              {c.temWhatsapp ? "" : " (sem WhatsApp no perfil)"}
            </option>
          ))}
        </select>
      </label>
      <Mensagem r={estado} />
      <button disabled={pending} className={`${primario} sm:justify-self-start`}>
        {pending ? "Gerando…" : "Cadastrar e gerar código"}
      </button>
    </form>
  );
}

/** Admin: transferir todos os alunos de um consultor para outro. */
export function TransferirTodosForm({ consultores }: { consultores: Consultor[] }) {
  const [estado, action, pending] = useActionState<Resultado, FormData>(transferirTodos, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Transferir TODOS os alunos do primeiro consultor para o segundo?")) e.preventDefault();
      }}
      className="grid gap-4 rounded-2xl border border-border bg-white p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          De
          <select name="de" required defaultValue="" className={campo}>
            <option value="" disabled>Escolha</option>
            {consultores.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Para
          <select name="para" required defaultValue="" className={campo}>
            <option value="" disabled>Escolha</option>
            {consultores.filter((c) => c.temWhatsapp).map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </label>
      </div>
      <Mensagem r={estado} />
      <button disabled={pending} className={`${secundario} sm:justify-self-start`}>
        {pending ? "Transferindo…" : "Transferir todos"}
      </button>
    </form>
  );
}

/** Ações da ficha do aluno. Cada uma pede confirmação quando corta ou troca o acesso. */
export function AcoesAluno({
  alunoId,
  bloqueado,
  jaAcessou,
  admin,
  consultorAtual,
  consultores,
  nome,
  whatsapp,
}: {
  alunoId: string;
  bloqueado: boolean;
  jaAcessou: boolean;
  admin: boolean;
  consultorAtual: string;
  consultores: Consultor[];
  nome: string;
  whatsapp: string;
}) {
  const router = useRouter();
  const [res, setRes] = useState<Resultado>({});
  const [pending, start] = useTransition();
  const [destino, setDestino] = useState(consultorAtual);
  const [editando, setEditando] = useState(false);
  const [nomeV, setNomeV] = useState(nome);
  const [whatsV, setWhatsV] = useState(whatsapp);

  const rodar = (fn: () => Promise<Resultado>, pergunta?: string) => {
    if (pergunta && !confirm(pergunta)) return;
    start(async () => {
      const r = await fn();
      setRes(r);
      if (r.ok) {
        setEditando(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-2 sm:flex sm:flex-wrap">
        <button disabled={pending || !jaAcessou} title={jaAcessou ? "" : "O prazo só começa no primeiro acesso"} onClick={() => rodar(() => renovarAluno(alunoId))} className={secundario}>
          Renovar +3 meses
        </button>
        <button disabled={pending} onClick={() => rodar(() => liberarExtra(alunoId))} className={secundario}>
          Liberar consulta extra (hoje)
        </button>
        <button
          disabled={pending}
          onClick={() => rodar(() => trocarCodigo(alunoId), "Trocar o código? O código atual para de funcionar na hora.")}
          className={secundario}
        >
          Trocar código
        </button>
        <button
          disabled={pending}
          onClick={() =>
            rodar(() => bloquearAluno(alunoId, !bloqueado), bloqueado ? undefined : "Bloquear o acesso? O aluno sai na hora, mesmo com a página aberta.")
          }
          className={bloqueado ? primario : `${botao} border border-red-300 bg-white text-red-700 hover:bg-red-50`}
        >
          {bloqueado ? "Desbloquear" : "Bloquear"}
        </button>
        <button disabled={pending} onClick={() => setEditando((v) => !v)} className={secundario}>
          Corrigir dados
        </button>
      </div>

      {editando && (
        <div className="grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-sm font-semibold">
            Nome
            <input value={nomeV} onChange={(e) => setNomeV(e.target.value)} maxLength={120} className={campo} />
          </label>
          <label className="text-sm font-semibold">
            WhatsApp
            <input value={whatsV} onChange={(e) => setWhatsV(e.target.value)} inputMode="tel" className={campo} />
          </label>
          <button disabled={pending} onClick={() => rodar(() => editarAluno(alunoId, nomeV, whatsV))} className={primario}>
            Salvar
          </button>
        </div>
      )}

      {admin && (
        <div className="grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="text-sm font-semibold">
            Transferir para (somente admin)
            <select value={destino} onChange={(e) => setDestino(e.target.value)} className={campo}>
              {consultores.map((c) => (
                <option key={c.id} value={c.id} disabled={!c.temWhatsapp}>
                  {c.nome}
                  {c.temWhatsapp ? "" : " (sem WhatsApp no perfil)"}
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={pending || destino === consultorAtual}
            onClick={() => rodar(() => transferirAluno(alunoId, destino), "Transferir este aluno? O botão de WhatsApp dele passa a abrir a conversa do novo consultor.")}
            className={secundario}
          >
            Transferir
          </button>
        </div>
      )}

      <Mensagem r={res} />
    </div>
  );
}
