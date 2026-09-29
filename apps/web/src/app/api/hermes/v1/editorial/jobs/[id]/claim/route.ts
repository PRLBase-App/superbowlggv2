import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { HermesRequestError, hermesErrorResponse, verifyHermesRequest } from "@/lib/hermes-auth";
import { editorialClaimAllowed } from "@/lib/editorial-validation";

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
    if (!editorialClaimAllowed(job.status, job.attempts, body.agent)) throw new HermesRequestError(409, "Job is not claimable by AGY");
    const claimed = await prisma.editorialJob.updateMany({
      where: { id, status: job.status, evidenceVersion: job.evidenceVersion },
      data: { status: "CLAIMED", agent: body.agent, claimedAt: new Date(), attempts: { increment: 1 }, error: null },
    });
    if (claimed.count !== 1) throw new HermesRequestError(409, "Job was claimed elsewhere");
    return NextResponse.json({ id, type: job.type, evidenceVersion: job.evidenceVersion, evidence: job.evidence });
  } catch (error) { return hermesErrorResponse(error); }
}
