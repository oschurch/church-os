# Fase 3 — Chamada ✅

**Status:** feito em 11/12/2026 (enviado para `develop`, conferir em hml).

**Objetivo:** chamada de 80 pessoas feita no celular em menos de 3 minutos, mesmo com internet ruim e com duas pessoas marcando ao mesmo tempo.

## Como a sincronização funciona (decidido em 10/12/2026)
- **Cada toque é salvo na hora**, uma marcação por pessoa: `INSERT … ON CONFLICT DO NOTHING` para presente e `DELETE` para desmarcar. Marcar alguém que outra pessoa já marcou não duplica nada.
- **Tela otimista:** a caixinha muda na hora; o envio acontece por trás. Um indicador discreto mostra "salvando…" e "tudo salvo".
- **Sem internet:** as marcações vão para uma fila no próprio celular (IndexedDB) e sobem sozinhas quando a conexão volta, na ordem em que foram feitas. A tela avisa "sem internet: suas marcações estão guardadas".
- **Dois marcando juntos:** a lista se atualiza a cada ~5 segundos enquanto a chamada estiver aberta (consulta leve: só o que mudou desde a última vez). Tempo real de verdade (Neon Realtime) pode vir depois, se precisar.
- **Conflito:** vale a última ação sobre aquela pessoa. Na prática quase não acontece, porque cada um costuma cuidar de um lado da igreja.
- **Por que não offline completo, subindo tudo depois do culto?** Porque com duas pessoas cada uma teria uma lista inteira diferente, e juntar as duas no fim é mais difícil e mais arriscado do que juntar marcação por marcação. Além disso, o pastor não veria nada até alguém lembrar de "enviar".

## Entregas
1. `server/encontros.ts`: encontrar ou abrir o encontro do dia (data no **fuso da igreja**), marcar/desmarcar, listar marcações desde um momento, fechar, marcar "não feita", registrar só o total contado (plano mínimo).
2. Pré-marcação: `costumaVir()` em `server/regras/frequencia.ts` (já pronta e testada).
3. **Tela da chamada** (`/chamada`): contador grande, busca sem acento, filtros (Todos, Marcados, Não marcados), agrupada por família com "Vieram todos", botão fixo "Fechar chamada" (chama), "+ Visitante" (nome, WhatsApp opcional, veio com quem).
4. **Link da chamada sem conta** (`/c/[token]`): o pastor gera em Configurações; quem abre só vê nomes e marca presença. Revogável. `marcada_por = "link:<id>"`.
5. **Fila offline** (IndexedDB) + indicador de estado.
6. **Fechamento automático:** Vercel Cron toda segunda às 12h (horário de Brasília) fecha chamadas abertas do domingo. Domingo sem chamada vira `nao_feita` (não gera falta para ninguém).
7. Chamada pode ser corrigida depois de fechada (só pastor).

## Pronto quando
- Simulado no celular com internet desligada no meio: nada se perde.
- Dois celulares marcando juntos: os dois veem a mesma lista em até 5 segundos.
- 80 pessoas em menos de 3 minutos.
