import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_LICENSE_DOMAINS } from "@/lib/embed";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { parseLicenseInput, saveWidgetLicense } from "@/lib/widget-license";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  domains: z.array(z.string().max(260)).max(MAX_LICENSE_DOMAINS + 2),
  accent: z.string().max(7).nullable(),
});

/** Saves the SBGG+ widget license: up to 3 domains and an accent color. The key is created on first save. */
export async function PUT(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  const userId = session.user.id;
  if (!(await loadPlusStatus(userId)).active) return NextResponse.json({ error: "The widget license comes with SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  const input = parseLicenseInput(parsed.data);
  if (!input.ok) {
    return NextResponse.json({ error: `"${input.invalid}" can't be licensed. Use a domain you run, like example.com (up to ${MAX_LICENSE_DOMAINS}).`, code: "INVALID_DOMAIN", invalid: input.invalid }, { status: 400 });
  }
  const license = await saveWidgetLicense(userId, input.domains, input.accent);
  return NextResponse.json({ ok: true, license });
}
