import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse, type NextRequest } from "next/server";
import { Relatorio } from "@/lib/pdf/relatorio";
import { mensagemMotivacional } from "@/lib/pdf/mensagens";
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
  const buffer = await renderToBuffer(
    <Relatorio
      aluno={aluno}
      nota={consulta.nota}
      modalidade={consulta.modalidade}
      filtros={`estado ${nomeEstado(consulta.uf)}`}
      editions={editions}
      items={items}
      total={items.length}
      data={new Date(consulta.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      mensagem={mensagemMotivacional(`${aluno}|${consulta.nota}`)}
      logo={{ data: await readFile(path.join(process.cwd(), "public", "brand", "logo.jpg")), format: "jpg" }}
      qr={{ data: await readFile(path.join(process.cwd(), "public", "brand", "qr-instagram.jpg")), format: "jpg" }}
    />,
  );

  const safeName = aluno.normalize("NFD").replace(/[^\w]+/g, "_");
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="relatorio_fies_${safeName}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
