import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessaoAluno } from "@/lib/aluno/sessao";
import { consultaDoAluno, contextoAluno } from "@/lib/aluno/dados";
import { MODALIDADE_NOME, nomeEstado } from "@/lib/dominio";
import { fmtNota } from "@/lib/nota";
import { lerResultado } from "@/lib/aluno/consulta-salva";
import { AvisoEstimativa, BotaoConsultor, LinkVoltar, ResultadoLista, botao, botaoSecundario } from "../../partes";
import Link from "next/link";

export const metadata: Metadata = { title: "Resultado da consulta" };

/** Resultado de uma consulta salva (a cópia gravada no dia; não muda quando a base é atualizada). */
export default async function ResultadoConsulta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = (await getSessaoAluno())!;
  const [consulta, ctx] = await Promise.all([consultaDoAluno(sessao.studentId, id), contextoAluno(sessao.studentId)]);
  if (!consulta) notFound(); // inexistente ou de outro aluno: a mesma resposta

  const { editions, items } = lerResultado(consulta.resultado);
  const dia = new Date(consulta.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return (
    <div className="grid gap-4">
      <LinkVoltar href="/aluno">Início</LinkVoltar>
      <header>
        <p className="t-caps text-muted">Consulta de {dia}</p>
        <h1 className="t-headline text-brand-dark">
          {items.length === 1 ? "Sua faculdade" : `Suas ${items.length} faculdades`}
        </h1>
        <p className="mt-1 text-muted">
          Nota {fmtNota(consulta.nota)} · {MODALIDADE_NOME[consulta.modalidade] ?? consulta.modalidade} · {nomeEstado(consulta.uf)}
        </p>
      </header>

      <AvisoEstimativa />
      <ResultadoLista items={items} editions={editions} nota={consulta.nota} />

      <nav aria-label="Ações" className="grid gap-2 sm:flex sm:flex-wrap">
        <a href={`/api/aluno/relatorio/${consulta.id}`} className={`${botao} bg-brand text-white hover:bg-brand/90`}>
          Baixar relatório (PDF)
        </a>
        <Link href="/aluno/consultas" className={botaoSecundario}>
          Minhas consultas
        </Link>
        {ctx && <BotaoConsultor ctx={ctx} aluno={sessao.nome} />}
      </nav>
    </div>
  );
}
