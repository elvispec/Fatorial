import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { image } from "@/db/schema";
import { auth } from "@/lib/auth";

export async function GET(request: Request, ctx: RouteContext<"/api/imagens/[id]">) {
  const { id } = await ctx.params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("Não autorizado", { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Não encontrada", { status: 404 });

  const [row] = await db
    .select({ data: image.data, mimeType: image.mimeType })
    .from(image)
    .where(and(eq(image.id, id), eq(image.ownerId, session.user.id)))
    .limit(1);
  if (!row) return new Response("Não encontrada", { status: 404 });

  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mimeType,
      // A imagem nunca muda depois de enviada; o cache é só do navegador do professor.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
