import type {
  D1Database,
  Fetcher,
  Queue,
  R2Bucket,
} from "@cloudflare/workers-types";

/** Wrangler `cf-typegen` ile güncellenir; elle tutulan iskelet. */
declare global {
  interface CloudflareEnv {
    DB: D1Database;
    UPLOADS: R2Bucket;
    NEXT_INC_CACHE_R2_BUCKET?: R2Bucket;
    JOB_QUEUE: Queue;
    ASSETS?: Fetcher;
    /** Kendine servis bağlaması: cron ve OpenNext self-call'ları bunun üzerinden gider. */
    WORKER_SELF_REFERENCE?: Fetcher;
    /** Cron HTTP Bearer; wrangler secret */
    CRON_SECRET?: string;
    /** Self-fetch tabanı; örn. https://kaplan-eticaret.<subdomain>.workers.dev */
    APP_URL?: string;
    /** Turnstile (site key vars'ta, secret wrangler secret) */
    TURNSTILE_SITE_KEY?: string;
    TURNSTILE_SECRET_KEY?: string;
    /** Google OAuth (Auth.js) — wrangler secret */
    AUTH_GOOGLE_ID?: string;
    AUTH_GOOGLE_SECRET?: string;
    /** Access Service Token — staging Access açıkken cron self-fetch için */
    CF_ACCESS_CLIENT_ID?: string;
    CF_ACCESS_CLIENT_SECRET?: string;
    /** Cron'un Access/public URL'e çıkmadan kendini çağırması */
    WORKER_SELF_REFERENCE?: Fetcher;
    /** R2 public base (r2.dev veya custom domain); yoksa /uploads */
    UPLOADS_PUBLIC_BASE_URL?: string;
    /** Queue consumer: kendi posta sunucumuzun SMTP bilgileri (USER/PASSWORD secret) */
    SMTP_HOST?: string;
    SMTP_PORT?: string;
    SMTP_USER?: string;
    SMTP_PASSWORD?: string;
    MAIL_FROM?: string;
    /** Queue consumer: Netgsm SMS (features.sms) */
    NETGSM_USERCODE?: string;
    NETGSM_PASSWORD?: string;
    NETGSM_MSGHEADER?: string;
  }
}

export {};
