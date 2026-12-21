import nodemailer, { Transporter } from 'nodemailer';
import { env, integrationStatus } from '../config/env';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType?: string;
    cid?: string;
  }>;
}

let smtpTransporter: Transporter | null = null;

const getSmtpTransporter = (): Transporter | null => {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return null;
  }
  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return smtpTransporter;
};

const parseEmailFrom = (rawFrom: string): { name: string; email: string } => {
  const cleaned = rawFrom
    .trim()
    .replace(/^["'](.*)["']$/, '$1')
    .trim();
  const match = /^(.*?)\s*<([^>]+)>$/.exec(cleaned);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, '').trim() || 'STORY ART',
      email: match[2].trim(),
    };
  }
  return { name: 'STORY ART', email: cleaned || 'concierge@storyart.gallery' };
};

export const wrapStoryArtEmail = (
  title: string,
  bodyHtml: string,
  cta?: { label: string; url: string }
): string => {
  return `
  <div style="background:#F8F4EC;padding:36px 16px;font-family:Georgia,serif;color:#675548;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E8D8C5;padding:36px;">
      <div style="text-align:center;border-bottom:1px solid #E8D8C5;padding-bottom:20px;margin-bottom:24px;">
        <div style="font-size:22px;letter-spacing:0.22em;font-weight:600;color:#675548;">STORY ART</div>
        <div style="font-size:11px;letter-spacing:0.16em;color:#D8A878;text-transform:uppercase;margin-top:4px;">Every Frame Tells a Story</div>
      </div>
      <h1 style="font-size:24px;font-weight:500;color:#675548;margin:0 0 16px 0;">${title}</h1>
      <div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.65;color:#675548;">
        ${bodyHtml}
      </div>
      ${
        cta
          ? `<div style="margin-top:28px;text-align:center;">
              <a href="${cta.url}" style="display:inline-block;background:#675548;color:#FFFFFF;text-decoration:none;padding:12px 28px;font-family:Arial,sans-serif;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;">${cta.label}</a>
            </div>`
          : ''
      }
      <div style="margin-top:32px;padding-top:20px;border-top:1px solid #E8D8C5;font-family:Arial,sans-serif;font-size:12px;color:#8D7B6E;text-align:center;">
        STORY ART Gallery &amp; Fine Framing Atelier &middot; Pan-India Insured Delivery
      </div>
    </div>
  </div>`;
};

const dispatchViaBrevoApi = async (payload: EmailPayload): Promise<{ status: 'sent' }> => {
  const sender = parseEmailFrom(env.emailFrom);
  const fileAttachments = payload.attachments?.filter((a) => !a.cid) ?? [];
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'api-key': env.brevoApiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: payload.to }],
      subject: payload.subject,
      htmlContent: payload.html,
      ...(payload.text ? { textContent: payload.text } : {}),
      ...(fileAttachments.length
        ? {
            attachment: fileAttachments.map((attachment) => ({
              name: attachment.filename,
              content: attachment.content.toString('base64'),
            })),
          }
        : {}),
    }),
  });
  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Brevo API error ${response.status}: ${errBody}`);
  }
  return { status: 'sent' };
};

const dispatchViaResendApi = async (payload: EmailPayload): Promise<{ status: 'sent' }> => {
  const fileAttachments = payload.attachments?.filter((a) => !a.cid) ?? [];
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [payload.to],
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      ...(fileAttachments.length
        ? {
            attachments: fileAttachments.map((attachment) => ({
              filename: attachment.filename,
              content: attachment.content.toString('base64'),
              content_type: attachment.contentType,
            })),
          }
        : {}),
    }),
  });
  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Resend API error ${response.status}: ${errBody}`);
  }
  return { status: 'sent' };
};

const dispatchViaSmtp = async (
  transporter: Transporter,
  payload: EmailPayload
): Promise<{ status: 'sent' }> => {
  const mailAttachments = payload.attachments?.map((attachment) => ({
    filename: attachment.filename,
    content: attachment.content,
    contentType: attachment.contentType,
    ...(attachment.cid ? { cid: attachment.cid } : {}),
  }));

  await transporter.sendMail({
    from: env.emailFrom,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
    attachments: mailAttachments,
  });
  return { status: 'sent' };
};

export const sendEmail = async (
  payload: EmailPayload
): Promise<{ status: 'sent' | 'skipped' | 'failed'; reason?: string }> => {
  if (!integrationStatus.emailConfigured) {
    if (!env.isTest) {
      console.info(
        `[Email:PendingConfig] Email provider not configured. Would send "${payload.subject}" to ${payload.to}`
      );
    }
    return { status: 'skipped', reason: 'Email provider pending configuration' };
  }

  try {
    const transporter = getSmtpTransporter();

    if (env.emailProvider === 'smtp' && transporter) {
      return await dispatchViaSmtp(transporter, payload);
    }

    if (env.emailProvider === 'brevo' && env.brevoApiKey) {
      return await dispatchViaBrevoApi(payload);
    }

    if (env.emailProvider === 'resend' && env.resendApiKey) {
      return await dispatchViaResendApi(payload);
    }

    if (transporter) {
      return await dispatchViaSmtp(transporter, payload);
    }

    if (env.brevoApiKey) {
      return await dispatchViaBrevoApi(payload);
    }

    if (env.resendApiKey) {
      return await dispatchViaResendApi(payload);
    }

    return { status: 'skipped', reason: 'SMTP credentials incomplete' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown email error';
    if (/ETIMEDOUT|ECONNREFUSED|ENETUNREACH/i.test(msg)) {
      console.error(
        `[Email] SMTP connection failed (host=${env.smtpHost}, port=${env.smtpPort}):`,
        msg
      );
    } else {
      console.error('[Email] Delivery error:', err);
    }
    return { status: 'failed', reason: msg };
  }
};
