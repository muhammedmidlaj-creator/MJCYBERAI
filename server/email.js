import { config } from './config.js';

export const emailConfigured = () => Boolean(config.email.resendKey);

/**
 * Transactional email through Resend's REST API (no SDK dependency).
 * Returns { sent, skipped, error } — callers must handle the un-configured case.
 */
export async function sendEmail({ to, subject, html, text }) {
  if (!emailConfigured()) return { sent: false, skipped: true };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.email.resendKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from: config.email.from, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { sent: false, error: `resend_${response.status}: ${detail.slice(0, 200)}` };
    }
    return { sent: true };
  } catch (error) {
    return { sent: false, error: error.message };
  }
}

export function verificationEmail({ name, url }) {
  return {
    subject: 'Verify your MJ CYBER AI account / നിങ്ങളുടെ അക്കൗണ്ട് സ്ഥിരീകരിക്കുക',
    text: `Hi ${name || 'there'},\n\nConfirm your MJ CYBER AI account:\n${url}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${name || 'there'},</p><p>Confirm your <strong>MJ CYBER AI</strong> account:</p><p><a href="${url}">${url}</a></p><p>This link expires in 24 hours.</p>`,
  };
}

export function resetEmail({ name, url }) {
  return {
    subject: 'Reset your MJ CYBER AI password / പാസ്‌വേഡ് പുനഃസജ്ജീകരിക്കുക',
    text: `Hi ${name || 'there'},\n\nReset your MJ CYBER AI password:\n${url}\n\nThis link expires in 1 hour. If you did not request this, ignore this email.`,
    html: `<p>Hi ${name || 'there'},</p><p>Reset your <strong>MJ CYBER AI</strong> password:</p><p><a href="${url}">${url}</a></p><p>This link expires in 1 hour. If you did not request this, ignore this email.</p>`,
  };
}
