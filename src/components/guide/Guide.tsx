import Link from "next/link";
import type { ReactNode } from "react";
import {
  CallNumberArt,
  CorrectArt,
  MarkingArt,
  PhotoArt,
  PrintArt,
  QuestionArt,
  ResultsArt,
  StepIcon,
  VersionsArt,
} from "./illustrations";

type Step = {
  n: 1 | 2 | 3 | 4 | 5;
  title: string;
  /** Resumo curto que aparece no fluxograma. */
  short: string;
  tab: { href: string; label: string };
  Art: (props: { className?: string }) => ReactNode;
  items: ReactNode[];
};

const STEPS: Step[] = [
  {
    n: 1,
    title: "Criar questões",
    short: "Monte o seu banco",
    tab: { href: "/questoes", label: "Banco de questões" },
    Art: QuestionArt,
    items: [
      <>Em <strong>Banco de questões</strong>, toque em <strong>+ Nova questão</strong>.</>,
      <>
        Escolha <strong>múltipla escolha</strong> (de 2 a 6 alternativas; marque a correta no círculo à esquerda) ou{" "}
        <strong>discursiva</strong> (a resposta esperada é opcional e fica visível só para você).
      </>,
      <>Escreva com texto, <strong>fórmulas</strong> (aparecem enquanto você digita, em LaTeX) e <strong>imagens</strong>.</>,
      <>Classifique por disciplina, assunto, série, dificuldade, habilidades da BNCC e etiquetas: isso ajuda a achar a questão depois.</>,
      <>Ao abrir uma questão, <strong>+ Adicionar nova questão</strong> cria outra com a mesma classificação.</>,
      <>O banco é privado: só você vê as suas questões.</>,
    ],
  },
  {
    n: 2,
    title: "Montar a prova",
    short: "Questões, versões e layout",
    tab: { href: "/provas", label: "Provas" },
    Art: VersionsArt,
    items: [
      <>
        Em <strong>Provas</strong>, toque em <strong>+ Nova prova</strong> e depois em <strong>Adicionar questões do banco</strong>{" "}
        (até 90 por prova).
      </>,
      <>
        Em <strong>Dados e configuração</strong>: número de versões (até 20), embaralhar questões e alternativas, uma ou duas
        colunas, fonte e tamanho, cabeçalho, onde fica a folha de respostas e impressão frente e verso.
      </>,
      <>Alternativas com <strong>posição fixa</strong> (por exemplo, “todas as anteriores”) não mudam de lugar.</>,
      <><strong>Páginas extras</strong> servem para capa, instruções ou folha de rascunho, no início ou no fim.</>,
      <>
        Em <strong>Valores e nota</strong>, defina quanto a prova vale (padrão 10) e, se quiser, o valor de cada questão. Questão
        sem valor é automática: as automáticas dividem igualmente o que sobra. As discursivas também recebem valor, mas são
        corrigidas à mão.
      </>,
      <>
        <strong>Pré-visualizar</strong> mostra a prova antes de baixar; <strong>Sortear de novo</strong> refaz o embaralhamento
        (e muda o gabarito).
      </>,
      <>
        Para reaproveitar uma prova, use <strong>Duplicar</strong> (na página da prova ou na lista de Provas): a cópia leva as
        questões, os valores, as páginas extras e a configuração, com a data em branco e um sorteio novo das versões.
      </>,
      <>
        As provas usam as questões do banco: editar uma questão muda todas as provas que a usam. Para mudar só em uma prova, use{" "}
        <strong>Editar só nesta prova</strong>, que cria uma cópia da questão para ela.
      </>,
    ],
  },
  {
    n: 3,
    title: "Imprimir e aplicar",
    short: "PDF com folha de respostas",
    tab: { href: "/provas", label: "Provas" },
    Art: PrintArt,
    items: [
      <>
        Na página da prova, em <strong>Gerar arquivos</strong>, baixe o <strong>PDF da prova</strong> (todas as versões num
        arquivo só) e o <strong>gabarito</strong>.
      </>,
      <>Cada versão sai com a sua <strong>folha de respostas</strong>, com um QR Code que identifica a prova e a versão.</>,
      <>Com <strong>frente e verso</strong> marcado, o verso da folha de respostas fica em branco e cada versão começa numa folha nova.</>,
      <>O aluno escreve o nome e a turma, marca o <strong>nº da chamada</strong> e preenche as bolinhas com caneta azul ou preta.</>,
    ],
  },
  {
    n: 4,
    title: "Corrigir provas",
    short: "Fotos ou PDF das folhas",
    tab: { href: "/corrigir", label: "Corrigir provas" },
    Art: CorrectArt,
    items: [
      <>
        Em <strong>Corrigir provas</strong>, escreva a <strong>turma</strong> (opcional; use quando a mesma prova for aplicada em
        mais de uma turma) e toque em <strong>Enviar arquivo</strong>.
      </>,
      <>
        Envie o <strong>PDF da copiadora</strong> (todas as folhas num arquivo) ou <strong>fotos</strong>, uma folha por foto. No
        celular, dá para fotografar na hora.
      </>,
      <>A leitura acontece no próprio aparelho: o site lê o QR Code, o nº da chamada e as respostas. As imagens não são guardadas.</>,
      <>Abra as folhas com aviso, confira o que foi lido e toque em <strong>Salvar</strong>.</>,
      <>
        QR Code ilegível? Digite o código e a versão impressos embaixo dele. Folha já corrigida? Escolha{" "}
        <strong>Substituir</strong> ou <strong>Manter a anterior</strong>.
      </>,
    ],
  },
  {
    n: 5,
    title: "Ver resultados",
    short: "Notas, planilha e relatório",
    tab: { href: "/resultados", label: "Resultados" },
    Art: ResultsArt,
    items: [
      <>
        A aba <strong>Resultados</strong> reúne todas as provas corrigidas, com média, nota, turmas e a lista de alunos; dá para
        filtrar por turma.
      </>,
      <>
        Na página de cada prova, a seção <strong>Resultados</strong> mostra a resposta de cada aluno em cada questão, e{" "}
        <strong>Baixar CSV</strong> gera a planilha (abre no Excel e no Google Planilhas).
      </>,
      <>
        Errou o gabarito? Em <strong>Ajustar gabarito depois de imprimir</strong>, troque a letra certa ou anule a questão
        (anulada conta como acerto para todos). As notas são recalculadas na hora, e dá para desfazer.
      </>,
      <>
        <strong>Relatório (PDF)</strong>, nos Resultados e na página da prova, resume a prova (da turma escolhida ou de todas):
        nota mínima, máxima, amplitude, média e desvio padrão, o acerto de cada questão, quanto cada alternativa foi escolhida e
        as habilidades da BNCC das três questões mais erradas.
      </>,
      <>
        No relatório, as questões seguem a ordem da montagem da prova e as letras das alternativas são as do banco (as versões
        embaralham as alternativas). No fim, uma tabela mostra o número de cada questão em cada versão.
      </>,
      <>
        Só as questões de múltipla escolha entram nos acertos e na nota calculada pelo site (a nota das objetivas); as
        discursivas são corrigidas à mão.
      </>,
    ],
  },
];

