"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";
import { cadastroAluno } from "@/lib/aluno/cadastro";

/*
 * Ações da aba Alunos. Rodam com a sessão de quem está logado (cliente com RLS):
 * o banco decide quem pode o quê (consultor: os seus; admin: todos; transferir: só admin).
 * Toda escrita de dado pessoal passa pelo Zod.
 */

export interface Resultado {
  erro?: string;
  ok?: string;
}

const id = z.uuid();

async function equipe() {
  const me = await getCurrentProfile();
  if (!me?.ativo) return null;
  return { me, supabase: await createClient() };
}

function atualizar(alunoId?: string) {
  revalidatePath("/alunos");
  if (alunoId) revalidatePath(`/alunos/${alunoId}`);
}

/** Novo aluno: o banco gera o código. Depois abre a ficha, com o botão de enviar pelo WhatsApp. */
export async function criarAluno(_prev: Resultado, form: FormData): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx) return { erro: "Sessão expirada. Entre de novo." };
  if (!ctx.me.whatsapp) return { erro: "Salve seu WhatsApp em Meu perfil antes de gerar o primeiro código." };

  const dados = cadastroAluno.safeParse({
    nome: String(form.get("nome") ?? ""),
    whatsapp: String(form.get("whatsapp") ?? ""),
    // Consultor só cadastra para si; admin escolhe o responsável.
    consultantId: ctx.me.papel === "admin" ? String(form.get("consultantId") ?? "") : ctx.me.id,
  });
  if (!dados.success) return { erro: dados.error.issues[0]?.message ?? "Confira os dados do aluno." };

  const { data, error } = await ctx.supabase
    .from("students")
    .insert({ nome: dados.data.nome, whatsapp: dados.data.whatsapp, consultant_id: dados.data.consultantId })
    .select("id")
    .single();
  if (error || !data) {
    return {
      erro: error?.message.includes("WhatsApp salvo")
        ? "O consultor responsável precisa ter o WhatsApp salvo no perfil."
        : "Não foi possível cadastrar o aluno.",
    };
  }
  atualizar();
  redirect(`/alunos/${data.id}?novo=1`);
}

/** Corrige nome e WhatsApp do aluno. */
export async function editarAluno(alunoId: string, nome: string, whatsapp: string): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || !id.safeParse(alunoId).success) return { erro: "Sem permissão." };
  const dados = cadastroAluno.omit({ consultantId: true }).safeParse({ nome, whatsapp });
  if (!dados.success) return { erro: dados.error.issues[0]?.message ?? "Confira os dados." };
  const { error, count } = await ctx.supabase
    .from("students")
    .update({ nome: dados.data.nome, whatsapp: dados.data.whatsapp }, { count: "exact" })
    .eq("id", alunoId);
  if (error || !count) return { erro: "Não foi possível salvar." };
  atualizar(alunoId);
  return { ok: "Dados do aluno atualizados." };
}

/** Renovar: +3 meses a partir do fim atual (ou de hoje, se já venceu). */
export async function renovarAluno(alunoId: string): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || !id.safeParse(alunoId).success) return { erro: "Sem permissão." };
  const { data, error } = await ctx.supabase.rpc("renovar_aluno", { p_student_id: alunoId });
  if (error) return { erro: error.message.includes("ainda não acessou") ? "O aluno ainda não acessou: o prazo só começa no primeiro acesso." : "Não foi possível renovar." };
  atualizar(alunoId);
  const ate = new Date(data as string).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return { ok: `Acesso renovado até ${ate}.` };
}

/** Bloquear corta o acesso na hora (inclusive sessão aberta); desbloquear devolve. */
export async function bloquearAluno(alunoId: string, bloquear: boolean): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || !id.safeParse(alunoId).success) return { erro: "Sem permissão." };
  const { error, count } = await ctx.supabase
    .from("students")
    .update({ blocked_at: bloquear ? new Date().toISOString() : null }, { count: "exact" })
    .eq("id", alunoId);
  if (error || !count) return { erro: "Não foi possível alterar o acesso." };
  atualizar(alunoId);
  return { ok: bloquear ? "Acesso bloqueado." : "Acesso liberado de novo." };
}

/** Trocar código: o antigo para de funcionar na hora; histórico e validade ficam. */
export async function trocarCodigo(alunoId: string): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || !id.safeParse(alunoId).success) return { erro: "Sem permissão." };
  const { error } = await ctx.supabase.rpc("trocar_codigo_aluno", { p_student_id: alunoId });
  if (error) return { erro: "Não foi possível trocar o código." };
  atualizar(alunoId);
  return { ok: "Código trocado. Envie o novo código ao aluno." };
}

/** Consulta extra: +1 consulta, válida só hoje. */
export async function liberarExtra(alunoId: string): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || !id.safeParse(alunoId).success) return { erro: "Sem permissão." };
  const { error } = await ctx.supabase.from("student_credits").insert({ student_id: alunoId });
  if (error) return { erro: "Não foi possível liberar a consulta extra." };
  atualizar(alunoId);
  return { ok: "Consulta extra liberada para hoje." };
}

/** Transferir um aluno (só admin): muda o responsável e o destino do botão de WhatsApp. */
export async function transferirAluno(alunoId: string, consultorId: string): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || ctx.me.papel !== "admin") return { erro: "Apenas administradores transferem alunos." };
  if (!id.safeParse(alunoId).success || !id.safeParse(consultorId).success) return { erro: "Escolha o consultor." };
  const { error, count } = await ctx.supabase
    .from("students")
    .update({ consultant_id: consultorId }, { count: "exact" })
    .eq("id", alunoId);
  if (error || !count) {
    return { erro: error?.message.includes("WhatsApp") ? "O consultor escolhido precisa estar ativo e com WhatsApp no perfil." : "Não foi possível transferir." };
  }
  atualizar(alunoId);
  return { ok: "Aluno transferido." };
}

/** Transferir todos os alunos de um consultor para outro (só admin). */
export async function transferirTodos(_prev: Resultado, form: FormData): Promise<Resultado> {
  const ctx = await equipe();
  if (!ctx || ctx.me.papel !== "admin") return { erro: "Apenas administradores transferem alunos." };
  const de = String(form.get("de") ?? "");
  const para = String(form.get("para") ?? "");
  if (!id.safeParse(de).success || !id.safeParse(para).success) return { erro: "Escolha os dois consultores." };
  if (de === para) return { erro: "Escolha consultores diferentes." };
  const { error, count } = await ctx.supabase
    .from("students")
    .update({ consultant_id: para }, { count: "exact" })
    .eq("consultant_id", de);
  if (error) {
    return { erro: error.message.includes("WhatsApp") ? "O consultor de destino precisa estar ativo e com WhatsApp no perfil." : "Não foi possível transferir." };
  }
  atualizar();
  return { ok: count ? `${count} ${count === 1 ? "aluno transferido" : "alunos transferidos"}.` : "Esse consultor não tinha alunos." };
}
