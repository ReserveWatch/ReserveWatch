// Resend is used only when RESEND_API_KEY is set. Tests inject a sink and never call the network.
import { paidFromEmail } from './config.js';

export interface OutboundMail { to: string; subject: string; text: string }

let sink: ((mail: OutboundMail) => void) | null = null;
export function setMailSink(next: ((mail: OutboundMail) => void) | null): void { sink = next; }

export async function sendMail(mail: OutboundMail, env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): Promise<'sunk' | 'skipped' | 'sent'> {
  if (sink) { sink(mail); return 'sunk'; }
  const key = env.RESEND_API_KEY?.trim();
  if (!key) {
    console.log(`[paid] mail skipped (no RESEND_API_KEY): ${mail.to} ${mail.subject}`);
    return 'skipped';
  }
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: paidFromEmail(env), to: [mail.to], subject: mail.subject, text: mail.text }),
  });
  if (!res.ok) throw new Error(`resend ${res.status}`);
  return 'sent';
}
