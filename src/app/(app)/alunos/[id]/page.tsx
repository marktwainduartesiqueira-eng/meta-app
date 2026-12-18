import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";
import { MODALIDADE_NOME, nomeEstado } from "@/lib/dominio";
import { fmtNota } from "@/lib/nota";
import { formatarTelefone, linkWhatsApp, mensagemCodigo } from "@/lib/aluno/whatsapp";
import { situacaoAluno } from "@/lib/aluno/cadastro";
import { type ResultadoSalvo } from "@/lib/aluno/consulta-salva";
import { COLUNAS_ALUNO, SELO_SITUACAO, dataBR, listarConsultores, type AlunoRow } from "../dados";
import { AcoesAluno } from "../formularios";

export const metadata = { title: "Ficha do aluno" };

interface ConsultaRow {
  id: string;
  created_at: string;
  nota: number;
  modalidade: string;
  uf: string;
  extra: boolean;
  results: ResultadoSalvo;
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Ficha do aluno: código, situação, envio pelo WhatsApp, ações e histórico de consultas. */
export default async function FichaAluno({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const [{ id }, { novo }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();

  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD
  const [{ data: aluno }, { data: consultas }, { count: extrasHoje }, consultores] = await Promise.all([
    supabase.from("students").select(COLUNAS_ALUNO).eq("id", id).maybeSingle(),
    supabase.from("student_queries").select("id,created_at,nota,modalidade,uf,extra,results").eq("student_id", id).order("created_at", { ascending: false }),
    supabase.from("student_credits").select("id", { count: "exact", head: true }).eq("student_id", id).eq("valid_on", hoje).is("used_at", null),
    listarConsultores(supabase, me),
  ]);
  if (!aluno) notFound(); // inexistente ou de outro consultor: a RLS não devolve
  const a = aluno as AlunoRow;
  const lista = (consultas ?? []) as ConsultaRow[];
  const sit = situacaoAluno(a);
  const admin = me.papel === "admin";

  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const envio = linkWhatsApp(a.whatsapp, mensagemCodigo(a.nome.trim().split(/\s+/)[0], `${origem}/login`, a.code));
  const responsavel = consultores.find((c) => c.id === a.consultant_id)?.nome ?? "—";

  return (
    <div className="grid gap-6">
      <Link href="/alunos" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
        ← Alunos
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="t-title text-brand-dark">{a.nome}</h1>
          <p className="text-sm text-muted">
            WhatsApp {formatarTelefone(a.whatsapp)} · responsável: {responsavel} · cadastrado em {dataBR(a.created_at)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${SELO_SITUACAO[sit]}`}>
          {sit}
          {a.expires_at && sit !== "Ainda não acessou" ? ` · até ${dataBR(a.expires_at)}` : ""}
        </span>
      </header>

      {novo && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Aluno cadastrado. Agora envie o código pelo WhatsApp.
        </p>
      )}

      <section className="grid gap-3 rounded-2xl border border-border bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="t-caps text-muted">Código de acesso</p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-[0.12em] text-brand-dark">{a.code}</p>
          <p className="mt-1 text-xs text-muted">
            {a.first_access_at ? `Primeiro acesso em ${dataBR(a.first_access_at)}.` : "Ainda não usado: o prazo de 3 meses começa no primeiro acesso."}
            {extrasHoje ? ` Consulta extra liberada hoje (${extrasHoje}).` : ""}
          </p>
        </div>
        <a
          href={envio}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#1f9d55] px-5 text-sm font-bold text-white transition hover:bg-[#188a49]"
        >
          Enviar pelo WhatsApp
        </a>
      </section>

      <section className="grid gap-3">
        <h2 className="t-caps text-muted">Ações</h2>
        <AcoesAluno
          alunoId={a.id}
          bloqueado={!!a.blocked_at}
          jaAcessou={!!a.first_access_at}
          admin={admin}
          consultorAtual={a.consultant_id}
          consultores={consultores}
          nome={a.nome}
          whatsapp={formatarTelefone(a.whatsapp)}
        />
      </section>

      <section className="grid gap-3">
        <h2 className="t-caps text-muted">Histórico de consultas ({lista.length})</h2>
        {lista.length === 0 ? (
          <p className="rounded-2xl border border-border bg-white p-5 text-sm text-muted">O aluno ainda não fez consultas.</p>
        ) : (
          <ul className="grid gap-2">
            {lista.map((q) => (
              <li key={q.id} className="rounded-2xl border border-border bg-white px-4 py-3">
                <p className="text-xs font-semibold text-muted tabular">
                  {quando(q.created_at)}
                  {q.extra ? " · consulta extra" : ""}
                </p>
                <p className="font-semibold text-brand-dark">
                  Nota {fmtNota(Number(q.nota))} · {MODALIDADE_NOME[q.modalidade] ?? q.modalidade} · {nomeEstado(q.uf)}
                </p>
                <ul className="mt-1 text-sm text-muted">
                  {q.results.items.map((it) => (
                    <li key={it.id}>
                      {it.info.ies_nome.replace(/\s*-\s*$/, "")} ({it.info.municipio ?? it.info.uf}) — chance {it.res.chance}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
