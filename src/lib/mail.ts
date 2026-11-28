// src/lib/mail.ts
// Echter E-Mail-Versand über Resend API (RESEND_API_KEY) oder SMTP (SMTP_HOST).
// Ist kein Anbieter konfiguriert, wird kein Versand vorgetäuscht, sondern sent=false gemeldet.

import nodemailer from "nodemailer";

function getResendKey(): string {
  return (process.env.RESEND_API_KEY ?? "").trim();
}

function getMailFrom(): string | undefined {
  const from = (process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();
  if (from) return from;
  if (getResendKey()) return "Vereins-Zuschuss <onboarding@resend.dev>";
  return undefined;
}

export function isMailConfigured(): boolean {
  if (getResendKey()) return true;
  return Boolean(process.env.SMTP_HOST?.trim() && getMailFrom());
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textToSimpleHtml(text: string): string {
  const escaped = escapeHtml(text);
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#2563eb;text-decoration:underline;">$1</a>'
  );
  return `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.5;color:#0f172a;white-space:pre-line;">${linked}</div>`;
}

async function sendMailMessage(opts: {
  to: string;
  cc?: string;
  subject: string;
  text: string;
  attachments?: Array<{ filename: string; content: Uint8Array; contentType: string }>;
}): Promise<{ sent: boolean; info: string }> {
  const resendKey = getResendKey();
  const from = getMailFrom();

  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [opts.to],
        ...(opts.cc ? { cc: [opts.cc] } : {}),
        subject: opts.subject,
        text: opts.text,
        html: textToSimpleHtml(opts.text),
        ...(opts.attachments?.length
          ? {
              attachments: opts.attachments.map((a) => ({
                filename: a.filename,
                content: Buffer.from(a.content).toString("base64"),
              })),
            }
          : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      throw new Error(body.message || `Resend HTTP ${res.status}`);
    }
    return { sent: true, info: `E-Mail an ${opts.to} versendet (${body.id ?? "ok"})` };
  }

  if (process.env.SMTP_HOST?.trim() && from) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    const res = await transporter.sendMail({
      from,
      to: opts.to,
      cc: opts.cc,
      subject: opts.subject,
      text: opts.text,
      html: textToSimpleHtml(opts.text),
      attachments: opts.attachments?.map((a) => ({
        filename: a.filename,
        content: Buffer.from(a.content),
        contentType: a.contentType,
      })),
    });
    return { sent: true, info: `E-Mail an ${opts.to} versendet (${res.messageId})` };
  }

  return {
    sent: false,
    info: "Kein E-Mail-Versand konfiguriert (RESEND_API_KEY in .env eintragen).",
  };
}

export async function sendApplicationMail(opts: {
  to: string;
  cc?: string;
  subject: string;
  text: string;
  pdf: Uint8Array;
  filename: string;
}): Promise<{ sent: boolean; info: string }> {
  return sendMailMessage({
    to: opts.to,
    cc: opts.cc,
    subject: opts.subject,
    text: opts.text,
    attachments: [{ filename: opts.filename, content: opts.pdf, contentType: "application/pdf" }],
  });
}

export async function sendSignatureLinkMail(opts: {
  to: string;
  participantName: string;
  eventTitle: string;
  clubName: string;
  dateRange: string;
  signUrl: string;
}): Promise<{ sent: boolean; info: string }> {
  return sendMailMessage({
    to: opts.to,
    subject: `Unterschrift für „${opts.eventTitle}“ (${opts.clubName})`,
    text: [
      `Hallo ${opts.participantName},`,
      "",
      `bitte bestätige deine Teilnahme an der Maßnahme „${opts.eventTitle}“ (${opts.dateRange}) mit deiner elektronischen Unterschrift:`,
      "",
      opts.signUrl,
      "",
      "Hinweis: Dieser Link ist ein Einmal-Link und wird nach deiner Unterschrift automatisch ungültig.",
      "",
      "Viele Grüße",
      opts.clubName,
    ].join("\n"),
  });
}

export async function sendConsentRequestMail(opts: {
  to: string;
  childName: string;
  clubName: string;
  consentUrl: string;
}): Promise<{ sent: boolean; info: string }> {
  return sendMailMessage({
    to: opts.to,
    subject: `DSGVO-Einwilligung für ${opts.childName} (${opts.clubName})`,
    text: [
      "Sehr geehrte Erziehungsberechtigte,",
      "",
      `für die Teilnahme von ${opts.childName} an Vereinsmaßnahmen und die Beantragung öffentlicher Zuschüsse benötigen wir gemäß Art. 8 DSGVO noch Ihre Einwilligungserklärung.`,
      "",
      "Sie können die Einwilligung hier direkt online abgeben:",
      opts.consentUrl,
      "",
      "Hinweis: Dieser Link ist ein Einmal-Link und wird nach dem Absenden automatisch ungültig.",
      "",
      "Vielen Dank und viele Grüße",
      opts.clubName,
    ].join("\n"),
  });
}
