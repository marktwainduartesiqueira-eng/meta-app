import Link from "next/link";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";
import { situacaoAluno } from "@/lib/aluno/cadastro";
import { COLUNAS_ALUNO, SELO_SITUACAO, listarConsultores, type AlunoRow } from "./dados";
import { NovoAlunoForm, TransferirTodosForm } from "./formularios";
import { dataBR } from "@/lib/datas";
import { ehAdmin } from "@/lib/acesso";

export const metadata = { title: "Alunos" };

/** Aba Alunos: consultor vê os seus; admin vê todos e transfere. */
export default async function AlunosPage() {
  const me = (await getCurrentProfile())!; // o layout da equipe já garantiu perfil ativo
  const supabase = await createClient();
  const [{ data }, consultores] = await Promise.all([
    supabase.from("students").select(COLUNAS_ALUNO).order("created_at", { ascending: false }),
    listarConsultores(supabase, me),
  ]);
  const alunos = (data ?? []) as AlunoRow[];
  const admin = ehAdmin(me);
  const nomeConsultor = new Map(consultores.map((c) => [c.id, c.nome]));

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="mb-2 t-title text-brand-dark">Alunos</h1>
        <p className="t-lead text-muted">
          Cadastre o aluno, gere o código e envie pelo WhatsApp. O aluno tem 1 consulta por dia, por 3 meses a partir do
          primeiro acesso.
        </p>
      </header>

      <section className="grid gap-3">
        <h2 className="t-caps text-muted">Novo aluno</h2>
        {me.whatsapp ? (
          <NovoAlunoForm eu={me.id} admin={admin} consultores={consultores} />
        ) : (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Antes de gerar o primeiro código, salve o seu WhatsApp em{" "}
            <Link href="/perfil" className="font-bold underline">Meu perfil</Link>. É por ele que os seus alunos falam com você.
          </p>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="t-caps text-muted">
          {admin ? "Todos os alunos" : "Meus alunos"} ({alunos.length})
        </h2>
        {alunos.length === 0 ? (
          <p className="rounded-2xl border border-border bg-white p-5 text-sm text-muted">Nenhum aluno cadastrado ainda.</p>
        ) : (
          <ul className="stagger grid gap-2">
            {alunos.map((a) => {
              const sit = situacaoAluno(a);
              return (
                <li key={a.id}>
                  <Link
                    href={`/alunos/${a.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-white px-4 py-3 transition hover:border-brand"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-brand-dark">{a.nome}</p>
                      <p className="text-xs text-muted">
                        Cadastrado em {dataBR(a.created_at)}
                        {admin && ` · ${nomeConsultor.get(a.consultant_id) ?? "consultor"}`}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${SELO_SITUACAO[sit]}`}>
                      {sit}
                      {sit === "Ativo" && a.expires_at ? ` até ${dataBR(a.expires_at)}` : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {admin && (
        <section className="grid gap-3">
          <h2 className="t-caps text-muted">Transferir todos os alunos de um consultor</h2>
          <TransferirTodosForm consultores={consultores} />
        </section>
      )}
    </div>
  );
}
