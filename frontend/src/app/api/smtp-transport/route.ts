import crypto from 'crypto';
import nodemailer, { Transporter } from 'nodemailer';
import { NextResponse } from 'next/server';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 25;

const cleanEnvValue = (value: string | undefined, fallback = ''): string => {
  const trimmed = (value ?? fallback).trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const getSmtpConfig = () => {
  const host = cleanEnvValue(process.env.SMTP_HOST);
  const port = Number(cleanEnvValue(process.env.SMTP_PORT, '587')) || 587;
  const user = cleanEnvValue(process.env.SMTP_USER);
  const pass = cleanEnvValue(process.env.SMTP_PASS);
  const from =
    cleanEnvValue(process.env.EMAIL_FROM) ||
    (user ? `STORY ART <${user}>` : 'STORY ART <concierge@storyart.gallery>');
  const relaySecret = cleanEnvValue(process.env.SMTP_RELAY_SECRET) || pass;
  return { host, port, user, pass, from, relaySecret };
};

let cachedTransporter: { key: string; instance: Transporter } | null = null;

const getTransporter = (cfg: ReturnType<typeof getSmtpConfig>): Transporter => {
  const key = `${cfg.host}|${cfg.port}|${cfg.user}|${crypto
    .createHash('sha256')
    .update(cfg.pass)
    .digest('hex')}`;
  if (!cachedTransporter || cachedTransporter.key !== key) {
    cachedTransporter = {
      key,
      instance: nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.port === 465,
        pool: true,
        maxConnections: 2,
        maxMessages: 50,
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 15_000,
        auth: {
          user: cfg.user,
          pass: cfg.pass,
        },
      }),
    };
  }
  return cachedTransporter.instance;
};

const verifySignature = (rawBody: string, tsHeader: string | null, sigHeader: string | null, secret: string): boolean => {
  if (!tsHeader || !sigHeader || !secret) return false;
  const ts = Number(tsHeader);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) {
    return false;
  }
  if (!/^[a-f0-9]{64}$/i.test(sigHeader.trim())) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${tsHeader.trim()}.${rawBody}`)
    .digest('hex');
  const sigBuf = Buffer.from(sigHeader.trim().toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expected.toLowerCase(), 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
};

const payloadSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(400),
  html: z.string().min(1).max(2_000_000),
  text: z.string().max(500_000).optional(),
  attachments: z
    .array(
      z.object({
        filename: z.string().min(1).max(200),
        content: z.string().min(1),
        contentType: z.string().max(120).optional(),
        cid: z.string().max(160).optional(),
      })
    )
    .max(12)
    .optional(),
});

export async function GET(req: Request) {
  const cfg = getSmtpConfig();
  const configured = Boolean(cfg.host && cfg.user && cfg.pass);
  if (configured && req.url?.includes('warm=1')) {
    try {
      const transporter = getTransporter(cfg) as Transporter & { verify?: () => Promise<unknown> };
      if (typeof transporter.verify === 'function') {
        void transporter.verify().catch(() => undefined);
      }
    } catch {
      // Ignore background warmup failures
    }
  }
  return NextResponse.json({
    success: true,
    data: {
      smtpConfigured: configured,
      host: cfg.host || null,
      port: cfg.port,
    },
  });
}

export async function POST(req: Request) {
  const cfg = getSmtpConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    return NextResponse.json(
      {
        success: false,
        code: 'VERCEL_SMTP_UNCONFIGURED',
        message:
          'SMTP is not configured on Vercel yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in Vercel Project Settings -> Environment Variables and redeploy.',
      },
      { status: 503 }
    );
  }

  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  }

  const tsHeader = req.headers.get('x-storyart-ts');
  const sigHeader = req.headers.get('x-storyart-sig');
  if (!verifySignature(rawBody, tsHeader, sigHeader, cfg.relaySecret)) {
    return NextResponse.json(
      {
        success: false,
        code: 'INVALID_SIGNATURE',
        message:
          'Unauthorized SMTP transport signature. Ensure SMTP_PASS matches in both Vercel and Render Environment Variables.',
      },
      { status: 401 }
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ success: false, message: 'Malformed JSON body' }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: 'Invalid email payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const transporter = getTransporter(cfg);
    const info = await transporter.sendMail({
      from: cfg.from,
      to: parsed.data.to,
      subject: parsed.data.subject,
      html: parsed.data.html,
      text: parsed.data.text,
      attachments: parsed.data.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: Buffer.from(attachment.content, 'base64'),
        contentType: attachment.contentType,
        ...(attachment.cid ? { cid: attachment.cid } : {}),
      })),
    });

    return NextResponse.json({
      success: true,
      data: { messageId: info?.messageId || null },
    });
  } catch (err) {
    cachedTransporter = null;
    const message = err instanceof Error ? err.message : 'SMTP delivery failed';
    console.error('[Vercel SMTP Transport] sendMail failed:', message);
    return NextResponse.json(
      {
        success: false,
        code: 'SMTP_SEND_FAILED',
        message,
      },
      { status: 502 }
    );
  }
}
