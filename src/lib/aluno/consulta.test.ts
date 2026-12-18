import { describe, expect, it } from "vitest";
import { agruparCursos } from "@/lib/search";
import { type HistRow } from "@/lib/dominio";
import { edicoesComNota, sortearFaculdades } from "./sorteio";
import { lerNota } from "@/lib/nota";
import { lerResultado, pedidoConsulta, salvarResultado } from "./consulta-salva";
import { linkWhatsApp, mensagemConsultor } from "./whatsapp";

const row = (course_id: number, edicao: string, nota: number | null): HistRow => ({
  course_id,
  ies_codigo: String(1000 + course_id),
  ies_nome: `Faculdade ${course_id}`,
  campus: "Centro",
  municipio: "São Paulo",
  uf: "SP",
  regiao: "Sudeste",
  edicao,
  nota_corte: nota,
  nota_ultimo_aprovado: null,
  vagas: 10,
  pos_ultimo_chamado: null,
});

// Nota do aluno 700. Referências pensadas para cada grupo de chance.
const rows: HistRow[] = [
  row(1, "2025.1", 650), row(1, "2025.2", 680), // Alta (700 ≥ máx 680)
  row(2, "2025.1", 690), row(2, "2025.2", 720), // Média (≥ média 705? não: 700 < 705 → Baixa)
  row(3, "2025.1", 650), row(3, "2025.2", 740), // Média (média 695 ≤ 700 < 740)
  row(4, "2025.1", 760), row(4, "2025.2", 780), // Improvável
  row(5, "2025.1", 600),                         // Alta, só 1 edição
  row(6, "2025.1", null), row(6, "2025.2", null), // sem nota de referência
];
const { editions, list } = agruparCursos(rows, 700);
const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};
const chanceDe = (id: number) => list.find((x) => x.id === id)!.res.chance;

describe("agruparCursos (lista completa)", () => {
  it("devolve todas as faculdades, sem o limite de 5 da pesquisa da equipe", () => {
    const muitas = Array.from({ length: 44 }, (_, i) => row(i + 1, "2025.1", 600 + i));
    expect(agruparCursos(muitas, 700).list).toHaveLength(44);
  });
  it("calcula a chance com o mesmo cálculo da pesquisa", () => {
    expect(editions).toEqual(["2025.1", "2025.2"]);
    expect(chanceDe(1)).toBe("Alta");
    expect(chanceDe(2)).toBe("Baixa");
    expect(chanceDe(3)).toBe("Média");
    expect(chanceDe(4)).toBe("Improvável");
    expect(chanceDe(6)).toBe("Sem histórico");
  });
});

describe("sortearFaculdades", () => {
  it("prefere 1 Alta, 1 Média e 1 Baixa", () => {
    const r = sortearFaculdades(list, [], seq(0));
    expect(r.map((x) => x.res.chance).sort()).toEqual(["Alta", "Baixa", "Média"]);
  });
  it("nunca escolhe faculdade sem nota de referência nem uma já vista", () => {
    for (let k = 0; k < 20; k++) {
      const r = sortearFaculdades(list, [3], Math.random);
      expect(r.map((x) => x.id)).not.toContain(6);
      expect(r.map((x) => x.id)).not.toContain(3);
    }
  });
  it("faltando um grupo, completa na ordem Alta, Média, Baixa e por último Improvável", () => {
    // Sem Média (3 vista): Alta + Baixa + mais uma Alta (antes de Improvável).
    const r = sortearFaculdades(list, [3], seq(0));
    expect(r.map((x) => x.res.chance).sort()).toEqual(["Alta", "Alta", "Baixa"]);
    // Só sobram Baixa e Improvável.
    const r2 = sortearFaculdades(list, [1, 3, 5], seq(0));
    expect(r2.map((x) => x.id).sort()).toEqual([2, 4]);
  });
  it("devolve vazio quando o estado se esgotou", () => {
    expect(sortearFaculdades(list, [1, 2, 3, 4, 5], Math.random)).toEqual([]);
  });
  it("sorteia dentro do grupo (ao longo de várias consultas, aparecem Altas diferentes)", () => {
    const altas = new Set<number>();
    for (let k = 0; k < 50; k++) {
      sortearFaculdades(list, [], Math.random).filter((x) => x.res.chance === "Alta").forEach((x) => altas.add(x.id));
    }
    expect(altas).toEqual(new Set([1, 5]));
  });
  it("conta as edições com nota", () => {
    expect(edicoesComNota(list.find((x) => x.id === 5)!)).toBe(1);
    expect(edicoesComNota(list.find((x) => x.id === 1)!)).toBe(2);
  });
});

