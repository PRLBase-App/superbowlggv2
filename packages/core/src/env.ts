import { z } from "zod";

const emptyToUndefined = (value: unknown) => typeof value === "string" && value.trim() === "" ? undefined : value;
const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalEmail = z.preprocess(emptyToUndefined, z.string().email().optional());

/**
 * Server-side environment configuration. Every value is validated at boot.
 * NEVER import NEXT_PUBLIC_* secrets here — they must never hold provider keys.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("postgresql://build:build@127.0.0.1:5432/build"),
  REDIS_URL: optionalString,
  APP_URL: z.string().url().default("https://superbowl.gg"),
  AUTH_SECRET: z.string().min(32).default("build-only-secret-00000000000000000000000000000000"),
  AUTH_BETTER_SECRET: z.string().min(32).default("build-only-better-secret-000000000000000000000000"),
  EMAIL_FROM: z.string().min(3).default("Superbowl <noreply@superbowl.gg>"),
  RESEND_API_KEY: optionalString,
  GOOGLE_ANALYTICS_ID: z.preprocess(emptyToUndefined, z.string().regex(/^G-[A-Z0-9]+$/).optional()),
  AUTH_GOOGLE_ID: optionalString,
  AUTH_GOOGLE_SECRET: optionalString,
  TELEGRAM_BOT_TOKEN: optionalString,
  TELEGRAM_BOT_USERNAME: z.preprocess(emptyToUndefined, z.string().regex(/^[A-Za-z0-9_]{5,32}$/).optional()),
  SPORTS_DATA_PROVIDER: z.enum(["nflverse", "api-sports"]).default("nflverse"),
  API_SPORTS_KEY: optionalString,
  API_SPORTS_BASE_URL: z.string().url().default("https://v1.american-football.api-sports.io"),
  API_SPORTS_SEASON: z.preprocess(emptyToUndefined, z.coerce.number().int().min(2000).max(2100).optional()),
  THE_ODDS_API_KEY: optionalString,
  THE_ODDS_API_BASE_URL: z.string().url().default("https://api.the-odds-api.com/v4"),
  SEMRUSH_API_KEY: optionalString,
  SEMRUSH_MCP_URL: z.string().url().default("https://mcp.semrush.com/v2/mcp"),
  SEMRUSH_DATABASE: z.string().default("us"),
  SEMRUSH_COUNTRY: z.string().default("US"),
  SEMRUSH_RESEARCH_ENABLED: z.string().default("true"),
  SEMRUSH_MAX_UNITS_PER_RUN: z.coerce.number().int().min(1).max(1_000).default(100),
  SEMRUSH_CACHE_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  ADMIN_EMAIL: optionalEmail,
  ADMIN_EMAILS: z.preprocess(emptyToUndefined, z.string().optional()),
  STORAGE_ENDPOINT: optionalUrl,
  STORAGE_REGION: optionalString,
  STORAGE_BUCKET: optionalString,
  STORAGE_ACCESS_KEY_ID: optionalString,
  STORAGE_SECRET_ACCESS_KEY: optionalString,
  GEOIP_PROVIDER: z.enum(["none", "maxmind"]).default("none"),
  GEOIP_API_KEY: optionalString,
  AI_PROVIDER: z.enum(["none", "openai", "anthropic"]).default("none"),
  AI_API_KEY: optionalString,
  // SBGG+ billing. Keys stay server-side; price/plan ids come from scripts/setup-plus-billing.ts.
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  STRIPE_PRICE_PLUS_ANNUAL: optionalString,
  STRIPE_PRICE_PLUS_LIFETIME: optionalString,
  STRIPE_PORTAL_CONFIGURATION_ID: optionalString,
  STRIPE_TAX_ENABLED: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("false")),
  PAYPAL_ENV: z.preprocess(emptyToUndefined, z.enum(["live", "sandbox"]).default("live")),
  PAYPAL_CLIENT_ID: optionalString,
  PAYPAL_CLIENT_SECRET: optionalString,
  PAYPAL_WEBHOOK_ID: optionalString,
  PAYPAL_PLAN_PLUS_ANNUAL: optionalString,
}).superRefine((configuration, context) => {
  if (Boolean(configuration.AUTH_GOOGLE_ID) !== Boolean(configuration.AUTH_GOOGLE_SECRET)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["AUTH_GOOGLE_ID"], message: "Google OAuth requires both AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET" });
  }
  if (Boolean(configuration.TELEGRAM_BOT_TOKEN) !== Boolean(configuration.TELEGRAM_BOT_USERNAME)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["TELEGRAM_BOT_TOKEN"], message: "Telegram login requires both TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME" });
  }
  if (configuration.NODE_ENV === "production") {
    const appUrl = new URL(configuration.APP_URL);
    if (appUrl.protocol !== "https:" || appUrl.hostname === "localhost") {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["APP_URL"], message: "Production APP_URL must be a public HTTPS URL" });
    }
  }
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function loadEnv(env: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

let cached: ServerEnv | undefined;
export function env(): ServerEnv {
  if (!cached) cached = loadEnv();
  return cached;
}

/** Configured administrator emails — the union of ADMIN_EMAILS (comma-separated) and ADMIN_EMAIL. */
export function adminEmails(configuration: ServerEnv = env()): Set<string> {
  const emails = new Set<string>();
  for (const raw of (configuration.ADMIN_EMAILS ?? "").split(",")) {
    const email = raw.trim().toLowerCase();
    if (email) emails.add(email);
  }
  if (configuration.ADMIN_EMAIL) emails.add(configuration.ADMIN_EMAIL.toLowerCase());
  return emails;
}

export const publicEnv = {
  APP_NAME: process.env.NEXT_PUBLIC_APP_NAME ?? "Superbowl",
  APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};
