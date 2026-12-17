# Fatorial

Banco de questões e montagem de provas para professores.

Já disponível:

- **Banco de questões**: login por e-mail e senha, banco privado por professor, questões de múltipla escolha
  e discursivas, editor de texto com fórmulas LaTeX e imagens, busca e filtros.
- **Provas**: escolha de questões do banco, ordem, até 20 versões (A a T) com embaralhamento de questões e
  alternativas, PDF unificado gerado no servidor (1 ou 2 colunas) e gabarito em PDF.
- **Formatação do PDF**: fonte (Arial ou Times New Roman) e tamanho (9 a 13 pt) por prova, cabeçalho completo,
  só com o título ou sem cabeçalho, e páginas extras no início ou no fim (texto de apoio, imagens, glossário).

## Tecnologias

- [Next.js 16](https://nextjs.org) (App Router, Server Actions) com TypeScript e Tailwind CSS 4
- Postgres com [Drizzle ORM](https://orm.drizzle.team) (migrações em `drizzle/`)
- [Better Auth](https://www.better-auth.com) para login (e-mail e senha)
- [Tiptap 3](https://tiptap.dev) como editor, com a extensão de matemática (KaTeX)
- [MathLive](https://mathlive.io) no campo visual de fórmulas
- PDF: [Puppeteer](https://pptr.dev) (`puppeteer-core`) com [@sparticuz/chromium](https://github.com/Sparticuz/chromium) no Vercel
  e o Google Chrome instalado na máquina fora dele; [pdf-lib](https://pdf-lib.js.org) une as versões num arquivo só

## Rodar na sua máquina

Pré-requisitos: Node.js 20 ou mais novo e Docker.

```bash
npm install
cp .env.example .env              # depois troque BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose up -d              # sobe o Postgres em localhost:5432
npm run db:migrate                # cria as tabelas
npm run dev                       # abre em http://localhost:3000
```

Para gerar PDFs localmente é preciso ter o Google Chrome instalado. Se ele estiver num lugar diferente do
padrão, informe o caminho em `CHROME_PATH` no `.env`.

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
| `npm test` | testes automáticos (sorteio das versões e validação das provas) |
| `npm run db:generate` | gera migração depois de mudar `src/db/schema.ts` |
| `npm run db:migrate` | aplica as migrações |
| `npm run db:studio` | abre o Drizzle Studio para ver o banco |

## Estrutura

```
src/
  app/
    (auth)/entrar, (auth)/cadastrar   telas de login e cadastro
    (app)/questoes/                   lista, nova, [id] (visualização) e [id]/editar
    (app)/provas/                     lista, nova, [id] (montagem da prova) e [id]/paginas (páginas extras)
    imprimir/provas/[id]              folha da prova e do gabarito (pré-visualização e base do PDF)
    api/provas/[id]/pdf               gera o PDF (prova ou ?tipo=gabarito)
    api/auth/[...all]                 rotas do Better Auth
    api/imagens                       envio (POST) e leitura (GET) de imagens
  components/
    editor/                           editor rico (Tiptap) e janela de fórmula (MathLive + LaTeX)
    questions/                        formulário, visualização e ações das questões
  db/                                 esquema do banco (auth-schema.ts é gerado pelo Better Auth)
  lib/
    rich-text/                        formato do conteúdo, limpeza no servidor e renderização
    questions/                        validação, consultas e Server Actions
    exams/                            provas: sorteio das versões (shuffle.ts), consultas e ações
    pdf/                              abre o Chrome e imprime a página em PDF; fontes da prova (fonts.ts)
  proxy.ts                            redireciona para /entrar quem não está logado
drizzle/                              migrações SQL
```

### Como o conteúdo das questões é guardado

O enunciado, as alternativas e a resposta esperada ficam em JSON (formato do Tiptap) em colunas `jsonb`.
As fórmulas são nós com o código LaTeX (`inlineMath` e `blockMath`). Antes de salvar, o servidor passa tudo por
uma lista branca (`src/lib/rich-text/sanitize.ts`). A exibição (`src/lib/rich-text/render.tsx`) não depende do
editor, e é a mesma usada na prova em PDF.

### Como as versões são sorteadas

Cada prova guarda uma semente. A partir dela, das questões e das opções escolhidas, as versões são sempre
as mesmas (`src/lib/exams/shuffle.ts`), então o PDF e o gabarito podem ser gerados de novo a qualquer momento.
"Sortear de novo" troca a semente. Ao embaralhar as questões, cada tipo mantém suas posições (as discursivas
continuam onde estavam); alternativas com "posição fixa" não mudam de lugar.

### Como o PDF é gerado

A rota `api/provas/[id]/pdf` abre a página `imprimir/provas/[id]` num Chrome embutido, com o login de quem pediu,
e imprime cada versão separadamente (para a numeração "Página X de Y" ser por versão). Depois junta tudo num
único arquivo.

Arial e Times New Roman são da Microsoft e não existem no servidor. No lugar delas o PDF usa Arimo e Tinos
(licença SIL OFL 1.1), que têm as mesmas medidas, a partir dos pacotes `@fontsource/arimo` e `@fontsource/tinos`.
São as versões estáticas das fontes: com a versão variável, o Chrome embute a fonte no PDF como "Type 3".
O tamanho escolhido vale para o texto; títulos, cabeçalho e fórmulas (KaTeX) acompanham na mesma proporção.
O gabarito tem tamanho fixo. O espaço do QR Code no cabeçalho completo tem 3,5 cm.

## Limitações conhecidas

- Imagens ficam no próprio Postgres (até 4 MB cada). Imagens removidas de uma questão continuam guardadas.
- A habilidade da BNCC é conferida só pelo formato do código (ex.: `EF09MA06`, `EM13MAT101`), não pela lista oficial.
- Não há confirmação de e-mail nem recuperação de senha (exigem um serviço de envio de e-mails).
- Qualquer pessoa com o endereço do site consegue criar uma conta.
- As versões são recalculadas a partir da prova atual: mudar questões ou alternativas depois de imprimir muda
  o gabarito. Na etapa de correção por QR Code, a prova aplicada será "congelada".
- Não há opção de página em branco entre versões para impressão frente e verso.
