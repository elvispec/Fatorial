import "server-only";
import { randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { examPrint } from "@/db/schema";
import { SHEET_LAYOUT_VERSION } from "@/lib/answer-sheet/layout";
import { snapshotHash, type PrintSnapshot } from "./print-snapshot";

/** Base 32 de Crockford: sem I, L, O e U, para não confundir na leitura humana. */
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const newPrintCode = () => Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");

/**
 * Devolve o código da impressão com este gabarito, criando o registro na primeira vez.
 * A pré-visualização e o PDF chamam com o mesmo gabarito e recebem o mesmo código.
 */
export async function ensureExamPrint(examId: string, snapshot: PrintSnapshot): Promise<string> {
  const keyHash = snapshotHash(snapshot, SHEET_LAYOUT_VERSION);
  const find = async () => {
    const [row] = await db
      .select({ code: examPrint.code })
      .from(examPrint)
      .where(and(eq(examPrint.examId, examId), eq(examPrint.keyHash, keyHash)));
    return row?.code ?? null;
  };
  const existing = await find();
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt++) {
    const inserted = await db
      .insert(examPrint)
      .values({ examId, code: newPrintCode(), keyHash, layoutVersion: SHEET_LAYOUT_VERSION, snapshot })
      .onConflictDoNothing()
      .returning({ code: examPrint.code });
    if (inserted.length) return inserted[0].code;
    // Outra requisição pode ter criado o mesmo registro agora; senão, o código sorteado já existia.
    const again = await find();
    if (again) return again;
  }
  throw new Error("Não foi possível gerar o código da impressão.");
}

