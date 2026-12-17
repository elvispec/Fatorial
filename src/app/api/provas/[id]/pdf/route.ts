import { auth } from "@/lib/auth";
import { examVersions, getExam } from "@/lib/exams/data";
import { renderPdf } from "@/lib/pdf/render";

// Gerar o PDF abre um Chrome: pode levar alguns segundos, mais na primeira vez.
export const maxDuration = 60;

function fileSlug(s: string) {
  return (
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 60) || "prova"
  );
}

export async function GET(request: Request, ctx: RouteContext<"/api/provas/[id]/pdf">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("Faça login novamente.", { status: 401 });
  const { id } = await ctx.params;
  const e = await getExam(session.user.id, id);
  if (!e) return new Response("Prova não encontrada.", { status: 404 });
  if (e.questions.length === 0) return new Response("A prova ainda não tem questões.", { status: 400 });

  const isKey = new URL(request.url).searchParams.get("tipo") === "gabarito";
  const target = new URL(`/imprimir/provas/${e.id}`, request.url);
  target.searchParams.set("pdf", "1");
  if (isKey) target.searchParams.set("tipo", "gabarito");

  try {
    const pdf = await renderPdf({
      url: target.toString(),
      cookie: request.headers.get("cookie") ?? "",
      footerLabels: isKey
        ? [`Gabarito · ${e.title}`]
        : examVersions(e).map((v) => (e.versionCount > 1 ? `${e.title} · Versão ${v.label}` : e.title)),
    });
    const name = `${fileSlug(e.title)}${isKey ? "-gabarito" : ""}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Falha ao gerar PDF", err);
    return new Response("Não foi possível gerar o PDF agora. Tente de novo em instantes.", { status: 500 });
  }
}
