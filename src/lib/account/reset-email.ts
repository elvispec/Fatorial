import "server-only";
import { emailConfig } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import { resetPasswordEmail } from "@/lib/email/templates";
import { RESET_EMAILS_PER_WINDOW, RESET_TOKEN_SECONDS, RESET_WINDOW_MINUTES } from "./constants";
import { countRecentResetLinks } from "./reset-store";

/**
 * Chamada pelo Better Auth quando alguém pede um link em "Esqueci minha senha" e o e-mail tem
 * conta (o link já foi criado no banco). A tela mostra a mesma resposta em todos os casos, para
 * não revelar quem tem conta; por isso os erros daqui vão só para o log do Vercel.
 */
export async function sendResetPasswordEmail({ user, url }: { user: { id: string; name: string; email: string }; url: string }) {
  try {
    if (!emailConfig()) return; // a página nem oferece o envio sem o Resend configurado
    const since = new Date(Date.now() - RESET_WINDOW_MINUTES * 60_000);
    // A contagem já inclui o link deste pedido.
    if ((await countRecentResetLinks(user.id, since)) > RESET_EMAILS_PER_WINDOW) {
      console.warn(`Nova senha: e-mail não enviado (mais de ${RESET_EMAILS_PER_WINDOW} pedidos em ${RESET_WINDOW_MINUTES} min para a mesma conta).`);
      return;
    }
    await sendEmail(user.email, resetPasswordEmail({ name: user.name, url, minutes: RESET_TOKEN_SECONDS / 60 }));
  } catch (err) {
    console.error("Nova senha: falha ao enviar o e-mail.", err);
  }
}
