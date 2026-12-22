import "server-only";
import { emailConfig } from "./config";
import type { EmailContent } from "./templates";

/** Envia um e-mail pela API do Resend. Lança erro se o envio não estiver configurado ou falhar. */
export async function sendEmail(to: string, content: EmailContent): Promise<void> {
  const config = emailConfig();
  if (!config) throw new Error("O envio de e-mails não está configurado (RESEND_API_KEY e EMAIL_FROM).");
  const res = await fetch(`${config.apiUrl}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, to: [to], subject: content.subject, html: content.html, text: content.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new Error(`O Resend recusou o e-mail (HTTP ${res.status}): ${detail}`);
  }
}
