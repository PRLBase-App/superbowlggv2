import { env } from "@sbgg/core";

/** Card checkout needs the secret key and both prices. */
export function stripeConfigured(): boolean {
  const e = env();
  return Boolean(e.STRIPE_SECRET_KEY && e.STRIPE_PRICE_PLUS_ANNUAL && e.STRIPE_PRICE_PLUS_LIFETIME);
}

/** PayPal checkout needs the REST app credentials and the annual plan. */
export function paypalConfigured(): boolean {
  const e = env();
  return Boolean(e.PAYPAL_CLIENT_ID && e.PAYPAL_CLIENT_SECRET && e.PAYPAL_PLAN_PLUS_ANNUAL);
}

/** SBGG+ is only advertised (header button, promos) once at least one way to pay works. */
export function plusSalesOpen(): boolean {
  return stripeConfigured() || paypalConfigured();
}
