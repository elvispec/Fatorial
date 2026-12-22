/** Textos dos e-mails (HTML simples e texto puro, para qualquer programa de e-mail). */

export type EmailContent = { subject: string; html: string; text: string };

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** E-mail com o link para criar uma nova senha. `minutes`: validade do link. */
export function resetPasswordEmail({ name, url, minutes }: { name: string; url: string; minutes: number }): EmailContent {
  const first = name.trim().split(/\s+/)[0] || "professor(a)";
  const validity = minutes % 60 === 0 ? `${minutes / 60} ${minutes === 60 ? "hora" : "horas"}` : `${minutes} minutos`;
  const subject = "Fatorial: crie uma nova senha";
  const text = [
    `Olá, ${first}.`,
    "",
    "Recebemos um pedido para criar uma nova senha na sua conta do Fatorial.",
    `Use o link abaixo em até ${validity}. Ele só funciona uma vez.`,
    "",
    url,
    "",
    "Se não foi você, ignore este e-mail: a sua senha continua a mesma.",
  ].join("\n");
  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
      <p style="margin:0 0 16px;font-size:22px;font-weight:bold;color:#4338ca">Fatorial</p>
      <p style="margin:0 0 12px">Olá, ${escapeHtml(first)}.</p>
      <p style="margin:0 0 12px">Recebemos um pedido para criar uma nova senha na sua conta do Fatorial.</p>
      <p style="margin:0 0 20px">Use o botão abaixo em até ${validity}. Ele só funciona uma vez.</p>
      <p style="margin:0 0 20px">
        <a href="${escapeHtml(url)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:bold">Criar nova senha</a>
      </p>
      <p style="margin:0 0 12px;font-size:13px;color:#475569">Se o botão não abrir, copie este endereço no navegador:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>
      <p style="margin:0;font-size:13px;color:#475569">Se não foi você, ignore este e-mail: a sua senha continua a mesma.</p>
    </div>
  </body>
</html>`;
  return { subject, html, text };
}
