---
tags: [projeto, church-os, plano, arquitetura]
projeto: church-os
atualizado: 2026-12-10
status: aprovado em 2026-12-10
---

# Plano Técnico — MVP de Membresia

> [!abstract] Em uma frase
> Transformar o protótipo 2 num produto real com Next.js, Neon e Vercel. O pastor entra com Google ou com e-mail e senha, cadastra a igreja, coloca as pessoas, alguém faz a chamada do domingo e ele vê quem não veio. Tudo bonito e confortável no celular e no computador.

Este documento é uma **proposta**. As decisões marcadas com ❓ dependem do Vitor (lista no fim).

---

## 1. Backend separado ou junto?

### A pergunta de verdade
Não é "precisa de backend?". Precisa, e ele existe nos dois cenários. A pergunta é: **o backend roda dentro do Next.js (mesmo repositório, mesmo deploy) ou como um serviço à parte (outro repositório, outro deploy)?**

### Comparação

| | **A. Tudo no Next.js** (1 repo) | **B. Front Next.js + API separada** (2 repos) |
|---|---|---|
| Onde fica a regra de negócio | Server Actions e Route Handlers do Next, numa camada `server/` isolada | API própria (Node + Hono ou Fastify) |
| Login | Neon Auth direto no Next, cookie no mesmo domínio | Front faz login; API valida o token (JWT) do Neon Auth em toda chamada |
| Deploy | 1 projeto na Vercel | 2 projetos: Vercel (front) e Vercel ou Render (API) |
| Tipos compartilhados | Automático | Precisa de pacote compartilhado ou duplicar |
| CORS, cookies entre domínios | Não existe | Tem que configurar e testar |
| Velocidade até os pastores testarem | **Mais rápido** | Mais lento (estimo 20 a 30% a mais no começo) |
| App nativo, integrações e IA no futuro | Dá, mas o back fica preso ao front | **Mais natural** |
| Tarefas agendadas e filas (lembrete de domingo, resumo semanal, IA) | Vercel Cron + funções; ok para pouca coisa | Serviço próprio, mais controle |
| Custo no começo | Menor | Um pouco maior (dois serviços) |

### Recomendação
**Começar com A, mas já organizado como se fosse B.** Ou seja:

- Um repositório só, com a regra de negócio numa pasta `server/` que **não importa nada de React nem de Next**. Ela só recebe dados, fala com o banco e devolve dados.
- As telas chamam essa camada por Server Actions.
- Quando aparecer um motivo concreto (app nativo, agente de IA rodando em segundo plano, integração com WhatsApp, outra equipe mexendo no back), a pasta `server/` vira a API separada **sem reescrever a regra**, só trocando a "porta de entrada".

**Motivos que fariam eu mudar de ideia e separar já:** você querer um app nativo em 2027; agentes de IA rodando o tempo todo (filas, tarefas longas); ou você querer usar o back como estudo de arquitetura (o que também é um motivo legítimo).

> [!question] ❓ Decisão 1
> Se mesmo assim você preferir 2 repositórios desde o início, o plano funciona igual: a seção 3 já descreve como a API validaria o login. Só aumenta o trabalho de configuração da Fase 0.

---

## 2. Stack proposta

