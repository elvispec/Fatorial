import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintableAnswerKey, PrintableExam } from "@/components/exams/PrintableExam";
import { answerSheetPlacement } from "@/lib/exams/answer-sheet";
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, FONT_SIZES, isFontFamily } from "@/lib/exams/constants";
import { examVersions, getExam } from "@/lib/exams/data";
import { buildPrintSnapshot } from "@/lib/exams/print-snapshot";
import { ensureExamPrint } from "@/lib/exams/prints";
import { PRINT_FONTS } from "@/lib/pdf/fonts";
import { requireUser } from "@/lib/session";
import "@fontsource/arimo/400.css";
import "@fontsource/arimo/400-italic.css";
import "@fontsource/arimo/700.css";
import "@fontsource/arimo/700-italic.css";
import "@fontsource/tinos/400.css";
import "@fontsource/tinos/400-italic.css";
import "@fontsource/tinos/700.css";
import "@fontsource/tinos/700-italic.css";
import "./print.css";

export const metadata: Metadata = { title: "Impressão" };

/**
 * Página "crua" da prova, sem o menu do app. É a pré-visualização na tela e é a página
 * que o servidor abre num Chrome embutido para gerar o PDF.
 */
export default async function ImprimirProvaPage({ params, searchParams }: PageProps<"/imprimir/provas/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const e = await getExam(user.id, id);
  if (!e) notFound();
  const versions = examVersions(e);
  const isKey = sp.tipo === "gabarito";
  const isPdf = sp.pdf === "1";
  const fontFamily = PRINT_FONTS[isFontFamily(e.fontFamily) ? e.fontFamily : DEFAULT_FONT_FAMILY];
  const fontSize = (FONT_SIZES as readonly number[]).includes(e.fontSize) ? e.fontSize : DEFAULT_FONT_SIZE;

  // Com folha de respostas, o gabarito desta impressão fica guardado e o QR Code leva o código dele
  // (impressões com o mesmo gabarito reaproveitam o código).
  const sheet = answerSheetPlacement(e);
  const printCode = !isKey && sheet.at ? await ensureExamPrint(e.id, buildPrintSnapshot(versions)) : null;
  const duplex = !isKey && e.duplex;

  return (
    <div className="pe-root" data-duplex={duplex ? "1" : undefined} style={{ fontFamily, fontSize: `${fontSize}pt` }}>
      {!isPdf && (
        <p className="pe-toolbar">
          Pré-visualização {isKey ? "do gabarito" : `da prova (${versions.length === 1 ? "1 versão" : `${versions.length} versões`})`}. O PDF
          baixado tem este mesmo conteúdo, com numeração de páginas
          {duplex ? " e páginas em branco para a impressão frente e verso" : ""}.
        </p>
      )}
      {e.questions.length === 0 ? (
        <section className="pe-sheet" data-pdf-part="" data-footer="">
          A prova ainda não tem questões.
        </section>
      ) : isKey ? (
        <PrintableAnswerKey exam={e} versions={versions} />
      ) : (
        <PrintableExam exam={e} versions={versions} sheet={printCode && sheet.at ? { at: sheet.at, printCode } : null} />
      )}
    </div>
  );
}
