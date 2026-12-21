import { env, integrationStatus } from '../config/env';

export interface SmsPayload {
  to: string;
  body: string;
}

export const sendSms = async (
  payload: SmsPayload
): Promise<{ status: 'sent' | 'skipped' | 'failed'; reason?: string }> => {
  if (!integrationStatus.smsConfigured) {
    if (!env.isTest) {
      console.info(
        `[SMS:PendingConfig] SMS gateway not configured. Would dispatch SMS to ${payload.to}: "${payload.body}"`
      );
    }
    return { status: 'skipped', reason: 'SMS provider pending configuration' };
  }

  try {
    if (env.smsProvider === 'twilio') {
      const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
        env.twilioAccountSid
      )}/Messages.json`;
      const authHeader = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString(
        'base64'
      );
      const formBody = new URLSearchParams({
        To: payload.to,
        From: env.twilioFromNumber,
        Body: payload.body,
      });

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Twilio SMS error ${response.status}: ${text}`);
      }
      return { status: 'sent' };
    }

    if (env.smsProvider === 'fast2sms') {
      const digits = payload.to.replace(/^\+91/, '').replace(/\D/g, '').slice(-10);
      const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: env.fast2smsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: env.fast2smsRoute || 'q',
          message: payload.body,
          language: 'english',
          flash: 0,
          numbers: digits,
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Fast2SMS error ${response.status}: ${text}`);
      }
      return { status: 'sent' };
    }

    if (env.smsProvider === 'webhook' && env.smsWebhookUrl) {
      const response = await fetch(env.smsWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.smsWebhookSecret ? { 'x-sms-secret': env.smsWebhookSecret } : {}),
        },
        body: JSON.stringify({
          to: payload.to,
          message: payload.body,
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`SMS webhook error ${response.status}: ${text}`);
      }
      return { status: 'sent' };
    }

    return { status: 'skipped', reason: 'Unsupported or incomplete SMS provider configuration' };
  } catch (err) {
    console.error('[SMS] Delivery error:', err);
    return { status: 'failed', reason: err instanceof Error ? err.message : 'Unknown SMS error' };
  }
};
