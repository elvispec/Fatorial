import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExamReportView } from "@/components/report/ExamReportView";
import { buildExamReport } from "@/lib/report/data";
import { parseClassFilter } from "@/lib/results/filter";
import { requireUser } from "@/lib/session";
import "@fontsource/arimo/400.css";
import "@fontsource/arimo/700.css";
import "./report.css";

export const metadata: Metadata = { title: "Relatório da prova" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Relatório da prova, sem o menu do app: é a página que o servidor abre num Chrome embutido para
 * gerar o PDF (como a prova), e também dá para ver na tela.
 */
export default async function RelatorioPage({ params, searchParams }: PageProps<"/imprimir/provas/[id]/relatorio">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const filter = parseClassFilter(one(sp.turma));
  const report = await buildExamReport(user.id, id, filter);
  if (!report) notFound();
  const isPdf = one(sp.pdf) === "1";
  const footer = `Relatório · ${report.exam.title}${report.filtered ? ` · ${report.filterLabel}` : ""}`;

  return (
    <div className="rp-root">
      {!isPdf && <p className="rp-toolbar">Pré-visualização do relatório. O PDF tem este mesmo conteúdo, com numeração de páginas.</p>}
      <section className="rp-sheet" data-pdf-part="" data-footer={footer}>
        {report.sheets.length === 0 ? (
          <p>Nenhuma folha corrigida {report.filtered ? `de ${report.filterLabel}` : "nesta prova"} ainda.</p>
        ) : (
          <ExamReportView report={report} teacher={user.name} generatedAt={new Date()} />
        )}
      </section>
    </div>
  );
}
