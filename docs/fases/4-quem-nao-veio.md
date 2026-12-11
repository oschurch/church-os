# Fase 4 — Quem não veio ✅

**Status:** feito em 11/12/2026 (enviado para `develop`, conferir em hml).

**Objetivo:** o pastor vê alguém faltando que ele não tinha percebido.

## Entregas
1. `server/faltas.ts`: monta o histórico de cada pessoa só com encontros **fechados** que contam falta e aplica as regras de `server/regras/frequencia.ts` (já prontas e testadas): `tinhaHabito`, `nivelDeFalta`, `leituraDaFamilia`.
2. **Tela** (`/faltas`), como no protótipo 2:
   - "Procure primeiro" (3+ domingos), "Faltou os dois últimos", "Faltou só neste domingo" (escondido por padrão).
   - Família toda faltou → **um cartão só** para a família.
   - Família veio e só a pessoa faltou → aviso "parece ser algo da própria pessoa".
   - "Visitantes que não voltaram" separado.
3. **Mensagem pronta no WhatsApp do pastor** (`https://wa.me/55…?text=`), texto conforme o caso, editável antes de abrir.
4. **"Já falei"**: grava em `contatos`; some da contagem do menu.
5. **Início** com os números do último domingo, gráfico das últimas 12 semanas e "Quem precisa de você esta semana".
6. **Aniversários da semana** no Início.

## Pronto quando
- Os casos do protótipo (família toda, só a pessoa, sumiu, visitante que não voltou) aparecem certos com dados de teste.
- Testes cobrindo domingos "não feitos" (não podem virar falta).
