import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  plus: vi.fn(),
  poolCount: vi.fn(),
  poolCreate: vi.fn(),
  poolFindUnique: vi.fn(),
  poolUpdate: vi.fn(),
  memberCreate: vi.fn(),
  memberUpdate: vi.fn(),
  fieldFindUnique: vi.fn(),
  messageCount: vi.fn(),
  messageCreate: vi.fn(),
  env: { APP_URL: "https://superbowl.gg" } as Record<string, string | undefined>,
}));

vi.mock("@sbgg/db", () => ({
  prisma: {
    pool: { count: mocks.poolCount, create: mocks.poolCreate, findUnique: mocks.poolFindUnique, update: mocks.poolUpdate, delete: vi.fn() },
    poolMember: { create: mocks.memberCreate, update: mocks.memberUpdate, deleteMany: vi.fn(), delete: vi.fn() },
    poolMessage: { count: mocks.messageCount, create: mocks.messageCreate, findFirst: vi.fn(), delete: vi.fn() },
    playoffField: { findUnique: mocks.fieldFindUnique },
    season: { findFirst: vi.fn().mockResolvedValue({ year: 2026 }) },
    team: { findMany: vi.fn().mockResolvedValue([]) },
    game: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => mocks.env }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/plus/membership", () => ({ loadPlusStatus: mocks.plus }));

import { DEFAULT_BRACKET_SCORING, type FieldSeed } from "@sbgg/core";
import { POST as createPool } from "@/app/api/pools/route";
import { PATCH as updatePool } from "@/app/api/pools/[code]/route";
import { POST as joinPool } from "@/app/api/pools/[code]/members/route";
import { PATCH as markPaid } from "@/app/api/pools/[code]/members/[userId]/route";
import { PUT as savePicks } from "@/app/api/pools/[code]/picks/route";
import { POST as postMessage } from "@/app/api/pools/[code]/messages/route";
import { isPoolCode, newPoolCode } from "@/lib/pools";

const CODE = "abcd2345";
const FIELD: FieldSeed[] = (["AFC", "NFC"] as const).flatMap((conference) => [1, 2, 3, 4, 5, 6, 7].map((seed) => ({ teamId: `${conference.toLowerCase()}${seed}`, conference, seed })));
const request = (body?: unknown, origin: string | null = "https://superbowl.gg") =>
  new Request(`https://superbowl.gg/api/pools/${CODE}`, { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const params = { params: Promise.resolve({ code: CODE }) };
const member = (userId: string) => ({ userId, picks: null, tiebreaker: null, submittedAt: null, paid: false, paymentNote: null, joinedAt: new Date(), user: { id: userId, name: userId, profile: null } });
const pool = (members: string[], ownerId = "owner") => ({ id: "p1", code: CODE, type: "BRACKET", season: 2026, name: "Office", ownerId, color: null, scoring: DEFAULT_BRACKET_SCORING, description: null, owner: { id: ownerId, name: "Owner", profile: null }, members: members.map(member) });
const field = (final: boolean, lockAt: Date | null) => ({ season: 2026, seeds: FIELD, final, lockAt, updatedAt: new Date() });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "owner" } });
  mocks.plus.mockResolvedValue({ active: false });
});

describe("pool codes", () => {
  it("are 8 characters without look-alikes", () => {
    for (let i = 0; i < 50; i += 1) expect(isPoolCode(newPoolCode())).toBe(true);
    expect(isPoolCode("abcd1234")).toBe(false);
    expect(isPoolCode("ABCD2345")).toBe(false);
  });
});

describe("creating pools", () => {
  it("rejects cross-site requests and signed-out visitors", async () => {
    expect((await createPool(request({ name: "Office" }, null))).status).toBe(403);
    expect((await createPool(request({ name: "Office" }, "https://evil.example"))).status).toBe(403);
    mocks.session.mockResolvedValue(null);
    expect((await createPool(request({ name: "Office" }))).status).toBe(401);
  });

  it("lets a free account run one pool and asks for SBGG+ beyond that", async () => {
    mocks.poolCount.mockResolvedValue(0);
    mocks.poolCreate.mockResolvedValue({ code: CODE });
    const ok = await createPool(request({ name: "Office", scoring: { WC: 2, DIV: 3, CONF: 5, SB: 500 } }));
    expect(await ok.json()).toEqual({ code: CODE });
    const data = mocks.poolCreate.mock.calls[0]![0].data;
    expect(data).toMatchObject({ name: "Office", season: 2026, ownerId: "owner", members: { create: { userId: "owner" } } });
    expect(data.scoring).toEqual({ WC: 2, DIV: 3, CONF: 5, SB: 8 });
    mocks.poolCount.mockResolvedValue(1);
    const limited = await createPool(request({ name: "Second" }));
    expect(limited.status).toBe(402);
    expect((await limited.json()).code).toBe("PLUS_REQUIRED");
    mocks.plus.mockResolvedValue({ active: true });
    mocks.poolCount.mockResolvedValue(3);
    expect((await createPool(request({ name: "Third" }))).status).toBe(200);
  });
});

describe("joining", () => {
  it("caps free pools at 10 members, counting the organizer's plan", async () => {
    mocks.session.mockResolvedValue({ user: { id: "newcomer" } });
    mocks.poolFindUnique.mockResolvedValue(pool(["owner", ...Array.from({ length: 9 }, (_, i) => `m${i}`)]));
    const full = await joinPool(request(), params);
    expect(full.status).toBe(409);
    expect(mocks.plus).toHaveBeenCalledWith("owner");
    mocks.plus.mockResolvedValue({ active: true });
    expect((await joinPool(request(), params)).status).toBe(200);
    expect(mocks.memberCreate).toHaveBeenCalledWith({ data: { poolId: "p1", userId: "newcomer" } });
  });
});

