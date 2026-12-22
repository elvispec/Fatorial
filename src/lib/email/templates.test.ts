import assert from "node:assert/strict";
import { test } from "node:test";
import { emailConfig } from "./config";
import { resetPasswordEmail } from "./templates";

test("e-mail de nova senha: link, validade, primeiro nome e aviso", () => {
  const url = "https://fatorial.exemplo/api/auth/reset-password/abc?callbackURL=%2Fredefinir-senha";
  const mail = resetPasswordEmail({ name: "Ana Maria Souza", url, minutes: 60 });
  assert.equal(mail.subject, "Fatorial: crie uma nova senha");
  for (const body of [mail.text, mail.html]) {
    assert.match(body, /Olá, Ana\./);
    assert.match(body, /em até 1 hora/);
    assert.match(body, /Se não foi você, ignore este e-mail/);
  }
  assert.ok(mail.text.includes(url));
  assert.ok(mail.html.includes(`href="${url}"`), "o link vai inteiro no botão (sem &amp; nesta URL)");
  assert.equal(resetPasswordEmail({ name: "", url, minutes: 30 }).text.split("\n")[0], "Olá, professor(a).");
  assert.match(resetPasswordEmail({ name: "Bia", url, minutes: 30 }).text, /em até 30 minutos/);
  assert.match(resetPasswordEmail({ name: "Bia", url, minutes: 120 }).text, /em até 2 horas/);
});

test("o nome e o link são escapados no HTML", () => {
  const mail = resetPasswordEmail({ name: "<b>Zé</b>", url: 'https://x.y/r?a=1&b="2"', minutes: 60 });
  assert.ok(!mail.html.includes("<b>Zé</b>"));
  assert.ok(mail.html.includes("&lt;b&gt;Zé&lt;/b&gt;"));
  assert.ok(mail.html.includes('href="https://x.y/r?a=1&amp;b=&quot;2&quot;"'));
});

test("o envio só liga com a chave e o remetente", () => {
  assert.equal(emailConfig({}), null);
  assert.equal(emailConfig({ RESEND_API_KEY: "re_1" }), null);
  assert.equal(emailConfig({ EMAIL_FROM: "Fatorial <a@b.c>" }), null);
  assert.deepEqual(emailConfig({ RESEND_API_KEY: " re_1 ", EMAIL_FROM: "Fatorial <a@b.c>" }), {
    apiKey: "re_1",
    from: "Fatorial <a@b.c>",
    apiUrl: "https://api.resend.com",
  });
  assert.equal(emailConfig({ RESEND_API_KEY: "re_1", EMAIL_FROM: "a@b.c", RESEND_API_URL: "http://127.0.0.1:9/" })?.apiUrl, "http://127.0.0.1:9");
});
