import { Fragment } from "react";
import { altLetter } from "@/lib/questions/constants";
import type { ExamQuestion, ExamWithQuestions, ExtraPage } from "@/lib/exams/data";
import type { ExamVersion } from "@/lib/exams/shuffle";
import { RichContent } from "@/lib/rich-text/render";
import { AnswerSheet } from "./AnswerSheet";

type Alt = ExamQuestion["alternatives"][number];
type Version = ExamVersion<ExamQuestion, Alt>;

/** Questões por linha da tabela do gabarito, para caber na largura da página. */
const KEY_COLUMNS = 20;
const chunk = <T,>(arr: T[], size: number) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, (i + 1) * size));

const fmtDate = (d: string | null) => (d ? d.split("-").reverse().join("/") : null);

function Header({ exam, version }: { exam: ExamWithQuestions; version: Version | null }) {
  if (exam.headerMode === "nenhum") return null;
  const full = exam.headerMode !== "titulo";
  const details = [
    exam.subject,
    exam.className && `Turma ${exam.className}`,
    fmtDate(exam.examDate),
    exam.durationMinutes && `Duração: ${exam.durationMinutes} min`,
  ].filter(Boolean);
  return (
    <header className={full ? "pe-header" : "pe-header pe-header-simple"}>
      <div className="pe-header-main">
        <div className="pe-title-row">
          <h1 className="pe-title">{exam.title}</h1>
          {version && <div className="pe-version">Versão {version.label}</div>}
        </div>
        {details.length > 0 && <p className="pe-details">{details.join(" · ")}</p>}
        {full && (
          <div className="pe-fields">
            <div className="pe-fields-row">
              <span className="pe-field">Nome:</span>
            </div>
            <div className="pe-fields-row">
              <span className="pe-field">Nº:</span>
              <span className="pe-field">Turma:</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function ExtraPages({ pages, breakBeforeFirst }: { pages: ExtraPage[]; breakBeforeFirst: boolean }) {
  return pages.map((p, i) => (
    <div key={p.id} className={i > 0 || breakBeforeFirst ? "pe-extra pe-page-break" : "pe-extra"}>
      <RichContent doc={p.content} className="pe-rich" />
    </div>
  ));
}

function Question({ item }: { item: Version["items"][number] }) {
  const q = item.question;
  return (
    <article className="pe-question">
      <div className="pe-statement">
        <span className="pe-number">{item.number}.</span>
        <RichContent doc={q.statement} className="pe-rich" />
      </div>
      {q.type === "multipla_escolha" ? (
        <ol className="pe-alternatives">
          {item.alternatives.map((a, i) => (
            <li key={a.id}>
              <span className="pe-letter">({altLetter(i)})</span>
              <RichContent doc={a.content} className="pe-rich" />
            </li>
          ))}
        </ol>
      ) : (
        <div className="pe-lines" aria-hidden>
          {Array.from({ length: q.answerLines ?? 0 }, (_, i) => (
            <div key={i} className="pe-line" />
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * Prova de cada versão. Cada parte (folha de respostas, caderno de questões) é uma ".pe-sheet" com
 * data-pdf-part: no PDF, cada parte é impressa separadamente, com o rodapé de data-footer (vazio = sem
 * rodapé) e, na impressão frente e verso, completada com uma página em branco quando termina em página ímpar.
 */
export function PrintableExam({
  exam,
  versions,
  sheet,
}: {
  exam: ExamWithQuestions;
  versions: Version[];
  /** Folha de respostas: onde fica e o código da impressão (vai no QR Code); null = sem folha. */
  sheet: { at: "inicio" | "fim"; printCode: string } | null;
}) {
  const hasStart = exam.startPages.length > 0;
  const bodyClass = ["pe-body", exam.columns === 2 && "pe-two-columns", hasStart && "pe-page-break"].filter(Boolean).join(" ");
  const showVersion = versions.length > 1;
  const sheetDetails = [exam.subject, exam.className && `Turma ${exam.className}`, fmtDate(exam.examDate)].filter(
    (d): d is string => !!d,
  );
  return (
    <>
      {versions.map((v) => {
        const answerSheet = sheet && (
          <section className="pe-sheet pe-as-sheet" data-pdf-part="" data-footer="">
            <AnswerSheet
              title={exam.title}
              details={sheetDetails}
              versionLabel={v.label}
              showVersion={showVersion}
              printCode={sheet.printCode}
              questions={v.items.map((it) => ({
                number: it.number,
                alternatives: it.question.type === "multipla_escolha" ? it.alternatives.length : null,
              }))}
            />
          </section>
        );
        return (
          <Fragment key={v.label}>
            {sheet?.at === "inicio" && answerSheet}
            <section className="pe-sheet" data-pdf-part="" data-footer={showVersion ? `${exam.title} · Versão ${v.label}` : exam.title}>
              <Header exam={exam} version={showVersion ? v : null} />
              {exam.instructions && <div className="pe-instructions">{exam.instructions}</div>}
              <ExtraPages pages={exam.startPages} breakBeforeFirst={false} />
              <div className={bodyClass}>
                {v.items.map((it) => (
                  <Question key={it.question.id} item={it} />
                ))}
              </div>
              <ExtraPages pages={exam.endPages} breakBeforeFirst />
            </section>
            {sheet?.at === "fim" && answerSheet}
          </Fragment>
        );
      })}
    </>
  );
}

export function PrintableAnswerKey({ exam, versions }: { exam: ExamWithQuestions; versions: Version[] }) {
  return (
    <section className="pe-sheet pe-key-sheet" data-pdf-part="" data-footer={`Gabarito · ${exam.title}`}>
      <header className="pe-key-header">
        <h1 className="pe-title">Gabarito · {exam.title}</h1>
        <p className="pe-details">
          {[exam.subject, exam.className && `Turma ${exam.className}`, fmtDate(exam.examDate)].filter(Boolean).join(" · ")}
          {" · "}
          {versions.length === 1 ? "1 versão" : `${versions.length} versões`} · Documento do professor
        </p>
      </header>
      {versions.map((v) => (
        <div key={v.label} className="pe-key-version">
          <h2 className="pe-key-title">{versions.length > 1 ? `Versão ${v.label}` : "Respostas"}</h2>
          {chunk(v.items, KEY_COLUMNS).map((items, c) => (
            <table key={c} className="pe-key-table">
              <tbody>
                <tr>
                  <th>Questão</th>
                  {items.map((it) => <td key={it.number}>{it.number}</td>)}
                </tr>
                <tr>
                  <th>Resposta</th>
                  {items.map((it) => (
                    <td key={it.number} className="pe-key-answer">{it.correctLetter ?? "disc."}</td>
                  ))}
                </tr>
                {versions.length > 1 && (
                  <tr className="pe-key-original">
                    <th>Nº original</th>
                    {items.map((it) => <td key={it.number}>{it.originalNumber}</td>)}
                  </tr>
                )}
              </tbody>
            </table>
          ))}
        </div>
      ))}
      <p className="pe-key-legend">
        “disc.” = questão discursiva (correção manual).{versions.length > 1 ? " “Nº original” é a posição da questão na lista da prova, para comparar versões." : ""}
      </p>
    </section>
  );
}