| Camada | Escolha | Por quê |
|---|---|---|
| Framework | **Next.js 16** (App Router) + **TypeScript** | Versão estável atual; Turbopack padrão; Server Actions |
| Estilo | **Tailwind CSS v4** + tokens próprios (cores, fontes, espaços) vindos do protótipo 2 | Responsividade rápida e consistente; os tokens garantem a identidade |
| Componentes | Componentes próprios, com **Radix UI** por baixo para os difíceis (diálogo, folha lateral, menu, select) | Acessibilidade de graça sem ficar com cara de template |
| Banco | **Neon Postgres** | Branches por ambiente; plano gratuito para começar |
| ORM e migrações | **Drizzle ORM** + drizzle-kit | Leve, tipado, SQL visível; o Neon tem guia oficial com ele |
| Login | **Neon Auth** (Better Auth gerenciado): Google + e-mail e senha | Usuários e sessões ficam no próprio Postgres e acompanham os branches |
| Validação | **Zod** | Mesma validação no formulário e no servidor |
| Planilhas | **SheetJS** (xlsx) + **Papa Parse** (csv) | Ler .xlsx de verdade e CSV do Excel brasileiro |
| Testes | **Vitest** (regras) + **Playwright** (telas em 3 larguras) | As regras de falta e de família precisam de teste; a responsividade também |
| Deploy | **Vercel**, com integração Neon (branch de banco por preview) | Cada PR ganha um link de teste com banco próprio |
| Código | **Claude Code** no repositório, guiado por um `CLAUDE.md` | Convenções escritas evitam código inconsistente |

---

## 3. Login e acesso

### Quem entra e como

| Quem | Como entra | O que vê |
|---|---|---|
| **Pastor** (dono da igreja) | Google **ou** e-mail e senha | Tudo da igreja dele |
| **Equipe** (2º pastor, secretário) | Convite por link → cria conta com Google ou e-mail | Tudo, menos configurações e equipe (fase 2) |
| **Quem faz a chamada** (diácono, ecônomo) | **Link da chamada, sem conta** | Só a chamada do dia: nomes e marcação |

### Detalhes
- **Google:** botão "Entrar com Google". Pedimos só nome, e-mail e foto (escopos básicos), então o Google não exige verificação demorada do app.
- **E-mail e senha:** cadastro com confirmação de e-mail e "esqueci a senha". *Ponto a validar na Fase 1:* o envio de e-mails pelo Neon Auth (remetente, modelo em português, limite de envios).
- **Link da chamada:** um token longo e aleatório por igreja, guardado só como *hash* no banco. Pode ser revogado e gerado de novo. O link só abre a tela de chamada, só funciona para a igreja dele e não mostra telefone, aniversário nem nada sensível.
- **Se o back for separado (opção B):** a API valida o JWT do Neon Auth pelas chaves públicas (JWKS) em toda requisição. Nenhuma chamada da API confia no front.

### Multi-igreja (multi-tenant)
- Toda tabela de dados tem `igreja_id`.
- **Nenhuma consulta ao banco sai da camada `server/` sem passar por uma função que já recebe a igreja do usuário logado.** O front nunca manda o `igreja_id`; o servidor descobre pela sessão.
- Teste automático obrigatório: "usuário da igreja A não vê nada da igreja B".
- Mais tarde: Row Level Security no Postgres como segunda trava.

---

## 4. Modelo de dados (primeira versão)

```
igrejas            id, nome, cidade, fuso (America/Sao_Paulo), criada_em
equipe             igreja_id, usuario_id, papel (pastor | equipe), criado_em
links_chamada      igreja_id, token_hash, criado_por, revogado_em
familias           id, igreja_id, nome
pessoas            id, igreja_id, familia_id?, nome, apelido?, whatsapp?, aniversario_dia?,
                   aniversario_mes?, aniversario_ano?, situacao (visitante | frequentador | membro),
                   membro_desde?, parentesco?, veio_com?, observacao?, ativo, criado_em
tipos_encontro     id, igreja_id, nome ("Culto de domingo"), dia_semana, horario, conta_falta (bool)
encontros          id, igreja_id, tipo_id, data, status (aberta | fechada | nao_feita),
                   fechada_por?, fechada_em?, total_contado? (plano mínimo)
presencas          encontro_id, pessoa_id, marcada_por, marcada_em        (PK: encontro + pessoa)
contatos           id, igreja_id, pessoa_id, feito_por, canal (whatsapp…), feito_em
importacoes        id, igreja_id, arquivo_nome, total, importadas, com_problema, feita_por, feita_em
historico_situacao pessoa_id, de, para, mudado_por, mudado_em
```

