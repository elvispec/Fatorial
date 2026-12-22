import "server-only";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { RESET_IDENTIFIER_PREFIX, RESET_PATH, RESET_TOKEN_SECONDS } from "./constants";

export type ResetTarget = { id: string; name: string; email: string };

/** Conta pelo e-mail (sem diferenciar maiúsculas). */
export async function findUserByEmail(email: string): Promise<ResetTarget | null> {
  const [row] = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(sql`lower(${user.email})`, email.trim().toLowerCase()))
    .limit(1);
  return row ?? null;
}

/**
 * Cria um link de nova senha igual ao do e-mail do Better Auth (mesma tabela, mesmo prefixo, uso
 * único): quem abrir o link cria a senha em /redefinir-senha, e a troca encerra as sessões da conta.
 */
export async function createResetLink(userId: string, origin: string): Promise<{ url: string; expiresAt: Date }> {
  const token = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_TOKEN_SECONDS * 1000);
  const ctx = await auth.$context;
  const created = await ctx.internalAdapter.createVerificationValue({
    identifier: `${RESET_IDENTIFIER_PREFIX}${token}`,
    value: userId,
    expiresAt,
  });
  if (!created) throw new Error("Não foi possível criar o link.");
  const url = new URL(RESET_PATH, origin);
  url.searchParams.set("token", token);
  return { url: url.href, expiresAt };
}

/** O link ainda vale? (existe, não expirou e não foi usado) */
export async function isResetTokenValid(token: string): Promise<boolean> {
  if (!token || token.length > 200) return false;
  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findVerificationValue(`${RESET_IDENTIFIER_PREFIX}${token}`);
  return !!found && new Date(found.expiresAt) > new Date();
}
