import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintableAnswerKey, PrintableExam } from "@/components/exams/PrintableExam";
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, FONT_SIZES, isFontFamily } from "@/lib/exams/constants";
import { examVersions, getExam } from "@/lib/exams/data";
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

  return (
    <div className="pe-root" style={{ fontFamily, fontSize: `${fontSize}pt` }}>
      {!isPdf && (
        <p className="pe-toolbar">
          Pré-visualização {isKey ? "do gabarito" : `da prova (${versions.length === 1 ? "1 versão" : `${versions.length} versões`})`}. O PDF
          baixado tem este mesmo conteúdo, com numeração de páginas.
        </p>
      )}
      {e.questions.length === 0 ? (
        <section className="pe-sheet">A prova ainda não tem questões.</section>
      ) : isKey ? (
        <PrintableAnswerKey exam={e} versions={versions} />
      ) : (
        <PrintableExam exam={e} versions={versions} />
      )}
    </div>
  );
}
