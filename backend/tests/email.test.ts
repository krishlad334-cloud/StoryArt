import crypto from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env, integrationStatus } from '../src/config/env';
import { sendEmail } from '../src/services/emailService';

describe('Email dispatch providers & webhook relay', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs and dispatches SMTP payload + attachments to Vercel SMTP transport endpoint', async () => {
    const prevConfigured = integrationStatus.emailConfigured;
    const prevProvider = env.emailProvider;
    const prevTransportUrl = env.smtpTransportUrl;
    const prevSmtpPass = env.smtpPass;
    const prevWebhookUrl = env.emailWebhookUrl;

    integrationStatus.emailConfigured = true;
    env.emailProvider = 'smtp';
    env.smtpTransportUrl = 'https://storyart-beta.vercel.app/api/smtp-transport';
    env.smtpPass = 'gmail-app-pass-16';
    env.emailWebhookUrl = '';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { messageId: '<msg-1@gmail.com>' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    try {
      const result = await sendEmail({
        to: 'patron@example.com',
        subject: '654321 is your STORY ART verification code',
        html: '<p>654321</p>',
        text: '654321',
        attachments: [
          {
            filename: 'STORYART-Invoice-SA-1001.pdf',
            content: Buffer.from('%PDF-1.4\ninvoice'),
            contentType: 'application/pdf',
          },
          {
            filename: 'prod.jpg',
            content: Buffer.from('jpg-bytes'),
            contentType: 'image/jpeg',
            cid: 'prod-1',
          },
        ],
      });

      expect(result.status).toBe('sent');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, init] = fetchMock.mock.calls[0]!;
      expect(calledUrl).toBe('https://storyart-beta.vercel.app/api/smtp-transport');
      const headers = init?.headers as Record<string, string>;
      const ts = headers['x-storyart-ts'];
      const sig = headers['x-storyart-sig'];
      const expectedSig = crypto
        .createHmac('sha256', 'gmail-app-pass-16')
        .update(`${ts}.${String(init?.body)}`)
        .digest('hex');
      expect(sig).toBe(expectedSig);

      const parsed = JSON.parse(String(init?.body)) as {
        attachments: Array<{ filename: string; cid?: string }>;
      };
      expect(parsed.attachments).toHaveLength(2);
      expect(parsed.attachments[1]?.cid).toBe('prod-1');
    } finally {
      integrationStatus.emailConfigured = prevConfigured;
      env.emailProvider = prevProvider;
      env.smtpTransportUrl = prevTransportUrl;
      env.smtpPass = prevSmtpPass;
      env.emailWebhookUrl = prevWebhookUrl;
    }
  });

  it('dispatches HTML email and base64 PDF attachment over HTTPS webhook when configured', async () => {
    const prevConfigured = integrationStatus.emailConfigured;
    const prevProvider = env.emailProvider;
    const prevWebhookUrl = env.emailWebhookUrl;
    const prevWebhookSecret = env.emailWebhookSecret;
    const prevEmailFrom = env.emailFrom;

    integrationStatus.emailConfigured = true;
    env.emailProvider = 'webhook';
    env.emailWebhookUrl = 'https://script.google.com/macros/s/test-deploy/exec';
    env.emailWebhookSecret = 'test-relay-secret';
    env.emailFrom = 'STORY ART <akshmush88@gmail.com>';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    try {
      const pdfBytes = Buffer.from('%PDF-1.4\ntest-invoice\n');
      const result = await sendEmail({
        to: 'patron@example.com',
        subject: 'Your STORY ART Verification Code',
        html: '<p>Your code is 123456</p>',
        text: 'Your code is 123456',
        attachments: [
          {
            filename: 'STORYART-Invoice-SA-TEST.pdf',
            content: pdfBytes,
            contentType: 'application/pdf',
          },
          {
            filename: 'inline.png',
            content: Buffer.from('cid-data'),
            contentType: 'image/png',
            cid: 'inline-cid',
          },
        ],
      });

      expect(result.status).toBe('sent');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, requestInit] = fetchMock.mock.calls[0]!;
      expect(calledUrl).toBe('https://script.google.com/macros/s/test-deploy/exec');
      expect(requestInit?.redirect).toBe('follow');

      const body = JSON.parse(String(requestInit?.body)) as {
        secret: string;
        to: string;
        fromName: string;
        fromEmail: string;
        attachments: Array<{ filename: string; contentType: string; content: string }>;
      };
      expect(body.secret).toBe('test-relay-secret');
      expect(body.to).toBe('patron@example.com');
      expect(body.fromName).toBe('STORY ART');
      expect(body.fromEmail).toBe('akshmush88@gmail.com');
      expect(body.attachments).toHaveLength(1);
      expect(body.attachments[0]?.filename).toBe('STORYART-Invoice-SA-TEST.pdf');
      expect(Buffer.from(body.attachments[0]!.content, 'base64').toString()).toContain('%PDF-1.4');
    } finally {
      integrationStatus.emailConfigured = prevConfigured;
      env.emailProvider = prevProvider;
      env.emailWebhookUrl = prevWebhookUrl;
      env.emailWebhookSecret = prevWebhookSecret;
      env.emailFrom = prevEmailFrom;
    }
  });
});
