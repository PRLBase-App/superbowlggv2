import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { hermesErrorResponse, verifyHermesRequest } from "@/lib/hermes-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await verifyHermesRequest(request, "editorial:read");
    const jobs = await prisma.editorialJob.findMany({
      where: { status: { in: ["PENDING", "RETRY"] }, attempts: { lt: 3 } },
      select: { id: true, gameId: true, type: true, evidenceVersion: true, evidence: true, status: true, attempts: true, createdAt: true },
      orderBy: { createdAt: "asc" }, take: 20,
    });
    return NextResponse.json({ jobs }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return hermesErrorResponse(error); }
}
