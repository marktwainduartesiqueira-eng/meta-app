import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { dataBR } from "./datas";
import { mensagemMotivacional } from "./pdf/mensagens";
import { Relatorio, type RelatorioProps } from "./pdf/relatorio";

type DadosRelatorio = Omit<RelatorioProps, "logo" | "qr" | "mensagem" | "data"> & {
  /** Dia mostrado em "gerado em". */
  data: Date;
};

const marca = (arquivo: string) => readFile(path.join(process.cwd(), "public", "brand", arquivo));

/**
 * Resposta HTTP do relatório em PDF. As duas rotas (equipe e aluno) montam os dados;
 * logo, QR, mensagem, nome do arquivo e cabeçalhos ficam só aqui.
 */
export async function respostaRelatorioPdf(dados: DadosRelatorio, cacheControl: string) {
  const buffer = await renderToBuffer(
    <Relatorio
      {...dados}
      data={dataBR(dados.data)}
      mensagem={mensagemMotivacional(`${dados.aluno}|${dados.nota ?? ""}`)}
      logo={{ data: await marca("logo.jpg"), format: "jpg" }}
      qr={{ data: await marca("qr-instagram.jpg"), format: "jpg" }}
    />,
  );
  const safeName = (dados.aluno || "geral").normalize("NFD").replace(/[^\w]+/g, "_");
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="relatorio_fies_${safeName}.pdf"`,
      "Cache-Control": cacheControl,
    },
  });
}
