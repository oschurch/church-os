# Church OS (nome provisório)

Membresia e presença para igrejas pequenas e médias: cadastro das pessoas, chamada do culto de domingo e **quem não veio**.

- Homologação: https://membresia-hml.vitorsantos.dev.br
- Produção: https://membresia.vitorsantos.dev.br

## Rodar na sua máquina (Windows, macOS ou Linux)

Requisitos: Node 22+ e pnpm.

```bash
corepack enable          # liga o pnpm que vem com o Node
pnpm install
cp .env.example .env.local   # no Windows: copy .env.example .env.local
# preencha o .env.local com os dados do branch "dev" do Neon
pnpm db:migrate
pnpm dev
```

Abra http://localhost:3000.

### Primeiro acesso (donos)
O acesso é por convite. A exceção são os donos da plataforma:
1. Seu e-mail precisa estar em `SUPERADMIN_EMAILS`.
2. Abra `/primeiro-acesso`, crie a conta e você cai no `/admin`.
3. No `/admin`, crie a igreja e gere o convite do pastor. Envie o link pelo WhatsApp.
4. O pastor cria a conta pelo link e convida a equipe dele em Configurações.

## Colocar os membros de uma igreja

```bash
pnpm membros:importar --igreja "Terra Preta" --arquivo membros.xlsx              # só mostra a prévia
pnpm membros:importar --igreja "Terra Preta" --arquivo membros.xlsx --confirmar  # grava
```

Também dá para importar pela tela (Pessoas → Importar), colando uma lista ou enviando a planilha. O modelo de planilha fica em `public/modelo-importacao-pessoas.csv`.

Para uma igreja de demonstração: `pnpm demo:popular --igreja "<nome>" --confirmar`.

## Ambientes

| Ambiente | Git | Banco Neon | Vercel |
|---|---|---|---|
| Dev | sua máquina | branch `dev` | — |
| Homologação | `develop` | branch `hml` | membresia-hml.vitorsantos.dev.br |
| Produção | `main` | branch `main` | membresia.vitorsantos.dev.br |

Projeto Neon: `church-os` (região São Paulo).

## Documentação
- `CLAUDE.md`: regras do projeto (leia antes de mexer).
- `docs/Plano Técnico - MVP.md`: o plano.
- `docs/fases/`: o que fazer em cada fase e quando está pronto.
