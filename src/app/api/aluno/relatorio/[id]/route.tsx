import { NextResponse, type NextRequest } from "next/server";
import { respostaRelatorioPdf } from "@/lib/relatorio-pdf";
import { getSessaoAluno } from "@/lib/aluno/sessao";
import { consultaDoAluno } from "@/lib/aluno/dados";
import { lerResultado } from "@/lib/aluno/consulta-salva";
import { nomeEstado } from "@/lib/dominio";

export const runtime = "nodejs";

/**
 * PDF do aluno: gerado SOMENTE a partir de uma consulta salva e dele (nunca de parâmetros livres na URL).
 * Mesmo componente Relatorio da equipe, sem mudar o estilo; `total` = itens mostrados, para o PDF não
 * revelar quantas faculdades existem. O nome vem do cadastro do aluno.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessaoAluno();
  if (!sessao) return new NextResponse("Não autorizado", { status: 401 });

  const { id } = await params;
  const consulta = await consultaDoAluno(sessao.studentId, id);
  if (!consulta) return new NextResponse("Consulta não encontrada", { status: 404 });

  const { editions, items } = lerResultado(consulta.resultado);
  const aluno = sessao.nome.trim().slice(0, 80);
  return respostaRelatorioPdf(
    {
      aluno,
      nota: consulta.nota,
      modalidade: consulta.modalidade,
      filtros: `estado ${nomeEstado(consulta.uf)}`,
      editions,
      items,
      total: items.length,
      data: new Date(consulta.createdAt),
    },
    "private, no-store",
  );
}
