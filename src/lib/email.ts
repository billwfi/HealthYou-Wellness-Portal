import "server-only";
import { EmailClient } from "@azure/communication-email";

// Azure Communication Services email (the HealthYou notify.myhealthyou.com domain).
const connectionString = process.env.ACS_CONNECTION_STRING;
const from = process.env.EMAIL_FROM;

export const isEmailConfigured = Boolean(connectionString && from);

let client: EmailClient | undefined;

type Email = { to: string; subject: string; text: string; html: string };

/**
 * Hands an email to Azure for delivery. Without ACS settings it prints the email
 * to the server console in development (so links can be clicked locally) and
 * logs an error in production.
 */
export async function sendEmail({ to, subject, text, html }: Email) {
  if (!isEmailConfigured) {
    if (process.env.NODE_ENV === "production") {
      console.error(`[email] Not configured (ACS_CONNECTION_STRING, EMAIL_FROM): dropped "${subject}"`);
    } else {
      console.info(`\n[email: dev, not sent] To: ${to}\nSubject: ${subject}\n\n${text}\n`);
    }
    return;
  }
  client ??= new EmailClient(connectionString!);
  // Wait only for Azure to accept the message, not for delivery.
  await client.beginSend({
    senderAddress: from!,
    recipients: { to: [{ address: to }] },
    content: { subject, plainText: text, html },
    disableUserEngagementTracking: true, // no tracking links rewritten into auth emails
  });
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A short transactional email with one button. */
export function actionEmail(opts: { name?: string | null; intro: string; action: string; url: string; outro: string }) {
  const hi = opts.name?.trim() ? `Hi ${opts.name.trim()},` : "Hi,";
  const text = `${hi}\n\n${opts.intro}\n\n${opts.action}: ${opts.url}\n\n${opts.outro}\n\nReach Your Peak`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f7fa;font-family:Segoe UI,Arial,sans-serif;color:#1b2a3a">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">
<p style="margin:0 0 16px">${escapeHtml(hi)}</p>
<p style="margin:0 0 24px;line-height:1.5">${escapeHtml(opts.intro)}</p>
<p style="margin:0 0 24px"><a href="${escapeHtml(opts.url)}" style="display:inline-block;background:#0b5cad;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:12px">${escapeHtml(opts.action)}</a></p>
<p style="margin:0 0 8px;font-size:13px;color:#5b6b7b;line-height:1.5">${escapeHtml(opts.outro)}</p>
<p style="margin:0;font-size:13px;color:#5b6b7b;word-break:break-all">${escapeHtml(opts.url)}</p>
</div>
<p style="text-align:center;font-size:12px;color:#8a97a5">Reach Your Peak wellness program</p>
</body></html>`;
  return { text, html };
}
