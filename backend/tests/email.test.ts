import crypto from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env, integrationStatus } from '../src/config/env';
import { sendEmail } from '../src/services/emailService';

describe('Email dispatch over standard SMTP & Vercel SMTP transport', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs and dispatches SMTP payload + attachments to Vercel SMTP transport endpoint', async () => {
    const prevConfigured = integrationStatus.emailConfigured;
    const prevProvider = env.emailProvider;
    const prevTransportUrl = env.smtpTransportUrl;
    const prevSmtpPass = env.smtpPass;

    integrationStatus.emailConfigured = true;
    env.emailProvider = 'smtp';
    env.smtpTransportUrl = 'https://storyart-beta.vercel.app/api/smtp-transport';
    env.smtpPass = 'gmail-app-pass-16';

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
    }
  });
});
