import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { RESET_TOKEN_SECONDS } from "@/lib/account/constants";
import { sendResetPasswordEmail } from "@/lib/account/reset-email";
import { deleteResetLinks } from "@/lib/account/reset-store";
import { emailConfig } from "@/lib/email/config";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // "Esqueci minha senha" por e-mail: só existe com o Resend configurado (RESEND_API_KEY e
    // EMAIL_FROM). Sem ele, o administrador gera o link em "Minha conta".
    sendResetPassword: emailConfig() ? sendResetPasswordEmail : undefined,
    // Link (do e-mail ou do administrador) válido por 1 hora e de uso único.
    resetPasswordTokenExpiresIn: RESET_TOKEN_SECONDS,
    // Quem cria uma nova senha pelo link sai de todos os aparelhos onde a conta estava aberta.
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => {
      await deleteResetLinks(user.id);
    },
  },
  // nextCookies deve ser o último plugin: permite que Server Actions gravem cookies.
  plugins: [nextCookies()],
});
