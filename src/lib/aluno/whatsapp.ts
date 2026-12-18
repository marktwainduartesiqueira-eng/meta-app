import { z } from "zod";
import { MODALIDADE_NOME, nomeEstado } from "@/lib/dominio";
import { fmtNota } from "@/lib/nota";

/** Só DDD + número (10 ou 11 dígitos): acrescenta o código do Brasil. */
const comPais = (digitos: string) => (digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos);

/** Link wa.me com o número normalizado e a mensagem pronta. */
export function linkWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${comPais(numero.replace(/\D/g, ""))}?text=${encodeURIComponent(texto)}`;
}

/**
 * WhatsApp no formato wa.me: 55 + DDD + número. Aceita "(11) 91234-5678", "11912345678",
 * "+55 11 91234-5678". Devolve null se não parecer um telefone brasileiro.
 */
export function normalizarWhatsapp(entrada: string): string | null {
  const d = comPais(entrada.replace(/\D/g, ""));
  return /^55[1-9][0-9][0-9]{8,9}$/.test(d) ? d : null; // 55 + DDD (2) + 8 ou 9 dígitos
}

/** 5511912345678 → (11) 91234-5678 */
export function formatarTelefone(wa: string): string {
  const d = wa.replace(/^55/, "");
  const ddd = d.slice(0, 2);
  const n = d.slice(2);
  return `(${ddd}) ${n.slice(0, n.length - 4)}-${n.slice(-4)}`;
}

/** Validação do WhatsApp em formulários: o valor validado já sai normalizado. */
export const whatsappConsultor = z.string().transform((v, ctx) => {
  const n = normalizarWhatsapp(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "WhatsApp inválido. Use DDD + número, ex.: (11) 91234-5678." });
    return z.NEVER;
  }
  return n;
});

/** Mensagem do aluno para o consultor (PRD 3.5). Sem consulta, só a saudação e o nome. */
export function mensagemConsultor(
  consultor: string,
  aluno: string,
  ultima: { uf: string; modalidade: string; nota: number } | null,
): string {
  const base = `Olá, ${consultor}! Sou ${aluno}.`;
  if (!ultima) return base;
  return `${base} Fiz uma consulta em ${nomeEstado(ultima.uf)}, ${MODALIDADE_NOME[ultima.modalidade] ?? ultima.modalidade}, com nota ${fmtNota(ultima.nota)}, e quero conversar sobre o resultado.`;
}

/** Mensagem que o consultor envia ao aluno com o código (PRD 3.2). */
export function mensagemCodigo(nome: string, link: string, codigo: string): string {
  return `Olá, ${nome}! Seu acesso à pesquisa da Metta Estudantil está pronto. Entre em ${link}, toque em "Sou aluno" e digite o código ${codigo}. Você tem 1 consulta por dia, por 3 meses a partir do primeiro acesso. O código é pessoal.`;
}
