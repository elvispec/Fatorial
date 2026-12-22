import { auth } from "@/lib/auth";
import { getExam } from "@/lib/exams/data";
import { fileSlug } from "@/lib/files";
import { renderPdf } from "@/lib/pdf/render";
import { hasReportSheets } from "@/lib/report/data";
import { classFilterParam, parseClassFilter } from "@/lib/results/filter";

// Gerar o PDF abre um Chrome: pode levar alguns segundos, mais na primeira vez.
export const maxDuration = 60;

/** Relatório da prova em PDF (?turma= como nos Resultados e no CSV). */
export async function GET(request: Request, ctx: RouteContext<"/api/provas/[id]/relatorio">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("Faça login novamente.", { status: 401 });
  const { id } = await ctx.params;
  const e = await getExam(session.user.id, id);
  if (!e) return new Response("Prova não encontrada.", { status: 404 });
  const filter = parseClassFilter(new URL(request.url).searchParams.get("turma"));
  if (!(await hasReportSheets(e.id, filter))) {
    return new Response("Ainda não há folhas corrigidas desta prova (com este filtro de turma).", { status: 404 });
  }

  const target = new URL(`/imprimir/provas/${e.id}/relatorio`, request.url);
  target.searchParams.set("pdf", "1");
  const param = classFilterParam(filter);
  if (param) target.searchParams.set("turma", param);

  try {
    const pdf = await renderPdf({ url: target.toString(), cookie: request.headers.get("cookie") ?? "" });
    const suffix = filter.kind === "todas" ? "" : `-${filter.name ? fileSlug(filter.name, "turma") : "sem-turma"}`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileSlug(e.title)}-relatorio${suffix}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Falha ao gerar o relatório em PDF", err);
    return new Response("Não foi possível gerar o relatório agora. Tente de novo em instantes.", { status: 500 });
  }
}
