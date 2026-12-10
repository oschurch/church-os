# Backlog (depois do MVP)

Nada aqui está decidido. Entra quando o MVP estiver validado com os pastores.

## IA
- Foto da página do caderno → lista de pessoas para revisar.
- Lista bagunçada do WhatsApp → cadastro.
- Sugestão de duplicados e de famílias.
- Mensagem sugerida para quem faltou (sempre editável, sempre enviada pelo pastor).
- Resumo semanal para o pastor.

## Presença
- Outros encontros: culto de semana, células, discipulado, jovens (o modelo já suporta: `tipos_encontro`).
- "Esfriando": quem vem cada vez menos.
- Funil de visitantes: visitou 3 vezes → sugerir frequentador.

## Cuidado pastoral
- Registro de visita, ligação e oração; anotação pastoral com cuidado extra (dado sensível).

## Secretaria
- Carta de transferência, certificados, lista para assembleia, relatório para a convenção.

## Do protótipo de novembro (guardado)
- Caminho/trilhas, finanças com prestação de contas, escala de voluntários, agenda pública.

## Arquitetura
- Separar `src/server/` numa API própria quando houver app nativo, agentes de IA rodando em segundo plano ou integração com WhatsApp.
- Row Level Security no Postgres como segunda trava de isolamento.
