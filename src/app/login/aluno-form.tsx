"use client";

import { useActionState } from "react";
import { entrarComoAluno, type EstadoLoginAluno } from "./aluno-actions";

const AVISOS: Record<string, string> = {
  expirou: "Seu acesso não está mais disponível. Fale com o seu consultor.",
  saiu: "Você saiu. Para entrar de novo, digite o seu código.",
};

/** Entrada do aluno: um único campo, o código enviado pelo consultor. */
export default function AlunoForm({ aviso }: { aviso?: string | null }) {
  const [estado, action, pending] = useActionState<EstadoLoginAluno, FormData>(entrarComoAluno, {});
  const info = !estado.erro && aviso ? AVISOS[aviso] : undefined;

  return (
    <form action={action} className="rise w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
      <div className="mb-6 text-center">
        <h1 className="t-section text-brand-dark">Área do aluno</h1>
        <p className="text-sm text-muted">Entre com o código que seu consultor enviou</p>
      </div>

      <label className="mb-4 block text-sm font-semibold">
        Código de acesso
        <input
          name="codigo"
          key={estado.codigo ?? ""}
          defaultValue={estado.codigo}
          required
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          placeholder="MT-XXXX-XXXX"
          maxLength={20}
          className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.12em] uppercase outline-none placeholder:tracking-[0.12em] placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>

      {estado.erro && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {info && <p className="mb-3 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">{info}</p>}

      <button
        disabled={pending}
        className="min-h-11 w-full rounded-full bg-brand py-3 text-sm font-bold text-white transition hover:bg-brand/90 disabled:opacity-60"
      >
        {pending ? "Aguarde…" : "Entrar"}
      </button>
      <p className="mt-4 text-center text-xs text-muted">O código é pessoal. Não compartilhe com outras pessoas.</p>
    </form>
  );
}
