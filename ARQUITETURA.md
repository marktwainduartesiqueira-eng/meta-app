# Arquitetura: onde mexer para cada tipo de mudança

Mapa para quem (pessoa ou agente de IA) vai alterar o `metta-app`. Regra geral: cada coisa
tem **um** lugar. Se você precisa mudar o mesmo valor em dois arquivos, algo está no lugar errado.
As decisões estão em `DECISOES-ESTRUTURA.md`; as regras de trabalho, em `AGENTS.md`.

## Direção das dependências

```
app/ (telas e rotas)  →  components/  →  lib/  →  (nada do projeto)
                                  lib/dominio.ts, nota.ts, datas.ts, ui.ts não importam nada de lib/
```

`lib/` nunca importa de `app/`. Dentro de `lib/`, o que muda menos fica embaixo:
`dominio` e `nota` (vocabulário) → `chance`, `search` (regras) → `aluno/*`, `collect/*`, `relatorio-pdf`.

## Quero mudar…

| Mudança | Arquivo único |
|---|---|
| Lista de estados, modalidades ou o nome para leigos de uma modalidade | `src/lib/dominio.ts` |
| Como uma nota digitada é lida ou formatada | `src/lib/nota.ts` |
| Formato de data/hora (sempre horário de Brasília) | `src/lib/datas.ts` |
| Visual de campo de formulário ou do selo de chance | `src/lib/ui.ts` |
| Quem é admin / quem está ativo | `src/lib/acesso.ts` |
| Regra de chance, nota de referência | `src/lib/chance.ts` (**protegido**) |
| Busca, cotas por estado, limite de 5 resultados | `src/lib/search.ts` |
| PDF: conteúdo e estilo | `src/lib/pdf/*` (**protegido**) |
| PDF: logo, QR, nome do arquivo, cabeçalhos HTTP | `src/lib/relatorio-pdf.tsx` (usado pelas 2 rotas) |
| WhatsApp do aluno ou do consultor (validação, link, mensagens) | `src/lib/aluno/whatsapp.ts` |
| Pedido e cópia gravada de uma consulta do aluno | `src/lib/aluno/consulta-salva.ts` |
| Cadastro do aluno e situação (Ativo, Vencido…) | `src/lib/aluno/cadastro.ts` |
| Código `MT-XXXX-XXXX`, sessão, sorteio das 3 faculdades | `src/lib/aluno/{codigo,sessao,sorteio}.ts` |
| Leituras do banco da área do aluno | `src/lib/aluno/dados.ts` |
| Coleta: planilha bruta → Tabela Modelo | `src/lib/collect/*` (ver `scripts/README.md`) |
| Gráficos | `src/components/graficos/*` |
| Importação do histórico | `src/lib/import/*` (**protegido**) |
| Clientes Supabase | `src/lib/supabase/*` (**protegido**) |

## Pastas

- `src/app/(app)/` — sistema da equipe (login e-mail/senha). `alunos/` é a aba de cadastro de alunos.
- `src/app/aluno/` — área do aluno (login por código, sessão própria). Não usa o layout da equipe.
- `src/app/api/` — PDFs (`relatorio` da equipe, `aluno/relatorio/[id]` do aluno) e saída do aluno.
- `src/lib/` — regras de negócio, sem React (exceto `pdf/` e `relatorio-pdf.tsx`).
- `src/components/` — componentes reutilizáveis de tela (`graficos/`, `kokonutui/` de terceiros).
- `scripts/` — verificações manuais de planilhas; `scripts/_lib/planilha.ts` é a leitura comum.

## Convenções que valem o aviso

- Texto da interface e comentários em português. Nomes de domínio em português; código genérico em inglês.
- Nenhuma tela monta data, classe de campo ou selo de chance na mão: use `datas.ts` e `ui.ts`.
- Rota do aluno recebe o id do aluno **da sessão**, nunca da URL ou do formulário.
- Arquivos de teste: `*.test.ts` ao lado do código; planilhas fictícias em `src/lib/collect/__fixtures__/`.
- O repositório é público: nada de WhatsApp, chave ou dado pessoal em código, teste ou commit.
