import type { Metadata } from "next";
import Link from "next/link";
import { getSessaoAluno } from "@/lib/aluno/sessao";
import { contextoAluno } from "@/lib/aluno/dados";
import ConsultaForm from "./consulta-form";
import { AvisoEstimativa, BotaoConsultor, Explicacoes, botao, botaoSecundario } from "./partes";

export const metadata: Metadata = { title: "Área do aluno" };

const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric" });

/** Tela do aluno: saudação, validade, consulta do dia e contato do consultor. */
export default async function AlunoPage() {
  const sessao = (await getSessaoAluno())!; // o layout já garantiu a sessão
  const ctx = await contextoAluno(sessao.studentId);
  const primeiroNome = sessao.nome.trim().split(/\s+/)[0];

  return (
    <div className="grid gap-5">
      <section className="rise">
        <h1 className="t-headline text-brand-dark">Olá, {primeiroNome}!</h1>
        <p className="mt-1 text-muted">
          Seu acesso vale até <strong className="text-foreground">{dataBR(sessao.expiresAt)}</strong>.
        </p>
      </section>

      {!ctx ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          Não foi possível carregar sua área agora. Atualize a página em instantes.
        </p>
      ) : ctx.consultaDisponivel ? (
        <section className="grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="t-section text-brand-dark">Consulta de hoje</h2>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Disponível</span>
          </div>
          <p className="text-sm text-muted">
            Informe sua nota, a modalidade e um estado. Mostramos até 3 faculdades que você ainda não viu.
          </p>
          <ConsultaForm />
        </section>
      ) : (
        <section className="rounded-2xl border border-border bg-white p-5">
          <h2 className="t-section text-brand-dark">Você já fez a consulta de hoje</h2>
          <p className="mt-1 text-sm text-muted">A próxima libera à meia-noite (horário de Brasília).</p>
          {ctx.consultaHoje && (
            <Link href={`/aluno/consultas/${ctx.consultaHoje}`} className={`${botao} mt-4 bg-brand text-white hover:bg-brand/90`}>
              Ver o resultado de hoje
            </Link>
          )}
        </section>
      )}

      <Explicacoes />
      <AvisoEstimativa />

      <nav aria-label="Atalhos" className="grid gap-2 sm:flex sm:flex-wrap">
        <Link href="/aluno/consultas" className={botaoSecundario}>
          Minhas consultas
        </Link>
        {ctx && <BotaoConsultor ctx={ctx} aluno={sessao.nome} />}
      </nav>
    </div>
  );
}