describe("saving picks", () => {
  const picks = { "AFC-WC1": "afc2", "AFC-WC2": "afc6", "AFC-WC3": "afc4", "AFC-DIV1": "afc6", "AFC-DIV2": "afc2", "AFC-CONF": "afc2", "NFC-WC1": "nfc7", "NFC-WC2": "nfc3", "NFC-WC3": "nfc5", "NFC-DIV1": "nfc1", "NFC-DIV2": "nfc3", "NFC-CONF": "nfc1", SB: "afc2" };

  it("only opens once the field is final and closes at the first kickoff", async () => {
    mocks.poolFindUnique.mockResolvedValue(pool(["owner"]));
    mocks.fieldFindUnique.mockResolvedValue(field(false, null));
    expect((await (await savePicks(request({ picks }), params)).json()).code).toBe("NOT_OPEN");
    mocks.fieldFindUnique.mockResolvedValue(field(true, new Date(Date.now() - 1_000)));
    expect((await (await savePicks(request({ picks }), params)).json()).code).toBe("LOCKED");
  });

  it("requires membership", async () => {
    mocks.session.mockResolvedValue({ user: { id: "stranger" } });
    mocks.poolFindUnique.mockResolvedValue(pool(["owner"]));
    mocks.fieldFindUnique.mockResolvedValue(field(true, new Date(Date.now() + 86_400_000)));
    expect((await savePicks(request({ picks }), params)).status).toBe(403);
  });

  it("drops picks that no longer fit and marks a full bracket with tiebreaker as complete", async () => {
    mocks.poolFindUnique.mockResolvedValue(pool(["owner"]));
    mocks.fieldFindUnique.mockResolvedValue(field(true, new Date(Date.now() + 86_400_000)));
    const complete = await (await savePicks(request({ picks, tiebreaker: 47 }), params)).json();
    expect(complete).toMatchObject({ ok: true, complete: true });
    expect(mocks.memberUpdate.mock.calls[0]![0].data.submittedAt).toBeInstanceOf(Date);

    // AFC 1 seed (afc1) is not in DIV2 once the 6 seed plays it, so that pick is dropped.
    const broken = await (await savePicks(request({ picks: { ...picks, "AFC-DIV2": "afc1" }, tiebreaker: 47 }), params)).json();
    expect(broken.complete).toBe(false);
    expect(broken.picks["AFC-DIV2"]).toBeUndefined();
    expect(broken.picks["AFC-CONF"]).toBeUndefined();
    expect(broken.picks.SB).toBeUndefined();
    expect(mocks.memberUpdate.mock.calls[1]![0].data.submittedAt).toBeNull();

    const noTiebreaker = await (await savePicks(request({ picks }), params)).json();
    expect(noTiebreaker.complete).toBe(false);

    // Brackets are saved while being filled in, so partial picks must be accepted.
    const partial = await savePicks(request({ picks: { "AFC-WC1": "afc7" } }), params);
    expect(partial.status).toBe(200);
    expect((await partial.json()).picks).toEqual({ "AFC-WC1": "afc7" });
    expect((await savePicks(request({ picks: { "AFC-WC9": "afc7" } }), params)).status).toBe(400);
  });
});

describe("organizer and SBGG+ features", () => {
  it("lets only the organizer change settings, colors only with SBGG+", async () => {
    mocks.poolFindUnique.mockResolvedValue(pool(["owner", "m1"]));
    mocks.session.mockResolvedValue({ user: { id: "m1" } });
    expect((await updatePool(request({ name: "Mine now" }), params)).status).toBe(403);
    mocks.session.mockResolvedValue({ user: { id: "owner" } });
    expect((await updatePool(request({ color: "#ff0000" }), params)).status).toBe(402);
    mocks.fieldFindUnique.mockResolvedValue(field(true, new Date(Date.now() + 86_400_000)));
    expect((await updatePool(request({ name: "Office 2027", scoring: { WC: 1, DIV: 1, CONF: 1, SB: 1 } }), params)).status).toBe(200);
    mocks.fieldFindUnique.mockResolvedValue(field(true, new Date(Date.now() - 1_000)));
    expect((await updatePool(request({ scoring: { WC: 9 } }), params)).status).toBe(409);
  });

  it("keeps the payment tracker and message board for SBGG+ organizers", async () => {
    mocks.poolFindUnique.mockResolvedValue(pool(["owner", "m1"]));
    const memberParams = { params: Promise.resolve({ code: CODE, userId: "m1" }) };
    expect((await markPaid(request({ paid: true }), memberParams)).status).toBe(402);
    expect((await postMessage(request({ body: "Good luck" }), params)).status).toBe(402);
    mocks.plus.mockResolvedValue({ active: true });
    expect((await markPaid(request({ paid: true }), memberParams)).status).toBe(200);
    expect(mocks.memberUpdate).toHaveBeenCalledWith({ where: { poolId_userId: { poolId: "p1", userId: "m1" } }, data: { paid: true } });
    mocks.messageCount.mockResolvedValue(0);
    expect((await postMessage(request({ body: "Good luck" }), params)).status).toBe(200);
    mocks.messageCount.mockResolvedValue(5);
    expect((await postMessage(request({ body: "Again" }), params)).status).toBe(429);
  });
});
