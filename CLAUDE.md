# CLAUDE.md — Church OS

Leia isto antes de qualquer mudança. Depois leia `AGENTS.md` (regras do Next.js desta versão) e a fase em que você está em `docs/fases/`.

## O que é
SaaS de **membresia e presença** para igrejas evangélicas pequenas e médias (75 a 300 pessoas). O pastor cadastra as pessoas, alguém faz a chamada do culto de domingo e o pastor vê **quem não veio**, separado por gravidade e pela leitura da família. Piloto: 2 pastores da Igreja Metodista Livre.

Documentos de produto: `docs/Plano Técnico - MVP.md` e `docs/fases/*.md`.

## Stack
- Next.js 16 (App Router, **Cache Components ligado**), React 19, TypeScript estrito
- Tailwind CSS v4 com tokens em `src/app/globals.css` (`@theme`)
- Neon Postgres + Drizzle ORM (`src/server/db/schema.ts`, migrações em `drizzle/`)
- Neon Auth (Better Auth gerenciado): e-mail e senha; Google atrás da flag `NEXT_PUBLIC_LOGIN_GOOGLE`
- Zod para validar tudo que vem do navegador
- Vitest (`tests/`) e Playwright (`e2e/`)
- pnpm

## Arquitetura (regra de ouro)
```
src/
  server/        ← REGRA DE NEGÓCIO. Não importa React, Next nem cookies.
    db/          ← schema e conexão
    regras/      ← funções puras (frequência, falta, família) com testes
    *.ts         ← serviços por assunto (igrejas, convites, equipe…). Recebem ContextoIgreja.
  lib/auth/      ← ÚNICO lugar que lê a sessão. Monta o ContextoIgreja.
  app/acoes/     ← Server Actions: validam com Zod, pegam o contexto e chamam server/.
  app/…          ← páginas e layouts
  components/ui  ← componentes básicos da identidade
  components/app ← componentes do produto
```
- A pasta `server/` deve poder virar uma API separada sem reescrita. Por isso ela **nunca** lê cookie ou header: recebe `ContextoIgreja` de quem chama.
- `import "server-only"` em todo arquivo de `server/` e `lib/auth/` que toca banco ou sessão.

## Segurança: inegociável
1. **Isolamento por igreja.** Toda consulta a dados da igreja filtra por `igreja_id` do **contexto**. O `igreja_id` nunca vem de formulário, URL ou corpo da requisição.
2. Toda Server Action chama `exigirIgreja()` (ou `exigirDono()`) **antes** de qualquer coisa. Não confie no que a página escondeu.
3. Permissão por papel (`pastor` | `equipe`) é checada na camada `server/`, não só na tela.
4. Tokens de link (convite, chamada) são aleatórios, só o **hash** vai para o banco, e são mostrados uma única vez.
5. Nada de anotação pastoral, dado de saúde ou dado sensível no MVP.
6. Qualquer serviço novo com dados da igreja ganha um caso em `tests/isolamento.test.ts`.

## Cache Components (Next 16): pegadinhas
- Ler sessão (`cookies()`), `params` dinâmicos ou fazer consulta ao banco **só dentro de `<Suspense>`**. O layout `(app)` já envolve `children` em Suspense; páginas fora dele (ex.: `/convite`, `/admin`) fazem o próprio.
- Não use `new Date()`/`Date.now()` em componente que pode ser pré-renderizado. Prefira `now()` no SQL ou chame `await connection()` antes.
- Não use `export const dynamic = "force-dynamic"`.
- Depois de mutação: `revalidatePath`/`updateTag` na Server Action.

## Interface e responsividade (ponto forte do produto)
- **Mobile-first**: desenhe para 360px e abra para 768/1280. Teste em 360, 390, 768, 1280.
- Alvos de toque ≥ 44px (`min-h-12` nos botões; ações principais `tamanho="lg"`).
- Campos com fonte ≥ 16px (já no CSS base), `inputMode`/`type` corretos (`tel`, `email`, `search`).
- Celular: barra inferior fixa (respeite `pb-28` no conteúdo) e folhas que sobem de baixo. Computador: menu lateral e painéis laterais.
- Tabelas viram cartões abaixo de 768px.
- Use **só** os tokens: `bg-marinho`, `text-azul`, `bg-chama` (só para atenção/ação principal da chamada), `bg-fundo`, `border-linha`, `font-titulo`… Nunca cores hex soltas.
- Títulos com `<Titulo>` (Playfair Display); destaque em itálico azul com `<em>`. Texto em Montserrat.
- **Repositório público:** nunca commite fontes pagas (Kessel, Freight), segredos, dados de igreja ou nada com licença restrita. Só fontes livres (OFL) em `src/app/fonts/`.
- Componentes base em `src/components/ui/index.tsx`. Reaproveite antes de criar.
- Referência visual: protótipo 2 (repositório `first-artefact`, pasta `prototipo 2`).

