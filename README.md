# Fatorial

Banco de questões e montagem de provas para professores.

Já disponível:

- **Banco de questões**: login por e-mail e senha, banco privado por professor, questões de múltipla escolha
  e discursivas, editor de texto com fórmulas LaTeX e imagens, busca e filtros.
- **Provas**: escolha de questões do banco, ordem, até 20 versões (A a T) com embaralhamento de questões e
  alternativas, PDF unificado gerado no servidor (1 ou 2 colunas) e gabarito em PDF. **Duplicar** cria uma cópia
  (questões, valores, páginas extras e configuração; data em branco e sorteio novo), e **Editar só nesta prova** troca
  uma questão por uma cópia dela, sem mexer nas outras provas.
- **Formatação do PDF**: fonte (Arial ou Times New Roman) e tamanho (9 a 13 pt) por prova, cabeçalho completo,
  só com o título ou sem cabeçalho, e páginas extras no início ou no fim (texto de apoio, imagens, glossário).
- **Folha de respostas**: no início ou no fim de cada versão (ou sem folha), com QR Code, número da chamada e
  bolinhas para até 90 questões; opção de impressão frente e verso (verso da folha em branco e cada versão
  começando numa folha nova).
- **Corrigir provas** (parte 1, por arquivo): envio do PDF da copiadora ou de fotos (JPG/PNG), leitura das folhas
  no próprio navegador, conferência do que foi lido (dúvidas destacadas, nº da chamada, turma opcional por lote),
  aviso de folha repetida, resultados na página da prova com CSV, e troca da resposta certa ou anulação de uma
  questão depois de imprimir, com recálculo.
- **Resultados**: todas as provas com folhas corrigidas numa página só (média de acertos, nota, alunos e CSV), com
  filtro por turma; o CSV de cada prova também sai filtrado por turma.
- **Valores e nota**: valor da prova (padrão 10) e, se o professor quiser, o valor de cada questão; questão sem
  valor é automática e divide o que sobra. A nota calculada pelo site é a das questões de múltipla escolha; as
  discursivas também têm valor, mas são corrigidas à mão.
- **Relatório da prova em PDF** (de todas as turmas ou de uma): nota mínima, máxima, amplitude, média e desvio
  padrão, histograma das notas, média por turma, acerto por questão, alternativa escolhida por questão, as três
  questões mais erradas com as habilidades da BNCC, nota de cada aluno e o número de cada questão em cada versão.
- **Como utilizar**: passo a passo do site (questões → prova → impressão → correção → resultados), aberto também
  para quem ainda não entrou.
