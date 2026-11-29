"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarCodigo } from "@/lib/aluno/codigo";
import { ipHash } from "@/lib/aluno/sessao";
import { COOKIE_ALUNO, gerarToken, hashHex } from "@/lib/aluno/token";

export interface EstadoLoginAluno {
  erro?: string;
  /** O que o aluno digitou, para não precisar redigitar depois de um erro. */
  codigo?: string;
}

const MENSAGENS: Record<string, string> = {
  invalido: "Código não encontrado. Confira o código que seu consultor enviou ou fale com ele.",
  bloqueado: "Este acesso está suspenso. Fale com o seu consultor.",
  vencido: "Seu período de acesso terminou. Fale com o seu consultor para renovar.",
  muitas_tentativas: "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.",
};

/** Entrada do aluno só com o código. Tudo é conferido no banco (função aluno_login). */
export async function entrarComoAluno(_prev: EstadoLoginAluno, form: FormData): Promise<EstadoLoginAluno> {
  const digitado = String(form.get("codigo") ?? "").slice(0, 20);
  const codigo = normalizarCodigo(digitado);
  if (!codigo) {
    return { erro: "O código tem 8 letras e números, no formato MT-XXXX-XXXX. Confira e tente de novo.", codigo: digitado };
  }

  const token = gerarToken();
  const { data, error } = await createAdminClient().rpc("aluno_login", {
    p_code: codigo,
    p_ip_hash: await ipHash(),
    p_token_hash: hashHex(token),
  });
  const status = (Array.isArray(data) ? data[0] : data)?.status as string | undefined;
  if (error || !status) return { erro: "Não foi possível entrar agora. Tente de novo em instantes.", codigo: digitado };
  if (status !== "ok") return { erro: MENSAGENS[status] ?? MENSAGENS.invalido, codigo: digitado };

  // Continua conectado no mesmo celular até sair ou o acesso terminar (o servidor confere a cada requisição).
  (await cookies()).set(COOKIE_ALUNO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/aluno");
}
