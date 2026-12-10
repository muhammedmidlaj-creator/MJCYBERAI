import { config } from './config.js';

export const emailConfigured = () => Boolean(config.email.resendKey);

const shell = (heading, body, footer) => `<!doctype html>
<html><body style="margin:0;background:#05070c;padding:32px 16px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#0b111c;border:1px solid #1c2740;border-radius:16px">
    <tr><td style="padding:28px 28px 8px">
      <div style="font-size:13px;letter-spacing:2px;color:#22e08a;font-weight:700">MJ CYBER AI</div>
      <h1 style="color:#e7eef9;font-size:21px;margin:12px 0 0">${heading}</h1>
    </td></tr>
    <tr><td style="padding:12px 28px 4px;color:#93a4bd;font-size:14px;line-height:1.65">${body}</td></tr>
    <tr><td style="padding:16px 28px 28px;color:#5f7391;font-size:12px;line-height:1.6">${footer}</td></tr>
  </table>
</body></html>`;

const button = (url, label) =>
  `<p style="margin:22px 0"><a href="${url}" style="background:#22e08a;color:#04150c;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;display:inline-block">${label}</a></p>
   <p style="color:#5f7391;font-size:12px;word-break:break-all">${url}</p>`;

export function verificationEmail({ name = '', url }) {
  return {
    subject: 'Verify your MJ CYBER AI email',
    html: shell(
      'Confirm your email address',
      `<p>Hi ${name || 'there'},</p><p>Confirm your email to unlock certificates, progress sync and account recovery.</p>${button(url, 'Verify email')}`,
      'This link expires when used. If you did not create an account, ignore this email.',
    ),
    text: `Verify your MJ CYBER AI email: ${url}`,
  };
}

export function resetEmail({ name = '', url }) {
  return {
    subject: 'Reset your MJ CYBER AI password',
    html: shell(
      'Reset your password',
      `<p>Hi ${name || 'there'},</p><p>Use the button below to choose a new password. The link is valid for one hour and signs out other sessions.</p>${button(url, 'Choose new password')}`,
      'If you did not request this, no action is needed — your password is unchanged.',
    ),
    text: `Reset your MJ CYBER AI password: ${url}`,
  };
}

/**
 * Transactional email through Resend's REST API (no SDK dependency).
 * Returns { sent, skipped, error } — callers handle the un-configured case.
 */
export async function sendEmail({ to, subject, html, text }) {
  if (!emailConfigured()) return { sent: false, skipped: true };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.email.resendKey}`,
      },
      body: JSON.stringify({ from: config.email.from, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.warn('[email] provider rejected message', response.status, detail.slice(0, 200));
      return { sent: false, error: `provider_${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.warn('[email] delivery failed', error.message);
    return { sent: false, error: 'network' };
  }
}