## Idioma e texto
- Interface, nomes de funções de domínio, tabelas e commits em **português**.
- Tom: simples, caloroso, direto, para pastor sem familiaridade com tecnologia. Sem jargão ("sincronizar", "dashboard", "usuário").
- O sistema **nunca envia mensagem sozinho**: mensagens saem do WhatsApp do próprio pastor (`wa.me`).

## Banco e migrações
- Mudou `schema.ts`? Rode `pnpm db:generate`, revise o SQL gerado em `drizzle/` e commite junto.
- Nunca edite uma migração já aplicada; crie outra.
- Dev: `pnpm db:migrate` contra o branch `dev` do Neon (`.env.local`).
- hml (branch git `develop`) e produção (`main`) migram sozinhos no build da Vercel (`scripts/migrar-se-preciso.mjs`).
- Tabelas do login ficam em `neon_auth` (gerenciado). Não crie chave estrangeira para lá.

## Papéis e cargos

São coisas diferentes:

- **Papel** (`papel_equipe`) diz o que a pessoa pode fazer no sistema. São 5: `pastor`, `ministerio` (candidato ao ministério e diácono), `lider`, `administrativo` (delegado, diretor de patrimônio) e `tesouraria`. A tabela de permissões fica em `src/server/permissoes.ts`: use sempre `pode()` ou `exigir()`, nunca compare o papel na mão.
- **Cargo** (`cargos` + `pessoa_cargos`) é a função da pessoa na igreja, cadastrada na ficha. Cada igreja nasce com os cargos padrão de `src/server/cargos-padrao.ts`, e o pastor pode criar outros. O `papel_sugerido` do cargo só serve de sugestão na hora de convidar, não dá acesso sozinho.
- A tesouraria não vê quem não veio nem faz chamada. Hoje ela só vê as pessoas; o módulo financeiro vem depois.

## Scripts de dados

- `pnpm membros:importar --igreja "<nome ou id>" --arquivo membros.xlsx [--situacao membro] [--confirmar]`: coloca pessoas na igreja a partir de uma planilha (xlsx ou csv). Sem `--confirmar`, só mostra a prévia. Pula duplicados (nome sem acento ou WhatsApp). Colunas aceitas: veja `public/modelo-importacao-pessoas.csv`. A coluna `cargos` aceita vários, separados por `;`.
- `pnpm demo:popular --igreja "<nome>" --confirmar`: só em igreja vazia. Cria 40 pessoas fictícias e 10 domingos de chamada, para demonstração e teste de tela.
- Os dois usam o `DATABASE_URL` do `.env.local`. **Planilha com dados reais de igreja nunca entra no repositório.**

## Teste de tela logado (só desenvolvimento)

Com `NODE_ENV=development` e as variáveis `AUTH_TESTE_ID`, `AUTH_TESTE_EMAIL` e `AUTH_TESTE_NOME`, o app entra como esse usuário sem passar pelo Neon Auth. Serve para Playwright e fotos de tela contra um Postgres local. Nunca vale em produção (o código checa o `NODE_ENV`).

## Comandos
```
pnpm dev            # http://localhost:3000
pnpm typecheck
pnpm lint
pnpm test           # unitários; isolamento roda se TEST_DATABASE_URL estiver definida
pnpm build
pnpm db:generate | db:migrate | db:studio
pnpm test:telas     # Playwright: telas em 3 larguras
```

## Fluxo de trabalho
- Branches: `main` (produção) ← `develop` (homologação) ← `feat/<assunto>`.
- PR pequeno, uma fase ou parte de fase por vez. Antes de abrir PR: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- Não aumente o escopo: o que não está na fase vai para `docs/backlog.md`.
