// src/lib/mail.ts
// Versand des fertigen Antrags. Ohne SMTP-Konfiguration läuft die App im Demo-Modus
// (Versand wird protokolliert, aber nicht ausgeführt).

import nodemailer from "nodemailer";

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

export async function sendApplicationMail(opts: {
  to: string;
  cc?: string;
  subject: string;
  text: string;
  pdf: Uint8Array;
  filename: string;
}): Promise<{ sent: boolean; info: string }> {
  if (!isMailConfigured()) {
    return { sent: false, info: "Demo-Modus: kein SMTP konfiguriert – Versand simuliert." };
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  const res = await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: opts.to,
    cc: opts.cc,
    subject: opts.subject,
    text: opts.text,
    attachments: [{ filename: opts.filename, content: Buffer.from(opts.pdf), contentType: "application/pdf" }],
  });
  return { sent: true, info: `Versendet (${res.messageId})` };
}
