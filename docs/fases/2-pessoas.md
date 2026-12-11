# Fase 2 — Pessoas ✅

**Status:** feito em 11/12/2026 (enviado para `develop`, conferir em hml).

**Objetivo:** o pastor coloca a igreja inteira no sistema numa sessão só, e tira tudo de volta quando quiser.

## Entregas
1. **Serviço `server/pessoas.ts`** (sempre com `ContextoIgreja`): listar (busca sem acento, filtros por situação, "sem WhatsApp"), criar, editar, mudar situação (gravando `historico_situacao`), desativar (sai da chamada, fica no histórico).
2. **Famílias simples** (`server/familias.ts`): criar ao cadastrar/importar pelo nome da família; ver membros na ficha.
3. **Tela Pessoas** (`/pessoas`): busca, chips de filtro, lista. Celular: cartões; computador: lista larga com selo de situação. Botões: Importar, Exportar, Nova pessoa.
4. **Ficha da pessoa**: folha de baixo no celular, painel lateral no computador (Radix Dialog). Dados, situação (só pastor muda), família.
5. **Nova pessoa / editar**: só nome é obrigatório.
6. **Importar** (`/pessoas/importar`):
   - Colar lista: um por linha; separa telefone; avisa "parecem 2 pessoas", "só um nome", "já existe".
   - Planilha CSV e XLSX: detectar separador (`,` ou `;`) e codificação (UTF-8 ou Latin-1 do Excel BR); casar colunas por nome (`nome`, `whatsapp|telefone|celular`, `aniversario`, `situacao`, `familia`, `parentesco`, `membro_desde`, `observacao`); prévia antes de salvar; linha ruim não trava as outras; registra em `importacoes`.
   - Para XLSX, usar `exceljs` ou o pacote oficial do SheetJS (o `xlsx` do npm está desatualizado e com falhas conhecidas).
   - Modelo para baixar: `public/modelo-importacao-pessoas.csv`.
7. **Exportar CSV** no mesmo formato (com BOM para o Excel abrir acentos certos).
8. **Normalizar WhatsApp** para `+55DDDNÚMERO` ao salvar; mostrar formatado.

## Regras
- Nenhuma anotação pastoral entra.
- Duplicado provável: mesmo telefone ou nome igual sem acento. Mostrar, não bloquear.
- Novos casos em `tests/isolamento.test.ts` para pessoas e famílias.

## Pronto quando
- Importar uma planilha real exportada do Excel brasileiro (acentos, `;`, datas) funciona.
- 150 pessoas carregam e filtram sem travar no celular.
- Exportar → importar de novo não perde dados.
