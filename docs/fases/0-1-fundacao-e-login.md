# Fases 0 e 1 — Fundação e login ✅

**Status:** feito em 10/12/2026.

## O que existe
- Next.js 16 + TypeScript + Tailwind v4 com a identidade (cores da Metodista Livre, Montserrat e Playfair Display).
- Neon: projeto `church-os` com branches `main` (produção), `hml` e `dev`, cada um com Neon Auth.
- Schema completo do MVP (`src/server/db/schema.ts`), já com pessoas, famílias, encontros e presença.
- Login por e-mail e senha; botão do Google pronto, desligado (`NEXT_PUBLIC_LOGIN_GOOGLE`).
- Acesso por convite:
  - `/primeiro-acesso`: conta dos donos (só e-mails em `SUPERADMIN_EMAILS`).
  - `/admin`: donos criam igreja (já com o "Culto de domingo") e convidam o pastor.
  - `/convite/[token]`: criar conta ou entrar com o e-mail do convite e aceitar.
  - `/configuracoes`: pastor convida a equipe, cancela convites; todos veem a equipe e saem.
  - `/sem-acesso`: conta sem igreja.
- App logado: menu lateral no computador, barra inferior no celular, Início com primeiros passos e números; Pessoas, Chamada e Faltas com estado vazio.
- Testes: regras de frequência e isolamento entre igrejas.

## Critério de pronto (conferir em hml)
- [ ] Dono cria conta em `/primeiro-acesso` e vê `/admin`.
- [ ] Dono cria igreja e gera convite; pastor cria conta pelo link e cai no Início.
- [ ] Pastor convida alguém da equipe; a pessoa entra pelo link.
- [ ] Duas igrejas: nenhum pastor vê a outra (teste automático já cobre os serviços).
- [ ] Telas confortáveis em 360, 390, 768 e 1280 px.
