"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { agruparCursos } from "@/lib/search";
import { getSessaoAluno } from "@/lib/aluno/sessao";
import { cursosVistos, historicoDoEstado } from "@/lib/aluno/dados";
import { sortearFaculdades } from "@/lib/aluno/sorteio";
import { pedidoConsulta, salvarResultado } from "@/lib/aluno/consulta-salva";

export interface EstadoConsulta {
  erro?: string;
}

/**
 * Faz a consulta do dia. Tudo é decidido no servidor: sessão, validação, sorteio e limite.
 * O registro (conferir limite, gravar consulta e faculdades vistas) é uma única transação no banco.
 * Sem resultado ou com erro, a consulta do dia não é gasta.
 */
export async function consultar(_prev: EstadoConsulta, form: FormData): Promise<EstadoConsulta> {
  const sessao = await getSessaoAluno();
  if (!sessao) redirect("/api/aluno/sair?motivo=expirou");

  const pedido = pedidoConsulta.safeParse({
    nota: String(form.get("nota") ?? ""),
    modalidade: String(form.get("modalidade") ?? ""),
    uf: String(form.get("uf") ?? ""),
  });
  if (!pedido.success) return { erro: pedido.error.issues[0]?.message ?? "Confira os dados da consulta." };
  const { nota, modalidade, uf } = pedido.data;

  const [rows, vistos] = await Promise.all([historicoDoEstado(modalidade, uf), cursosVistos(sessao.studentId, modalidade)]);
  if (!rows || !vistos) return { erro: "Não foi possível consultar agora. Tente de novo em instantes. Sua consulta de hoje não foi gasta." };

  const { editions, list } = agruparCursos(rows, nota);
  const escolhidas = sortearFaculdades(list, vistos);
  if (escolhidas.length === 0) {
    return {
      erro: "Não há mais faculdades novas para mostrar neste estado e modalidade. Tente outro estado ou fale com o seu consultor. Sua consulta de hoje não foi gasta.",
    };
  }

  const { data: id, error } = await createAdminClient().rpc("aluno_registrar_consulta", {
    p_student_id: sessao.studentId,
    p_nota: nota,
    p_modalidade: modalidade,
    p_uf: uf,
    p_results: salvarResultado(editions, escolhidas),
    p_course_ids: escolhidas.map((x) => x.id),
  });
  if (error) {
    if (error.message.includes("limite_diario")) {
      return { erro: "Você já fez a consulta de hoje. A próxima libera à meia-noite (horário de Brasília)." };
    }
    if (error.message.includes("acesso_invalido")) redirect("/api/aluno/sair?motivo=expirou");
    return { erro: "Não foi possível registrar a consulta. Tente de novo. Sua consulta de hoje não foi gasta." };
  }
  redirect(`/aluno/consultas/${id}`);
}
