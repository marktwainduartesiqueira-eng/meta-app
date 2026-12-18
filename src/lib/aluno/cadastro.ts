import { z } from "zod";
import { whatsappConsultor } from "./whatsapp";

/** Validação de toda escrita de dados pessoais do aluno (nome e WhatsApp). */
export const cadastroAluno = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Digite o nome do aluno.")
    .max(120, "Nome muito longo (máximo 120 caracteres)."),
  whatsapp: whatsappConsultor,
  consultantId: z.uuid("Escolha o consultor responsável."),
});

export type Situacao = "Ainda não acessou" | "Ativo" | "Vencido" | "Bloqueado";

export function situacaoAluno(
  s: { first_access_at: string | null; expires_at: string | null; blocked_at: string | null },
  agora = new Date(),
): Situacao {
  if (s.blocked_at) return "Bloqueado";
  if (!s.first_access_at || !s.expires_at) return "Ainda não acessou";
  return new Date(s.expires_at) > agora ? "Ativo" : "Vencido";
}
