import crypto from 'crypto';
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
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      connectionTimeout: 4_500,
      greetingTimeout: 4_500,
      socketTimeout: 10_000,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return smtpTransporter;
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

const dispatchViaSmtpTransport = async (
  payload: EmailPayload
): Promise<{ status: 'sent' }> => {
  const signingKey = env.smtpRelaySecret || env.smtpPass;
  if (!signingKey) {
    throw new Error('SMTP_PASS is required for SMTP transport signing');
  }
  const ts = String(Date.now());
  const rawBody = JSON.stringify({
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
    attachments: payload.attachments?.map((attachment) => ({
      filename: attachment.filename,
      content: attachment.content.toString('base64'),
      contentType: attachment.contentType,
      ...(attachment.cid ? { cid: attachment.cid } : {}),
    })),
  });
  const sig = crypto
    .createHmac('sha256', signingKey)
    .update(`${ts}.${rawBody}`)
    .digest('hex');

  const response = await fetch(env.smtpTransportUrl, {
    method: 'POST',
    signal: AbortSignal.timeout(22_000),
    headers: {
      'Content-Type': 'application/json',
      'x-storyart-ts': ts,
      'x-storyart-sig': sig,
    },
    body: rawBody,
  });

  const text = await response.text();
  let parsed: { success?: boolean; message?: string; code?: string } | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as { success?: boolean; message?: string; code?: string };
    } catch {
      // Ignore non-JSON error text
    }
  }

  if (!response.ok || parsed?.success === false) {
    throw new Error(parsed?.message || `SMTP transport error ${response.status}`);
  }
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

    if (env.smtpTransportUrl && (env.smtpRelaySecret || env.smtpPass)) {
      return await dispatchViaSmtpTransport(payload);
    }

    if (transporter) {
      return await dispatchViaSmtp(transporter, payload);
    }

    return { status: 'skipped', reason: 'SMTP credentials incomplete' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown email error';
    const isSmtpNetworkBlock = /ETIMEDOUT|ECONNREFUSED|ENETUNREACH|Connection timeout|Greeting never received/i.test(
      msg
    );
    if (isSmtpNetworkBlock) {
      if (env.smtpTransportUrl && (env.smtpRelaySecret || env.smtpPass)) {
        try {
          return await dispatchViaSmtpTransport(payload);
        } catch (relayErr) {
          const relayMsg = relayErr instanceof Error ? relayErr.message : 'SMTP transport failed';
          return { status: 'failed', reason: relayMsg };
        }
      }
      console.error(
        `[Email] SMTP connection failed (host=${env.smtpHost}, port=${env.smtpPort}):`,
        msg
      );
      return { status: 'failed', reason: msg };
    }
    console.error('[Email] Delivery error:', err);
    return { status: 'failed', reason: msg };
  }
};
