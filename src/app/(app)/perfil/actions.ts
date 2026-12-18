"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { perfilAtivo } from "@/lib/acesso";
import { whatsappConsultor } from "@/lib/aluno/whatsapp";

/**
 * Salva o WhatsApp do próprio usuário (destino do botão "Falar com meu consultor" dos alunos).
 * Validado com Zod no servidor; a RLS só deixa cada um editar o próprio perfil.
 */
export async function salvarWhatsapp(valor: string): Promise<{ erro: string | null }> {
  const me = await perfilAtivo();
  if (!me) return { erro: "Sessão expirada. Entre de novo." };
  const v = valor.trim();
  if (!v) {
    return me.whatsapp
      ? { erro: "O WhatsApp é obrigatório para quem atende alunos. Para trocar, digite o novo número." }
      : { erro: null };
  }
  const r = whatsappConsultor.safeParse(v);
  if (!r.success) return { erro: r.error.issues[0]?.message ?? "WhatsApp inválido." };
  const { error } = await (await createClient()).from("profiles").update({ whatsapp: r.data }).eq("id", me.id);
  if (error) return { erro: "Não foi possível salvar o WhatsApp." };
  revalidatePath("/perfil");
  revalidatePath("/alunos");
  return { erro: null };
}
