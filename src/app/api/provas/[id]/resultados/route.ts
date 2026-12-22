import { auth } from "@/lib/auth";
import { getExam } from "@/lib/exams/data";
import { fileSlug } from "@/lib/files";
import { resultsCsv } from "@/lib/results/csv";
import { listExamResults } from "@/lib/results/data";
import { matchesClass, parseClassFilter } from "@/lib/results/filter";

/**
 * Baixa os resultados da prova em CSV (UTF-8 com BOM, para o Excel acertar os acentos).
 * `?turma=` (formato de lib/results/filter) baixa só uma turma.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/provas/[id]/resultados">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("Faça login novamente.", { status: 401 });
  const { id } = await ctx.params;
  const e = await getExam(session.user.id, id);
  if (!e) return new Response("Prova não encontrada.", { status: 404 });
  const filter = parseClassFilter(new URL(request.url).searchParams.get("turma"));
  const rows = (await listExamResults(e)).filter((r) => matchesClass(filter, r.className));
  const suffix = filter.kind === "turma" ? `-${filter.name ? fileSlug(filter.name, "turma") : "sem-turma"}` : "";
  return new Response(`\uFEFF${resultsCsv(rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileSlug(e.title)}-resultados${suffix}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