**Decisões embutidas:**
- O domingo é **um tipo de encontro**. Outros cultos entram depois sem mudar o modelo.
- **Ausência não é gravada**, só a presença. Quem não veio é calculado. "Chamada não feita" é um status do encontro, então não vira falta.
- A regra "tinha o hábito de vir" fica **num lugar só** (`server/regras/frequencia.ts`), com testes.
- Nada de anotação pastoral no MVP (dado sensível; entra depois com cuidado extra).

---

## 5. Telas do MVP

Base visual: **protótipo 2** (`first-artefact/prototipo 2`).

| # | Tela | Celular | Computador |
|---|---|---|---|
| 1 | Entrar / criar conta (Google ou e-mail) | Tela cheia, botões grandes | Cartão centralizado com a identidade ao lado |
| 2 | Primeira vez: criar a igreja (nome, cidade, horário do culto) | 3 passos curtos | Mesmo fluxo, mais largo |
| 3 | Início | 1 coluna | 2 colunas, como no protótipo |
| 4 | Pessoas (busca, filtros, lista) | Lista em cartões | Lista com mais colunas |
| 5 | Ficha da pessoa | Folha que sobe de baixo | Painel lateral |
| 6 | Importar (colar lista, planilha) e exportar | Passo a passo | Prévia em tabela |
| 7 | Chamada (pastor e link sem conta) | **Prioridade máxima** | Mesmo layout, centralizado |
| 8 | Quem não veio | Cartões em 1 coluna | Grade de cartões |
| 9 | Configurações: igreja, horário, link da chamada, conta | Lista simples | Lista simples |

---

## 6. Responsividade como ponto forte

**Regra de ouro: desenhar primeiro para o celular de 360 px e só depois abrir para o computador.**

- **Larguras testadas em toda entrega:** 360 (Android comum), 390 (iPhone), 768 (tablet), 1280 e 1440 (computador).
- **Navegação:** barra inferior no celular; barra lateral no computador (como no protótipo).
- **Alvos de toque:** mínimo 44 × 44 px; botão principal da chamada com 54 px de altura.
- **Folhas e diálogos:** sobem de baixo no celular; painel lateral no computador.
- **Tabelas viram cartões** abaixo de 768 px.
- **Texto:** corpo nunca abaixo de 16 px no celular (evita o zoom automático do iPhone nos campos).
- **Área segura:** respeitar o recorte do iPhone (`safe-area-inset`).
- **Teclado do celular:** campos certos (`inputmode="tel"` para telefone, busca com `type="search"`); o botão de fechar a chamada não pode sumir atrás do teclado.
- **Teste automático:** Playwright tira foto das telas principais nas 3 larguras a cada PR, para pegar quebras antes de ir ao ar.
- **Qualidade mínima:** Lighthouse acima de 90 em acessibilidade e desempenho no celular.

---

## 7. Ambientes

| Ambiente | Banco (Neon) | App (Vercel) | Endereço sugerido ❓ |
|---|---|---|---|
| Dev (sua máquina) | branch `dev` | `localhost:3000` | — |
| Preview (cada PR) | branch criado sozinho pela integração | link automático da Vercel | — |
| Homologação | branch `hml` | branch `develop` | `membresia-hml.vitorsantos.dev.br` |
| Produção | branch `main` | branch `main` | `membresia.vitorsantos.dev.br` (até ter nome e domínio próprio) |

O Google precisa de cada endereço cadastrado como "URI de redirecionamento autorizado". Os links de preview mudam a cada PR, então o login com Google **não funciona em preview** sem um ajuste (usar e-mail e senha lá, ou um domínio fixo de preview).

---

## 8. Fases

