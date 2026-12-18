# Proposta: memória da coleta no banco (parte B)

> **Só uma proposta. Nada foi implementado nem aplicado.** O PRD "Casamento de faculdades na coleta" (seção 6,
> parte B) manda apenas desenhar e parar. Para sair do papel precisa de nova autorização do Mark, porque exige
> tabela nova, RLS, migração e mudança em `src/lib/supabase/**` (arquivo protegido).

## Problema

Hoje as decisões do Mark na tela de Coleta (linha confirmada, troca de correspondência, "Aprovar mesmo assim",
valores à mão) ficam no `localStorage` do navegador, por edição. Isso não vai de um computador para outro, some se
o navegador for limpo e **não ajuda a próxima edição**: toda edição nova recomeça do zero, mesmo para faculdades
que já foram ligadas à mesma linha da base.

## Ideia

Guardar no banco **qual faculdade da lista do MEC foi ligada a qual linha da base**, para a próxima edição já vir
preenchida. O que se guarda é a decisão do Mark, nunca os números coletados (esses continuam saindo da planilha).

## Desenho da tabela

`collect_links` (uma linha por faculdade + modalidade ligada):

| Campo | Para quê |
|---|---|
| `id` | chave |
| `modality` | `AC`, `AC - PPIQ`, … (as seis) |
| `mec_ies_codigo`, `mec_uf`, `mec_municipio_norm`, `mec_campus_norm` | identidade da faculdade na lista do MEC. **Sem** o código do curso, que muda a cada edição |
| `base_ies_codigo`, `base_curso_codigo`, `base_uf`, `base_campus_norm`, `base_ies_nome_norm` | "assinatura" da linha da base escolhida. A linha da base não tem identificador estável (`aba#linha` muda se alguém inserir ou apagar linhas), então a assinatura é o que permite reencontrá-la |
| `base_row_hint` | `aba#linha` da última vez, só como dica; nunca é confiada sem conferir a assinatura |
| `decided_by`, `decided_at` | quem confirmou e quando |
| `edition_code` | edição em que a decisão foi feita |
| `confirmed` | `true` = o Mark confirmou; só decisões confirmadas são reutilizadas |

Restrições: única por (`modality`, `mec_ies_codigo`, `mec_uf`, `mec_municipio_norm`, `mec_campus_norm`).
Nenhum dado pessoal e nenhum número de WhatsApp: só nomes de faculdades e códigos públicos do MEC.

## Políticas (RLS)

- Leitura: usuário ativo da equipe (`is_active_user()`), como as demais tabelas de notas.
- Escrita (inserir/atualizar): usuário ativo que usa a Coleta. Quem pode usar a Coleta hoje é a equipe toda; manter assim.
- Apagar: só admin.
- Nada para `anon`. Auditoria pelo mesmo gatilho `audit_trigger` das outras tabelas.

## Fluxo

1. **Ao processar** uma edição, para cada faculdade sem decisão local, procurar uma ligação confirmada com a mesma
   identidade MEC e modalidade.
2. Se achar, **reencontrar a linha da base pela assinatura** (não pelo `base_row_hint`). Se a assinatura casar com
   exatamente uma linha da base atual, **pré-preencher como "provável"**, com a marca "ligada na edição X por Fulano",
   pedindo o mesmo clique de confirmação. Se a assinatura não casar, ou casar com mais de uma, **ignorar** a memória
   e seguir o caminho normal (nunca chutar).
3. **Ao confirmar, trocar ou aprovar** na tela, gravar (ou atualizar) a ligação. Valores digitados à mão continuam só
   no navegador (dependem da edição).
4. A memória do navegador (parte A) continua como cópia de segurança da sessão.

## Segurança contra memória velha

- Uma ligação só vale se a assinatura da linha da base ainda bater. Se a base mudou, a ligação é ignorada, não aplicada.
- A memória nunca vira "automático": no máximo "provável", com clique.
- A regra "uma linha da base recebe uma faculdade" continua valendo por cima (a resolução em lote vence a memória).
- Um botão "esquecer esta ligação" (admin) para corrigir um erro antigo.

## O que precisaria ser alterado (por isso exige autorização)

- **Banco:** migração criando `collect_links`, RLS, gatilho de auditoria. O SQL seria mostrado antes de aplicar e o banco
  de produção teria backup antes, como nas migrações da área do aluno.
- **`src/lib/supabase/**` (protegido):** tipo da nova tabela e leitura/escrita pelo cliente de servidor.
- **`src/lib/collect/**`:** função pura que aplica a memória (assinatura da base → linha atual), com testes.
- **`coleta-form.tsx`:** carregar as ligações ao processar e gravar ao confirmar.

## Riscos e perguntas para o Mark

1. **Quem pode confirmar?** Todos os consultores ou só admin? Um erro gravado se repete na próxima edição.
2. **Quanto confiar?** A proposta mantém sempre o clique de confirmação. Reutilizar sem clique só se você quiser
   e depois de algumas edições sem erro.
3. **Edição de referência:** só a edição imediatamente anterior, ou a mais recente com decisão confirmada?
4. **A base muda de verdade entre edições?** Se a base passar a ter códigos completos em todas as linhas, a memória
   perde utilidade (o casamento por código já resolve). Vale conferir antes de construir.
5. **Alternativa mais simples:** exportar e importar as decisões em um arquivo (`.json`), sem tabela nova nem mudança
   em arquivo protegido. Resolve "trocar de computador" e "próxima edição", com menos risco, mas manual.
