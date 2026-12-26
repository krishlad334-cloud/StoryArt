import crypto from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../src/app/api/smtp-transport/route';

const sendMailMock = vi.fn().mockResolvedValue({ messageId: '<vercel-test@storyart.gallery>' });

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: sendMailMock,
    })),
  },
}));

describe('Vercel /api/smtp-transport route', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    sendMailMock.mockReset();
    sendMailMock.mockResolvedValue({ messageId: '<vercel-test@storyart.gallery>' });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('reports smtpConfigured=false and returns 503 when Vercel SMTP env vars are missing', async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const getRes = await GET(new Request('https://storyart-beta.vercel.app/api/smtp-transport'));
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { data: { smtpConfigured: boolean } };
    expect(getBody.data.smtpConfigured).toBe(false);

    const postRes = await POST(
      new Request('https://storyart-beta.vercel.app/api/smtp-transport', {
        method: 'POST',
        body: JSON.stringify({ to: 'a@b.com', subject: 'Hi', html: '<p>Hi</p>' }),
      })
    );
    expect(postRes.status).toBe(503);
  });

  it('rejects invalid signatures with 401 and dispatches signed SMTP payloads with 200', async () => {
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'akshmush88@gmail.com';
    process.env.SMTP_PASS = 'test-app-password-16';
    process.env.EMAIL_FROM = 'STORY ART <akshmush88@gmail.com>';

    const rawBody = JSON.stringify({
      to: 'collector@example.com',
      subject: '123456 is your STORY ART verification code',
      html: '<p>123456</p>',
      text: '123456',
    });

    const badSigRes = await POST(
      new Request('https://storyart-beta.vercel.app/api/smtp-transport', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-storyart-ts': String(Date.now()),
          'x-storyart-sig': '0'.repeat(64),
        },
        body: rawBody,
      })
    );
    expect(badSigRes.status).toBe(401);
    expect(sendMailMock).not.toHaveBeenCalled();

    const ts = String(Date.now());
    const validSig = crypto
      .createHmac('sha256', 'test-app-password-16')
      .update(`${ts}.${rawBody}`)
      .digest('hex');

    const okRes = await POST(
      new Request('https://storyart-beta.vercel.app/api/smtp-transport', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-storyart-ts': ts,
          'x-storyart-sig': validSig,
        },
        body: rawBody,
      })
    );
    expect(okRes.status).toBe(200);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'STORY ART <akshmush88@gmail.com>',
        to: 'collector@example.com',
        subject: '123456 is your STORY ART verification code',
      })
    );
  });
});