- **Minha conta**: alterar a senha (encerra a conta nos outros aparelhos) e recuperação de senha por link de
  1 hora e uso único, enviado por e-mail ([Resend](https://resend.com)) ou gerado pelo administrador enquanto o
  envio de e-mails não estiver configurado.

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
   - `ADMIN_EMAILS` (opcional): e-mail(s) de quem administra o site, separados por vírgula; essas contas veem
     "Gerar link de nova senha" em **Minha conta**
   - `RESEND_API_KEY` e `EMAIL_FROM` (opcionais): ligam o envio do link de nova senha por e-mail. Veja
     [Recuperação de senha](#recuperação-de-senha)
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
| `npm test` | testes automáticos (sorteio, validação, leitura de folhas sintéticas, correção, notas, relatório e CSV) |
| `npm run db:generate` | gera migração depois de mudar `src/db/schema.ts` |
| `npm run db:migrate` | aplica as migrações |
| `npm run db:studio` | abre o Drizzle Studio para ver o banco |

## Estrutura

```
src/
  app/
    (auth)/entrar, (auth)/cadastrar   telas de login e cadastro
    (auth)/esqueci-senha              pedido do link de nova senha (ou aviso para pedir ao administrador)
    (auth)/redefinir-senha            criação da nova senha a partir do link
    como-utilizar                     guia de uso (com ou sem login)
    (app)/questoes/                   lista, nova, [id] (visualização) e [id]/editar
    (app)/provas/                     lista, nova, [id] (montagem da prova) e [id]/paginas (páginas extras)
    (app)/corrigir                    aba "Corrigir provas" (envio, leitura e conferência das folhas)
    (app)/resultados                  correções de todas as provas, com filtro por turma
    (app)/conta                       Minha conta: alterar senha e, para o administrador, gerar link de nova senha
    imprimir/provas/[id]              folha da prova e do gabarito (pré-visualização e base do PDF)
    imprimir/provas/[id]/relatorio    relatório da prova (base do PDF do relatório; ?turma= como nos Resultados)
    api/provas/[id]/pdf               gera o PDF (prova ou ?tipo=gabarito)
    api/provas/[id]/relatorio         gera o PDF do relatório da prova
    api/provas/[id]/resultados        resultados da prova em CSV
    api/auth/[...all]                 rotas do Better Auth
    api/imagens                       envio (POST) e leitura (GET) de imagens
  components/
    editor/                           editor rico (Tiptap) e janela de fórmula (MathLive + LaTeX)
    questions/                        formulário, visualização e ações das questões
    correction/                       aba Corrigir provas: lista de folhas e tela de conferência
    results/                          seção Resultados e ajuste do gabarito (página da prova)
    report/                           relatório da prova (tabelas e gráficos em SVG, sem biblioteca)
    guide/                            texto e desenhos (SVG) da página Como utilizar
    account/                          alterar senha e gerar link de nova senha
    layout/                           cabeçalho com o menu (abas em lib/nav.ts; aba atual em NavLinks.tsx)
  db/                                 esquema do banco (auth-schema.ts é gerado pelo Better Auth)
  lib/
    rich-text/                        formato do conteúdo, limpeza no servidor e renderização
    questions/                        validação, consultas e Server Actions
    exams/                            provas: sorteio das versões (shuffle.ts), consultas e ações; cópia (copy.ts);
                                      gabarito guardado de cada impressão (print-snapshot.ts, prints.ts);
                                      valores das questões (points.ts)
    answer-sheet/                     geometria da folha de respostas (layout.ts) e QR Code (qr.ts)
    omr/                              leitura das folhas: cantos, endireitar, bolinhas (roda no navegador);
                                      browser/ tem o worker, o PDF.js e a conversa com a página
    correction/                       estado de cada folha na conferência (funções puras)
    results/                          resultados salvos, gabarito valendo (key.ts), nota, ajustes, CSV e
                                      visão geral de todas as provas (overview.ts)
    report/                           contas do relatório (stats.ts, funções puras) e dados (data.ts)
    account/                          links de nova senha (administrador e e-mail) e mensagens de erro
    email/                            envio pelo Resend e texto dos e-mails
    pdf/                              abre o Chrome e imprime a página em PDF; fontes da prova (fonts.ts)
  proxy.ts                            redireciona para /entrar quem não está logado
drizzle/                              migrações SQL
scripts/copy-vendor.mjs               copia o leitor de QR (zxing-wasm) e o worker do PDF.js para public/vendor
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
e imprime cada parte separadamente: a folha de respostas e o caderno de questões de cada versão (para a
numeração "Página X de Y" ser por versão; a folha de respostas sai sem rodapé). Depois junta tudo num único
arquivo. Com "impressão frente e verso", cada parte que termina em página ímpar ganha uma página em branco.

Arial e Times New Roman são da Microsoft e não existem no servidor. No lugar delas o PDF usa Arimo e Tinos
(licença SIL OFL 1.1), que têm as mesmas medidas, a partir dos pacotes `@fontsource/arimo` e `@fontsource/tinos`.
São as versões estáticas das fontes: com a versão variável, o Chrome embute a fonte no PDF como "Type 3".
O tamanho escolhido vale para o texto; títulos, cabeçalho e fórmulas (KaTeX) acompanham na mesma proporção.
O gabarito e a folha de respostas têm fonte e tamanhos fixos.

### Folha de respostas

As posições da folha (quadrados dos cantos, QR Code, bolinhas) estão em milímetros em
`src/lib/answer-sheet/layout.ts`, e o mesmo arquivo serve para a leitura na correção. Folhas já impressas
dependem desses números: para mudar o desenho, crie uma nova versão do layout (`SHEET_LAYOUT_VERSION`).

Ao gerar a folha, o gabarito de cada versão (ordem das questões, número de alternativas e resposta certa) é
guardado na tabela `exam_print`, com um código de 8 letras. O QR Code leva esse código e a versão
(ex.: `F1-K7Q2M9TB-B`). Assim a correção usa o gabarito que valia na impressão, mesmo que a prova mude depois.
Impressões com o mesmo gabarito reaproveitam o código; "Sortear de novo" ou mudar questões gera outro.
Desde 19/12/2026 o gabarito guardado também tem a ordem das alternativas de cada versão (para trocar a resposta
certa depois de imprimir); por isso as provas ganharam um código novo na primeira impressão depois dessa data.
Folhas impressas antes continuam válidas.

### Correção (aba "Corrigir provas")

Tudo acontece no navegador do professor: as imagens não vão para o servidor, só os resultados conferidos.

1. Cada arquivo vira imagens: páginas de PDF pelo [PDF.js](https://github.com/mozilla/pdf.js) e fotos pelo
   próprio navegador, com no máximo 2400 pixels no lado maior.
2. Num *web worker* (`src/lib/omr/browser/reader.worker.ts`), o QR Code é lido pelo
   [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) e os 4 quadrados dos cantos são procurados perto de onde o
   QR diz que estão (`locate.ts`). Sem QR legível, a folha é achada pelos quadrados e o lado de cima pelos
   anéis impressos do nº da chamada; o professor digita o código impresso abaixo do QR.
3. A folha é endireitada a 5 pixels por mm (`rectify.ts`) e cada linha de bolinhas é alinhada de novo, para
   aguentar papel curvo (`marks.ts`). Cada bolinha é comparada com as vazias da mesma região: marcada, em branco,
   duas marcas ou dúvida (marca fraca, rasura ou X). O que não for seguro vai para a conferência.
4. A página mostra o que foi lido sobre a imagem endireitada; o professor resolve as dúvidas e salva.

Os limites de "marcada" e "fraca" (`MARK_LEVEL`, `WEAK_LEVEL`) foram calibrados com folhas sintéticas
(`src/lib/omr/testing/`) e ainda vão ser ajustados com folhas reais. Os arquivos do zxing-wasm e do PDF.js que o
navegador baixa à parte ficam em `public/vendor` (copiados de `node_modules` por `scripts/copy-vendor.mjs` antes
do `dev` e do `build`).

Os resultados (tabela `exam_result`) guardam turma, nº da chamada, versão, as respostas lidas e o que foi ajustado
à mão; os acertos são calculados na hora com o gabarito da impressão mais os ajustes da prova
(`exam.key_adjustments`, por questão). Por isso trocar a resposta certa ou anular uma questão recalcula as
folhas já corrigidas. Questão anulada vale acerto para todos e o total não muda.

### Valores, nota e relatório

A prova vale `exam.total_points` (padrão 10) e cada questão pode ter um valor em `exam_question.points`
(vazio = automático; as automáticas dividem igualmente o que sobra; `src/lib/exams/points.ts`). Os valores só são
salvos quando a soma fecha com o valor da prova. A nota de cada folha é a soma dos valores das questões de múltipla
escolha certas (anulada conta para todos), arredondada a uma casa decimal; é calculada na hora, como os acertos, então
mudar os valores recalcula as folhas já corrigidas. O CSV tem as colunas "Nota das objetivas" e "Valor das objetivas".

O relatório (`api/provas/[id]/relatorio`) é gerado como o PDF da prova, a partir de `imprimir/provas/[id]/relatorio`.
As questões seguem a ordem da montagem e as letras das alternativas são as do banco: a letra que o aluno marcou na
sua versão é convertida pela ordem das alternativas guardada na impressão. Desvio padrão populacional; as três
questões mais erradas excluem as anuladas, e um empate na 3ª posição inclui todas as empatadas.

### Recuperação de senha

O link de nova senha vale por 1 hora e só funciona uma vez; criar a senha encerra a conta em todos os aparelhos
e invalida os outros links da mesma conta. Há dois caminhos:

- **Por e-mail** (precisa de domínio próprio verificado no [Resend](https://resend.com)): com `RESEND_API_KEY`
  e `EMAIL_FROM` (ex.: `Fatorial <nao-responda@seudominio.com.br>`) no Vercel, "Esqueci minha senha" envia o
  link. A tela dá a mesma resposta exista ou não a conta, e cada conta recebe no máximo 3 e-mails a cada
  15 minutos. Sem domínio verificado, o Resend só entrega no e-mail do dono da conta do Resend.
- **Pelo administrador**: as contas listadas em `ADMIN_EMAILS` geram o link de um colega em **Minha conta** e o
  enviam por conta própria (WhatsApp, e-mail). Sem `RESEND_API_KEY`/`EMAIL_FROM`, "Esqueci minha senha" só
  orienta a pedir o link ao administrador.

Depois de mudar variáveis no Vercel, é preciso publicar de novo (*Redeploy*) para valerem.

## Limitações conhecidas

- Correção: por enquanto só por arquivo (a câmera ao vivo vem na parte 2). A taxa de acerto da leitura ainda não
  foi medida com folhas reais. Foto muito inclinada e sem QR legível pode não ser encontrada (o site avisa).
  Fotos HEIC do iPhone dependem do navegador conseguir abrir. Salvar exige internet.

- Imagens ficam no próprio Postgres (até 4 MB cada). Imagens removidas de uma questão continuam guardadas.
- A habilidade da BNCC é conferida só pelo formato do código (ex.: `EF09MA06`, `EM13MAT101`), não pela lista oficial.
- Não há confirmação de e-mail no cadastro. A recuperação de senha por e-mail depende do Resend com domínio
  próprio; sem ele, o administrador gera o link (e, se esquecer a própria senha, precisa de outro administrador).
- Qualquer pessoa com o endereço do site consegue criar uma conta.
- As versões são recalculadas a partir da prova atual: mudar questões ou alternativas depois de imprimir muda
  o gabarito em PDF. A folha de respostas já impressa continua ligada, pelo QR Code, ao gabarito da impressão.
- Cada pré-visualização ou PDF com um gabarito novo guarda um registro em `exam_print` (os antigos não são apagados).
- O relatório usa os valores atuais da prova. Folhas de uma impressão antiga, de antes de a prova mudar, entram com as
  questões que estavam nelas; letras que não dá para converter para a ordem do banco ficam fora da tabela de
  alternativas (o relatório avisa).
