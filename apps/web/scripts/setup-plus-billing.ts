/**
 * Creates (or finds) everything SBGG+ needs at Stripe and PayPal. Idempotent: run it again and it reuses what exists.
 *
 *   node --import tsx scripts/setup-plus-billing.ts [--stripe] [--paypal] [--apply] [--secrets-out=/path/file.env]
 *
 * Without --apply it only reports what exists and what it would create. Non-secret ids are printed as KEY=value
 * lines for the server environment. The Stripe webhook signing secret is written to --secrets-out (mode 600) and
 * never printed; Stripe shows it only once, at creation.
 *
 * Reads STRIPE_SECRET_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV and APP_URL from the environment.
 */
import { appendFileSync } from "node:fs";
import Stripe from "stripe";
import { PLUS_PRICE_CENTS } from "../src/lib/plus/membership";
import { STRIPE_WEBHOOK_EVENTS } from "../src/lib/plus/stripe";
import { PAYPAL_WEBHOOK_EVENTS } from "../src/lib/plus/paypal";

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const doStripe = args.has("--stripe") || !args.has("--paypal");
const doPaypal = args.has("--paypal") || !args.has("--stripe");
const secretsOut = process.argv.find((arg) => arg.startsWith("--secrets-out="))?.split("=")[1];
const appUrl = new URL(process.env.APP_URL ?? "https://superbowl.gg").origin;
const KEY = "sbgg_plus";
const output: string[] = [];

/** Appends a secret to --secrets-out (mode 600) right away; never printed. */
function saveSecret(line: string) {
  if (!secretsOut) throw new Error("--secrets-out is required with --apply.");
  appendFileSync(secretsOut, `${line}\n`, { mode: 0o600 });
}

function note(message: string) {
  console.log(`${apply ? "" : "[dry run] "}${message}`);
}

async function setupStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is missing.");
  const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });
  note(`Stripe mode: ${key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "LIVE" : "test"}`);

  const products = await stripe.products.list({ limit: 100, active: true });
  let product = products.data.find((item) => item.metadata[KEY] === "product");
  if (!product && apply) {
    product = await stripe.products.create({
      name: "SBGG+ · superbowl.gg",
      description: "superbowl.gg membership: pools, Telegram alerts, playoff tools, spoiler-free and ad-free mode, widget license.",
      statement_descriptor: "SUPERBOWL.GG PLUS",
      url: `${appUrl}/plus`,
      metadata: { [KEY]: "product", brand: "superbowl.gg" },
    });
  }
  note(`product: ${product ? product.id : "would create"}`);

  const wanted = [
    { lookup: "sbgg_plus_annual_usd", env: "STRIPE_PRICE_PLUS_ANNUAL", amount: PLUS_PRICE_CENTS.ANNUAL, recurring: { interval: "year" as const } },
    { lookup: "sbgg_plus_lifetime_usd", env: "STRIPE_PRICE_PLUS_LIFETIME", amount: PLUS_PRICE_CENTS.LIFETIME, recurring: undefined },
  ];
  const existing = await stripe.prices.list({ lookup_keys: wanted.map((price) => price.lookup), active: true, limit: 10 });
  for (const price of wanted) {
    let found = existing.data.find((item) => item.lookup_key === price.lookup);
    if (found && found.unit_amount !== price.amount) throw new Error(`Price ${price.lookup} exists with a different amount; archive it first.`);
    if (!found && apply && product) {
      found = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: price.amount,
        lookup_key: price.lookup,
        tax_behavior: "exclusive",
        ...(price.recurring ? { recurring: price.recurring } : {}),
        metadata: { [KEY]: price.lookup, brand: "superbowl.gg" },
      });
    }
    note(`${price.lookup}: ${found ? found.id : "would create"}`);
    if (found) output.push(`${price.env}=${found.id}`);
  }

  const configurations = await stripe.billingPortal.configurations.list({ limit: 100, active: true });
  let portal = configurations.data.find((item) => item.metadata?.[KEY] === "portal");
  if (!portal && apply) {
    portal = await stripe.billingPortal.configurations.create({
      business_profile: { headline: "superbowl.gg · manage your SBGG+ membership", privacy_policy_url: `${appUrl}/privacy`, terms_of_service_url: `${appUrl}/terms` },
      default_return_url: `${appUrl}/settings#membership`,
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        customer_update: { enabled: true, allowed_updates: ["email", "address", "name"] },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
      },
      metadata: { [KEY]: "portal" },
    });
  }
  note(`billing portal: ${portal ? portal.id : "would create"}`);
  if (portal) output.push(`STRIPE_PORTAL_CONFIGURATION_ID=${portal.id}`);

  const url = `${appUrl}/api/plus/stripe/webhook`;
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  const endpoint = endpoints.data.find((item) => item.url === url);
  if (endpoint) {
    if (apply) await stripe.webhookEndpoints.update(endpoint.id, { enabled_events: STRIPE_WEBHOOK_EVENTS, disabled: false });
    note(`webhook ${url}: exists (${endpoint.id}); its signing secret was shown only at creation`);
  } else if (apply) {
    const created = await stripe.webhookEndpoints.create({ url, enabled_events: STRIPE_WEBHOOK_EVENTS, api_version: "2025-08-27.basil", description: "superbowl.gg SBGG+", metadata: { [KEY]: "webhook" } });
    if (!created.secret) throw new Error("Stripe did not return a webhook secret.");
    // Stripe shows the signing secret only now, so it is saved before anything else can fail.
    saveSecret(`STRIPE_WEBHOOK_SECRET=${created.secret}`);
    note(`webhook ${url}: created (${created.id}); secret written to the secrets file`);
  } else {
    note(`webhook ${url}: would create`);
  }
}