| Fase | Entrega | Pronto quando… |
|---|---|---|
| **0. Fundação** | Repositório, Next 16, Tailwind com os tokens e fontes, Drizzle, Neon (dev/hml/prod), Vercel ligado, `CLAUDE.md`, CI com lint, testes e fotos responsivas | Um "olá" com a identidade está no ar em hml |
| **1. Login e igreja** | Google + e-mail/senha, criar igreja, sessão, rotas protegidas, isolamento por igreja | Duas contas, duas igrejas, nenhuma vê a outra (teste automático) |
| **2. Pessoas** | Cadastro, ficha, família simples, busca, filtros, colar lista, importar CSV/XLSX, exportar | Importar uma planilha real do Excel com acento e `;` funciona |
| **3. Chamada** | Tipo "culto de domingo", abrir e fechar chamada, pré-marcação, visitante na hora, link sem conta, chamada não feita | Chamada de 80 pessoas feita no celular em menos de 3 minutos |
| **4. Quem não veio** | Regras de frequência com testes, níveis de gravidade, leitura da família, WhatsApp com mensagem pronta, "já falei" | As regras batem com os casos do protótipo |
| **5. Polimento e piloto** | Início com números, aniversários, estados vazios, mensagens de erro, ajustes de responsividade, implantação assistida dos 2 pastores | Os 2 pastores usam por 4 domingos seguidos |

---

## 9. O que pode dar errado

| # | Risco | Chance | Impacto | Como evitar |
|---|---|---|---|---|
| 1 | **Internet ruim dentro da igreja** na hora da chamada | Alta | Alto | Marcação otimista (marca na hora e sincroniza depois), fila local no navegador, aviso claro de "salvando / salvo"; PWA offline na fase 2 |
| 2 | **Vazamento entre igrejas** (um pastor ver dados de outro) | Baixa | **Gravíssimo** | Igreja sempre vinda da sessão, nunca do front; camada única de acesso; teste automático; RLS depois |
| 3 | **Licença das fontes** Kessel e Freight: licença de desktop normalmente **não cobre uso na web** | Média | Médio (jurídico) | Verificar a licença com quem comprou; se não cobrir, comprar licença web ou usar alternativas livres parecidas (ex.: Outfit ou Figtree no lugar da Kessel, Fraunces no lugar da Freight) |
| 4 | **Vercel Hobby (grátis) não permite uso comercial** | Certa, quando cobrar | Médio | Hobby no piloto gratuito; Vercel Pro (ou outra hospedagem) antes do primeiro pagamento |
| 5 | **Neon gratuito "dorme"** e o primeiro acesso de domingo de manhã demora | Média | Médio | Aceitável no piloto; em produção paga, ajustar o tempo de suspensão |
| 6 | **Google OAuth**: tela de consentimento em modo "teste" aceita só usuários cadastrados; URIs de retorno erradas | Alta no começo | Médio | Publicar o app no Google Cloud com escopos básicos; lista de URIs por ambiente documentada |
| 7 | **E-mails do cadastro por senha** (confirmação, esqueci a senha) caindo no spam ou em inglês | Média | Médio | Validar na Fase 1; se o Neon Auth limitar, usar Resend com domínio próprio |
| 8 | **Neon Auth é recente**: limites ou mudanças de API | Média | Médio | Concentrar o login em `server/auth/`; como é Better Auth por baixo, a saída é migrar para Better Auth próprio no mesmo banco |
| 9 | **Planilha do Excel brasileiro**: separador `;`, acentos em Latin-1, datas como número | Alta | Médio | Detectar separador e codificação; ler .xlsx de verdade; prévia antes de salvar; linha ruim não trava as outras |
| 10 | **Dois responsáveis marcando a mesma chamada** ao mesmo tempo | Média | Baixo | Presença é "marca/desmarca" por pessoa (sem sobrescrever a lista toda); atualização periódica |
| 11 | **Fuso horário**: domingo à noite em UTC já é segunda | Alta se esquecer | Médio | Toda data de encontro calculada no fuso da igreja |
| 12 | **Link da chamada vazar** (alguém encaminha no grupo) | Média | Baixo/médio | O link só marca presença e só mostra nomes; botão para gerar um novo e invalidar o antigo |
| 13 | **LGPD**: dado de membro de igreja indica religião, que é dado sensível | Certa | Alto | Termo de uso e privacidade simples, exportação e exclusão a pedido, nada sensível no link, registro de quem acessou; revisar antes de cobrar |
| 14 | **Código gerado por IA inconsistente** | Média | Médio | `CLAUDE.md` com regras, PRs pequenos por fase, testes nas regras, revisão sua antes do merge |
| 15 | **Escopo crescer** (finanças, escala, trilhas…) antes do piloto | Alta | Alto | Tudo que não está na seção 8 vai para [[Ideias e Backlog]] |

