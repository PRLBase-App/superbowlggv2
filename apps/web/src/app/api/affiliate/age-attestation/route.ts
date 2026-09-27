import { NextResponse } from "next/server";
import { env } from "@sbgg/core";
import { ADULT_ATTESTATION_COOKIE, createAdultAttestation } from "@/lib/adult-attestation";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export async function POST(request: Request) {
  const form = await request.formData();
  const slug = String(form.get("offer") ?? "");
  const placement = String(form.get("placement") ?? "");
  const configuration = env();
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return NextResponse.redirect(new URL("/marketplace", configuration.APP_URL), 303);
  if (form.get("confirm") !== "yes") {
    const restricted = new URL("/offer-restricted", configuration.APP_URL);
    restricted.searchParams.set("offer", slug);
    restricted.searchParams.set("reason", "You must confirm that you are 21 or older before opening this offer.");
    return NextResponse.redirect(restricted, 303);
  }

  const destination = new URL(`/go/${slug}`, configuration.APP_URL);
  if (/^[a-z0-9_-]{1,80}$/i.test(placement)) destination.searchParams.set("p", placement);
  const expiresAt = Date.now() + THIRTY_DAYS_SECONDS * 1_000;
  const response = NextResponse.redirect(destination, 303);
  response.cookies.set(ADULT_ATTESTATION_COOKIE, createAdultAttestation(configuration.AUTH_SECRET, expiresAt), {
    httpOnly: true,
    secure: configuration.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: THIRTY_DAYS_SECONDS,
  });
  return response;
}