async function setupPaypal() {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET are required.");
  const sandbox = process.env.PAYPAL_ENV === "sandbox";
  const base = sandbox ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
  note(`PayPal mode: ${sandbox ? "sandbox" : "LIVE"}`);
  const tokenResponse = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const token = ((await tokenResponse.json()) as { access_token?: string }).access_token;
  if (!tokenResponse.ok || !token) throw new Error(`PayPal OAuth failed (${tokenResponse.status}).`);
  const call = async <T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; body: T }> => {
    const response = await fetch(`${base}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) } });
    return { ok: response.ok, status: response.status, body: (await response.json().catch(() => ({}))) as T };
  };

  const productId = "SBGG-PLUS";
  const product = await call<{ id?: string }>(`/v1/catalogs/products/${productId}`);
  if (!product.ok && apply) {
    const created = await call<{ id?: string }>("/v1/catalogs/products", {
      method: "POST",
      headers: { "PayPal-Request-Id": "sbgg-plus-product" },
      body: JSON.stringify({ id: productId, name: "SBGG+ · superbowl.gg", type: "SERVICE", category: "ONLINE_SERVICES", home_url: appUrl, description: "superbowl.gg SBGG+ membership" }),
    });
    if (!created.ok) throw new Error(`PayPal product creation failed (${created.status}).`);
  }
  note(`product ${productId}: ${product.ok ? "exists" : apply ? "created" : "would create"}`);

  const plans = await call<{ plans?: Array<{ id: string; name: string; status: string }> }>(`/v1/billing/plans?product_id=${productId}&page_size=20`);
  let plan = plans.body.plans?.find((item) => item.status === "ACTIVE" && item.name === "SBGG+ Annual");
  if (!plan && apply) {
    const created = await call<{ id: string; name: string; status: string }>("/v1/billing/plans", {
      method: "POST",
      headers: { "PayPal-Request-Id": "sbgg-plus-annual-plan" },
      body: JSON.stringify({
        product_id: productId,
        name: "SBGG+ Annual",
        description: "SBGG+ membership, billed every year",
        status: "ACTIVE",
        billing_cycles: [{ frequency: { interval_unit: "YEAR", interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: (PLUS_PRICE_CENTS.ANNUAL / 100).toFixed(2), currency_code: "USD" } } }],
        payment_preferences: { auto_bill_outstanding: true, setup_fee_failure_action: "CANCEL", payment_failure_threshold: 2 },
      }),
    });
    if (!created.ok) throw new Error(`PayPal plan creation failed (${created.status}).`);
    plan = created.body;
  }
  note(`plan SBGG+ Annual: ${plan ? plan.id : "would create"}`);
  if (plan) output.push(`PAYPAL_PLAN_PLUS_ANNUAL=${plan.id}`);

  const url = `${appUrl}/api/plus/paypal/webhook`;
  const hooks = await call<{ webhooks?: Array<{ id: string; url: string }> }>("/v1/notifications/webhooks");
  let hook = hooks.body.webhooks?.find((item) => item.url === url);
  if (!hook && apply) {
    const created = await call<{ id: string; url: string }>("/v1/notifications/webhooks", {
      method: "POST",
      body: JSON.stringify({ url, event_types: PAYPAL_WEBHOOK_EVENTS.map((name) => ({ name })) }),
    });
    if (!created.ok) throw new Error(`PayPal webhook creation failed (${created.status}).`);
    hook = created.body;
  }
  note(`webhook ${url}: ${hook ? hook.id : "would create"}`);
  if (hook) output.push(`PAYPAL_WEBHOOK_ID=${hook.id}`);
}

async function main() {
  if (apply && doStripe && !secretsOut) throw new Error("--secrets-out is required with --apply.");
  if (doStripe) await setupStripe();
  if (doPaypal) await setupPaypal();
  console.log("\n# Server environment (non-secret ids):");
  for (const line of output) console.log(line);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