/** Quem não entrou vai para o login e volta para a aba depois. */
const tabHref = (href: string, loggedIn: boolean) => (loggedIn ? href : `/entrar?voltar=${encodeURIComponent(href)}`);

export function Guide({ loggedIn }: { loggedIn: boolean }) {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight">Como utilizar o Fatorial</h1>
        <p className="max-w-2xl text-slate-600">
          Do banco de questões às notas, em cinco etapas. Toque numa etapa do fluxograma para ver os detalhes.
        </p>
        {!loggedIn && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            Para começar, crie a sua conta ou entre:
            <Link href="/cadastrar" className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700">
              Criar conta
            </Link>
            <Link href="/entrar" className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50">
              Entrar
            </Link>
          </p>
        )}
      </section>

      <nav aria-label="Fluxograma">
        <ol className="flex flex-col items-stretch gap-1 md:flex-row md:items-stretch md:gap-0">
          {STEPS.map((s, i) => (
            <li key={s.n} className="flex flex-col items-stretch md:flex-1 md:flex-row md:items-center">
              <a
                href={`#etapa-${s.n}`}
                className="flex flex-1 items-center gap-3 rounded-xl border border-indigo-200 bg-white p-3 shadow-sm hover:border-indigo-400 hover:bg-indigo-50 md:flex-col md:gap-2 md:text-center"
                data-testid="etapa-fluxo"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                  <StepIcon step={s.n} className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-indigo-500">Etapa {s.n}</span>
                  <span className="block font-semibold text-slate-900">{s.title}</span>
                  <span className="block text-xs text-slate-500">{s.short}</span>
                </span>
              </a>
              {i < STEPS.length - 1 && (
                <span aria-hidden className="flex justify-center py-0.5 text-xl leading-none text-indigo-400 md:px-1 md:py-0">
                  <span className="md:hidden">↓</span>
                  <span className="hidden md:inline">→</span>
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="space-y-8">
        {STEPS.map((s) => (
          <section key={s.n} id={`etapa-${s.n}`} className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="grid gap-5 md:grid-cols-[14rem_1fr] md:items-start">
              <s.Art className="mx-auto w-full max-w-[16rem] rounded-lg bg-indigo-50/60 p-2" />
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-sm text-white">{s.n}</span>
                  {s.title}
                </h2>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {s.items.map((item, k) => (
                    <li key={k} className="flex gap-2">
                      <span aria-hidden className="mt-0.5 text-indigo-500">▸</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={tabHref(s.tab.href, loggedIn)}
                  className="inline-block rounded-md border border-indigo-300 px-3 py-1.5 text-sm font-medium text-indigo-800 hover:bg-indigo-50"
                >
                  Ir para {s.tab.label} →
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="space-y-4" id="dicas">
        <h2 className="text-lg font-semibold">Dicas para a correção dar certo</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold">✏️ Como o aluno marca</h3>
            <MarkingArt className="w-full max-w-[14rem]" />
            <p className="text-sm text-slate-700">
              Preencher toda a bolinha, com caneta azul ou preta. Duas marcas na mesma questão ou questão em branco contam como
              errada (a regra está impressa na folha).
            </p>
          </div>
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold">🔢 Nº da chamada</h3>
            <CallNumberArt className="w-full" />
            <p className="text-sm text-slate-700">
              Marcar a dezena e a unidade. De 1 a 9, a dezena é 0: o nº 7 é dezena 0 e unidade 7. É pelo número (e pela turma)
              que o resultado fica com o aluno certo.
            </p>
          </div>
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold">📷 Foto boa</h3>
            <div className="flex gap-3">
              <PhotoArt className="w-20 shrink-0" />
              <ul className="space-y-1 text-sm text-slate-700">
                <li>✔ A folha inteira na tela, com os quatro quadrados pretos dos cantos.</li>
                <li>✔ Folha reta e plana, sem dobras.</li>
                <li>✔ Boa luz, sem sombra forte sobre as bolinhas.</li>
                <li>✔ QR Code nítido (se ele falhar, dá para digitar o código).</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
