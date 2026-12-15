# Fatorial

Banco de questões e montagem de provas para professores.

Esta primeira etapa entrega o **banco de questões**: login por e-mail e senha, banco privado por professor,
questões de múltipla escolha e discursivas, editor de texto com fórmulas LaTeX e imagens, busca e filtros.

## Tecnologias

- [Next.js 16](https://nextjs.org) (App Router, Server Actions) com TypeScript e Tailwind CSS 4
- Postgres com [Drizzle ORM](https://orm.drizzle.team) (migrações em `drizzle/`)
- [Better Auth](https://www.better-auth.com) para login (e-mail e senha)
- [Tiptap 3](https://tiptap.dev) como editor, com a extensão de matemática (KaTeX)
- [MathLive](https://mathlive.io) no campo visual de fórmulas

## Rodar na sua máquina

Pré-requisitos: Node.js 20 ou mais novo e Docker.

```bash
npm install
cp .env.example .env              # depois troque BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose up -d              # sobe o Postgres em localhost:5432
npm run db:migrate                # cria as tabelas
npm run dev                       # abre em http://localhost:3000
```

No Windows sem `openssl`, qualquer texto longo e aleatório (32+ caracteres) serve como `BETTER_AUTH_SECRET`.

## Publicar online (Vercel + Neon, planos gratuitos)

1. Crie um banco no [Neon](https://neon.tech) e copie a *connection string* (começa com `postgres://`).
2. No [Vercel](https://vercel.com), importe o repositório `fatorial` do GitHub.
3. Em **Settings → Environment Variables**, crie:
   - `DATABASE_URL`: a connection string do Neon
   - `BETTER_AUTH_SECRET`: um texto aleatório longo
   - `BETTER_AUTH_URL`: o endereço do site no Vercel (ex.: `https://fatorial.vercel.app`)
4. Em **Settings → Build and Deployment**, troque o *Build Command* para `npm run build:deploy`
   (aplica as migrações do banco antes de cada build).
5. Faça o deploy.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build e servidor de produção |
| `npm run build:deploy` | aplica migrações e faz o build (para o Vercel) |
| `npm run typecheck` | checagem de tipos |
| `npm run lint` | ESLint |
| `npm run db:generate` | gera migração depois de mudar `src/db/schema.ts` |
| `npm run db:migrate` | aplica as migrações |
| `npm run db:studio` | abre o Drizzle Studio para ver o banco |

## Estrutura

```
src/
  app/
    (auth)/entrar, (auth)/cadastrar   telas de login e cadastro
    questoes/                         lista, nova, [id] (visualização) e [id]/editar
    api/auth/[...all]                 rotas do Better Auth
    api/imagens                       envio (POST) e leitura (GET) de imagens
  components/
    editor/                           editor rico (Tiptap) e janela de fórmula (MathLive + LaTeX)
    questions/                        formulário, visualização e ações das questões
  db/                                 esquema do banco (auth-schema.ts é gerado pelo Better Auth)
  lib/
    rich-text/                        formato do conteúdo, limpeza no servidor e renderização
    questions/                        validação, consultas e Server Actions
  proxy.ts                            redireciona para /entrar quem não está logado
drizzle/                              migrações SQL
```

### Como o conteúdo das questões é guardado

O enunciado, as alternativas e a resposta esperada ficam em JSON (formato do Tiptap) em colunas `jsonb`.
As fórmulas são nós com o código LaTeX (`inlineMath` e `blockMath`). Antes de salvar, o servidor passa tudo por
uma lista branca (`src/lib/rich-text/sanitize.ts`). A exibição (`src/lib/rich-text/render.tsx`) não depende do
editor, e é a mesma que a prova em PDF vai usar na próxima etapa.

## Limitações conhecidas desta etapa

- Imagens ficam no próprio Postgres (até 4 MB cada). Imagens removidas de uma questão continuam guardadas.
- A habilidade da BNCC é conferida só pelo formato do código (ex.: `EF09MA06`, `EM13MAT101`), não pela lista oficial.
- Não há confirmação de e-mail nem recuperação de senha (exigem um serviço de envio de e-mails).
- Qualquer pessoa com o endereço do site consegue criar uma conta.