---

## 10. Quem faz o quê

| Tarefa | Quem |
|---|---|
| Criar os repositórios no GitHub | **Vitor** |
| Criar o projeto no Google Cloud e o "OAuth Client" (precisa da sua conta Google) | **Vitor**, com passo a passo |
| Projeto Neon, branches e Neon Auth | Claude (pelo conector do Neon), com sua aprovação |
| Projeto na Vercel e variáveis de ambiente | Claude (pelo conector da Vercel), com sua aprovação |
| DNS dos subdomínios no Cloudflare | **Vitor** (ou Claude no navegador, com você olhando) |
| `CLAUDE.md`, estrutura do projeto, código por fase | Claude Code no repositório |
| Revisar PRs, testar no celular, falar com os pastores | **Vitor** |

---

## 11. Decisões tomadas em 10/12/2026

1. **Um repositório (opção A)**, com a camada `server/` isolada para virar API (opção B) quando precisar.
2. **Endereços:** `membresia-hml.vitorsantos.dev.br` (homologação) e `membresia.vitorsantos.dev.br` (produção).
3. **Banco de dev:** um branch `dev` no próprio Neon, sem Docker. Os branches são de graça, o login (Neon Auth) também ramifica, e o dev fica igual a produção. Docker só se um dia precisarmos trabalhar sem internet.
4. **Fontes:** como o repositório é público, usamos fontes livres: **Montserrat** (texto, no lugar da Kessel 105) e **Playfair Display** (títulos, no lugar da Freight Display). As fontes pagas da igreja não podem ir para um repositório público.
5. **pnpm:** instala mais rápido, ocupa menos disco (um único armazenamento para todos os projetos) e é mais rígido com dependências (o código não consegue usar um pacote que não declarou, o que evita erro que só aparece em produção). Já vem com o Node via `corepack enable`.
6. **Acesso por convite:** os donos (nós) criam a igreja e convidam o pastor por e-mail. O pastor cria a conta pelo link (e-mail e senha; Google depois) e convida a equipe dele, escolhendo o papel. O convite só vale para o e-mail convidado, por 7 dias, uma vez.
7. **Google:** fica para depois do piloto. O botão já existe e é ligado por uma variável.
8. **Chamada em paralelo:** cada marcação é salva na hora, uma por pessoa (marcar duas vezes não duplica). A tela atualiza sozinha a cada poucos segundos para quem estiver marcando junto. Sem internet, as marcações ficam guardadas no celular e sobem sozinhas quando a conexão volta. Chamada esquecida aberta fecha sozinha na segunda ao meio-dia. Detalhes em `docs/fases/3-chamada.md`.
9. **Repositório público** em `oschurch/church-os`: a Vercel gratuita não conecta repositório privado de organização. Consequência: nada de segredo, dado de igreja ou arquivo com licença restrita no código. Quando assinarmos a Vercel Pro (antes de cobrar), dá para voltar a privado.
10. **Escopo:** primeiro a membresia (o MVP). O resto vai para `docs/backlog.md`.

## 12. Decisões antigas (registro)

1. **Um repositório (recomendado) ou dois** (front e API)?
2. **Nome e endereço provisórios** para hml e produção (sugestão: `membresia-hml.vitorsantos.dev.br`).
3. **Fontes:** a licença da Kessel e da Freight cobre uso na web? Se não souber, começamos com as alternativas livres e trocamos depois.
4. **Gerenciador de pacotes:** pnpm (sugerido) ou npm.
5. **Os 2 pastores entram com Google ou com e-mail?** Isso define qual login testar primeiro.