describe("nota e pedido", () => {
  it("aceita vírgula ou ponto, maior que 0 e até 1000", () => {
    expect(lerNota("745,3")).toBe(745.3);
    expect(lerNota(" 745.32 ")).toBe(745.32);
    expect(lerNota("1000")).toBe(1000);
    expect(lerNota("0")).toBeNull();
    expect(lerNota("1000,1")).toBeNull();
    expect(lerNota("-5")).toBeNull();
    expect(lerNota("abc")).toBeNull();
    expect(lerNota("1.000,5")).toBeNull();
  });
  it("valida modalidade e estado no servidor", () => {
    expect(pedidoConsulta.safeParse({ nota: "745,3", modalidade: "AC - PPIQ", uf: "SP" }).success).toBe(true);
    expect(pedidoConsulta.safeParse({ nota: "745,3", modalidade: "XX", uf: "SP" }).success).toBe(false);
    expect(pedidoConsulta.safeParse({ nota: "745,3", modalidade: "AC", uf: "ZZ" }).success).toBe(false);
    expect(pedidoConsulta.safeParse({ nota: "0", modalidade: "AC", uf: "SP" }).success).toBe(false);
  });
});

describe("WhatsApp", () => {
  it("normaliza com o código do país", () => {
    expect(linkWhatsApp("(11) 91234-5678", "oi")).toBe("https://wa.me/5511912345678?text=oi");
    expect(linkWhatsApp("5511912345678", "a b")).toBe("https://wa.me/5511912345678?text=a%20b");
  });
  it("monta a mensagem com e sem consulta", () => {
    expect(mensagemConsultor("Gabriel", "Ana", null)).toBe("Olá, Gabriel! Sou Ana.");
    expect(mensagemConsultor("Gabriel", "Ana", { uf: "SP", modalidade: "AC", nota: 745.3 })).toBe(
      "Olá, Gabriel! Sou Ana. Fiz uma consulta em São Paulo, Ampla concorrência, com nota 745,3, e quero conversar sobre o resultado.",
    );
  });
});

describe("cópia do resultado", () => {
  it("sobrevive à ida e volta em JSON", () => {
    const salvo = JSON.parse(JSON.stringify(salvarResultado(editions, list.slice(0, 2))));
    const lido = lerResultado(salvo);
    expect(lido.items[0].byEd.get("2025.2")?.nota_corte).toBe(680);
    expect(lido.items.map((x) => x.id)).toEqual([1, 2]);
  });
});

import { cadastroAluno, situacaoAluno } from "./cadastro";
import { formatarTelefone, mensagemCodigo, normalizarWhatsapp } from "./whatsapp";

describe("cadastro do aluno pela equipe", () => {
  it("normaliza o WhatsApp para o formato wa.me", () => {
    expect(normalizarWhatsapp("(11) 91234-5678")).toBe("5511912345678");
    expect(normalizarWhatsapp("+55 11 91234-5678")).toBe("5511912345678");
    expect(normalizarWhatsapp("1132345678")).toBe("551132345678");
    expect(normalizarWhatsapp("12345")).toBeNull();
    expect(normalizarWhatsapp("(01) 91234-5678")).toBeNull();
    expect(formatarTelefone("5511912345678")).toBe("(11) 91234-5678");
  });
  it("valida nome, WhatsApp e consultor com Zod", () => {
    const id = "a975c28e-4078-4815-82a1-5d02f414eaa0";
    expect(cadastroAluno.safeParse({ nome: " Ana ", whatsapp: "11912345678", consultantId: id }).data).toEqual({
      nome: "Ana",
      whatsapp: "5511912345678",
      consultantId: id,
    });
    expect(cadastroAluno.safeParse({ nome: "A", whatsapp: "11912345678", consultantId: id }).success).toBe(false);
    expect(cadastroAluno.safeParse({ nome: "Ana", whatsapp: "123", consultantId: id }).success).toBe(false);
    expect(cadastroAluno.safeParse({ nome: "Ana", whatsapp: "11912345678", consultantId: "x" }).success).toBe(false);
  });
  it("mensagem do código igual ao PRD", () => {
    expect(mensagemCodigo("Ana", "https://app/login", "MT-7K4P-92QX")).toBe(
      'Olá, Ana! Seu acesso à pesquisa da Metta Estudantil está pronto. Entre em https://app/login, toque em "Sou aluno" e digite o código MT-7K4P-92QX. Você tem 1 consulta por dia, por 3 meses a partir do primeiro acesso. O código é pessoal.',
    );
  });
  it("situação do aluno", () => {
    const agora = new Date("2026-12-01T12:00:00Z");
    expect(situacaoAluno({ first_access_at: null, expires_at: null, blocked_at: null }, agora)).toBe("Ainda não acessou");
    expect(situacaoAluno({ first_access_at: "2026-11-01", expires_at: "2027-02-01", blocked_at: null }, agora)).toBe("Ativo");
    expect(situacaoAluno({ first_access_at: "2026-08-01", expires_at: "2026-11-01", blocked_at: null }, agora)).toBe("Vencido");
    expect(situacaoAluno({ first_access_at: null, expires_at: null, blocked_at: "2026-11-30" }, agora)).toBe("Bloqueado");
  });
});
