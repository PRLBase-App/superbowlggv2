import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { Prisma, prisma } from "@sbgg/db";
import { HermesRequestError, hermesErrorResponse, verifyHermesRequest } from "@/lib/hermes-auth";
import { editorialSubmissionSchema, validateEditorialSubmission, type EvidenceBundle } from "@/lib/editorial-validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function titleOverlap(a: string, b: string): number {
  const words = (value: string) => new Set(value.toLowerCase().match(/[a-z]{3,}/g) ?? []);
  const first = words(a);
  const second = words(b);
  return [...first].filter((word) => second.has(word)).length / Math.max(1, new Set([...first, ...second]).size);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const raw = await request.text();
    await verifyHermesRequest(request, "editorial:submit", raw);
    const { id } = await params;
    let payload: Record<string, unknown>;
    try { payload = JSON.parse(raw) as Record<string, unknown>; }
    catch { throw new HermesRequestError(400, "Invalid JSON"); }
    const job = await prisma.editorialJob.findUnique({ where: { id }, include: { article: true } });
    if (!job) throw new HermesRequestError(404, "Editorial job not found");
    if (job.status === "PUBLISHED" && job.articleId) return NextResponse.json({ ok: true, articleId: job.articleId, published: true });
    if (job.status !== "CLAIMED" || payload.agent !== job.agent) throw new HermesRequestError(409, "Job is not claimed by this agent");
    if (payload.evidenceVersion !== job.evidenceVersion) throw new HermesRequestError(409, "Evidence changed; reload job");
    if (payload.errorClass === "provider_unavailable" || payload.errorClass === "quota") {
      const status = job.agent === "codex" && job.attempts === 1 ? "RETRY" : "FAILED";
      await prisma.editorialJob.update({ where: { id }, data: { status, error: String(payload.errorClass), claimedAt: null } });
      return NextResponse.json({ ok: false, status });
    }
    const parsed = editorialSubmissionSchema.safeParse(payload);
    if (!parsed.success) throw new HermesRequestError(400, parsed.error.issues[0]?.message ?? "Invalid article");
    const input = parsed.data;
    const bundle = job.evidence as EvidenceBundle;
    const errors = validateEditorialSubmission(input, bundle, job.type);
    const similar = await prisma.article.findMany({ where: { status: "PUBLISHED", id: { not: job.articleId ?? undefined } }, select: { id: true, title: true, slug: true }, orderBy: { publishedAt: "desc" }, take: 50 });
    if (similar.some((article) => article.slug === input.slug || titleOverlap(article.title, input.title) > 0.85)) errors.push("Article is too similar to an existing publication");
    const slugOwner = await prisma.article.findUnique({ where: { slug: input.slug }, select: { id: true } });
    if (slugOwner && slugOwner.id !== job.articleId) errors.push("Article slug is already in use");
    const author = await prisma.articleAuthor.upsert({
      where: { slug: "superbowl-gg-editorial" }, update: {},
      create: { slug: "superbowl-gg-editorial", name: "Superbowl.gg Editorial", type: "ORGANIZATION", bio: "Source-backed NFL analysis from the Superbowl.gg editorial desk." },
    });
    const flag = await prisma.featureFlag.findUnique({ where: { key: "editorial.autoPublish" }, select: { enabled: true } });
    const publish = errors.length === 0 && flag?.enabled === true;
    const status = publish ? "PUBLISHED" : "DRAFT";
    const articleData = {
      slug: slugOwner && slugOwner.id !== job.articleId ? `${job.gameId}-${job.type.toLowerCase()}-review` : input.slug,
      title: input.title, excerpt: input.excerpt, body: input.body,
      category: job.type === "RECAP" ? "Game Recap" : "Game Preview", tags: input.tags,
      status: status as "PUBLISHED" | "DRAFT", authorId: author.id,
      sourceLinks: input.sourceLinks as Prisma.InputJsonValue,
      publishedAt: publish ? new Date() : null,
    };
    const article = await prisma.$transaction(async (tx) => {
      const saved = job.articleId
        ? await tx.article.update({ where: { id: job.articleId }, data: articleData })
        : await tx.article.create({ data: articleData });
      await tx.articleGame.upsert({ where: { gameId_role: { gameId: job.gameId, role: job.type } }, create: { gameId: job.gameId, role: job.type, articleId: saved.id }, update: { articleId: saved.id } });
      await tx.editorialJob.update({ where: { id }, data: { status, articleId: saved.id, error: errors.length ? errors.join("; ").slice(0, 2000) : null, claimedAt: null } });
      return saved;
    });
    if (publish) {
      revalidatePath(`/blog/${article.slug}`);
      revalidatePath(`/games/${job.gameId}`);
      revalidatePath("/blog");
      revalidatePath("/sitemap-blog.xml");
      revalidatePath("/blog/feed.xml");
    }
    return NextResponse.json({ ok: errors.length === 0, articleId: article.id, published: publish, status, errors });
  } catch (error) { return hermesErrorResponse(error); }
}
