import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { HermesRequestError, hermesErrorResponse, verifyHermesRequest } from "@/lib/hermes-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const raw = await request.text();
    await verifyHermesRequest(request, "editorial:claim", raw);
    const { id } = await params;
    let body: { agent?: string; evidenceVersion?: string };
    try { body = JSON.parse(raw) as typeof body; }
    catch { throw new HermesRequestError(400, "Invalid JSON"); }
    const job = await prisma.editorialJob.findUnique({ where: { id } });
    if (!job) throw new HermesRequestError(404, "Editorial job not found");
    if (body.evidenceVersion !== job.evidenceVersion) throw new HermesRequestError(409, "Evidence changed; reload job");
    if (job.status === "PENDING" && body.agent !== "codex") throw new HermesRequestError(409, "Codex has first claim");
    if (job.status === "RETRY" && (body.agent !== "agy" || job.attempts !== 1)) throw new HermesRequestError(409, "One AGY fallback is available");
    if (!["PENDING", "RETRY"].includes(job.status)) throw new HermesRequestError(409, "Job is not claimable");
    const claimed = await prisma.editorialJob.updateMany({
      where: { id, status: job.status, evidenceVersion: job.evidenceVersion },
      data: { status: "CLAIMED", agent: body.agent, claimedAt: new Date(), attempts: { increment: 1 }, error: null },
    });
    if (claimed.count !== 1) throw new HermesRequestError(409, "Job was claimed elsewhere");
    return NextResponse.json({ id, type: job.type, evidenceVersion: job.evidenceVersion, evidence: job.evidence });
  } catch (error) { return hermesErrorResponse(error); }
}
