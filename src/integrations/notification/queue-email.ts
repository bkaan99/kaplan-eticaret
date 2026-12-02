/**
 * Kuyruk tüketicisinin (workers/app-worker.ts) e-posta işi. Wrangler tarafından da
 * paketlendiği için "server-only" veya "@/" yol takma adı içe aktarmaz.
 */
import type { EmailMessage, Mailer } from "./mailer";
import { SmtpMailer, type SmtpConfig } from "./smtp-mailer";

export interface SmtpEnv {
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  MAIL_FROM?: string;
}

/** Gönderim için gereken ayarlar tam değilse null. */
export function smtpConfigFrom(env: SmtpEnv): SmtpConfig | null {
  const port = Number(env.SMTP_PORT);
  if (
    !env.SMTP_HOST ||
    !Number.isInteger(port) ||
    port <= 0 ||
    !env.SMTP_USER ||
    !env.SMTP_PASSWORD ||
    !env.MAIL_FROM
  ) {
    return null;
  }
  return {
    host: env.SMTP_HOST,
    port,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.MAIL_FROM,
  };
}

/**
 * Kuyruktaki e-postayı SMTP ile gönderir. Ayar eksikse tekrar denemek işe
 * yaramayacağından hata loglanıp atlanır; gönderim hatası fırlatılır (kuyruk yeniden dener).
 */
export async function sendQueuedEmail(
  env: SmtpEnv,
  payload: Partial<EmailMessage>,
  createMailer: (config: SmtpConfig) => Mailer = (config) =>
    new SmtpMailer(config),
): Promise<"sent" | "skipped"> {
  const config = smtpConfigFrom(env);
  if (!config) {
    console.error("SMTP ayarı eksik; e-posta GÖNDERİLMEDİ", {
      to: payload.to,
      subject: payload.subject,
    });
    return "skipped";
  }
  const { to, subject, html, text } = payload;
  if (!to || !subject || !html || !text) {
    throw new Error("email.send gövdesi eksik (to/subject/html/text)");
  }
  await createMailer(config).send({ to, subject, html, text });
  console.log("email.send gönderildi", { to });
  return "sent";
}
