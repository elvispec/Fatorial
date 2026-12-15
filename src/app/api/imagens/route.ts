import { NextResponse } from "next/server";
import { db } from "@/db";
import { image } from "@/db/schema";
import { auth } from "@/lib/auth";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Confere o tipo pelos primeiros bytes do arquivo, sem confiar no que o navegador declara. */
function sniff(buf: Buffer): string | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 6 && (buf.subarray(0, 6).toString("ascii") === "GIF87a" || buf.subarray(0, 6).toString("ascii") === "GIF89a"))
    return "image/gif";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return "image/webp";
  return null;
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Faça login novamente." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Nenhum arquivo enviado." }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES)
    return NextResponse.json({ error: "A imagem passa de 4 MB. Reduza o tamanho e tente de novo." }, { status: 413 });

  const buf = Buffer.from(await file.arrayBuffer());
  const mimeType = sniff(buf);
  if (!mimeType) return NextResponse.json({ error: "Use PNG, JPG, GIF ou WebP." }, { status: 415 });

  const [row] = await db
    .insert(image)
    .values({ ownerId: session.user.id, mimeType, size: buf.length, data: buf })
    .returning({ id: image.id });

  return NextResponse.json({ src: `/api/imagens/${row.id}` });
}
