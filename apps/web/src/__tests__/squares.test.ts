import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  plus: vi.fn(),
  poolCount: vi.fn(),
  poolCreate: vi.fn(),
  poolFindUnique: vi.fn(),
  boardFindUnique: vi.fn(),
  boardUpdateMany: vi.fn(),
  cellFindUnique: vi.fn(),
  cellFindMany: vi.fn(),
  cellCount: vi.fn(),
  cellCreate: vi.fn(),
  cellDelete: vi.fn(),
  cellDeleteMany: vi.fn(),
  cellUpsert: vi.fn(),
  gameFindFirst: vi.fn(),
  gameFindMany: vi.fn(),
  env: { APP_URL: "https://superbowl.gg" } as Record<string, string | undefined>,
}));

vi.mock("@sbgg/db", () => ({
  prisma: {
    pool: { count: mocks.poolCount, create: mocks.poolCreate, findUnique: mocks.poolFindUnique },
    squaresBoard: { findUnique: mocks.boardFindUnique, updateMany: mocks.boardUpdateMany },
    squaresCell: { findUnique: mocks.cellFindUnique, findMany: mocks.cellFindMany, count: mocks.cellCount, create: mocks.cellCreate, delete: mocks.cellDelete, deleteMany: mocks.cellDeleteMany, upsert: mocks.cellUpsert },
    season: { findFirst: vi.fn().mockResolvedValue({ year: 2026 }) },
    game: { findFirst: mocks.gameFindFirst, findMany: mocks.gameFindMany },
  },
}));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => mocks.env }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/plus/membership", () => ({ loadPlusStatus: mocks.plus }));

import { DEFAULT_SQUARES_PAYOUTS } from "@sbgg/core";
import { POST as createPool } from "@/app/api/pools/route";
import { POST as claim } from "@/app/api/pools/[code]/squares/route";
import { POST as draw } from "@/app/api/pools/[code]/squares/draw/route";
import { squaresAxes, squaresLocked, squaresResults, squaresWindow, type SquaresBoardRow, type SquaresCellRow } from "@/lib/squares";

const CODE = "abcd2345";
const request = (body?: unknown, origin: string | null = "https://superbowl.gg") =>
  new Request(`https://superbowl.gg/api/pools/${CODE}/squares`, { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const params = { params: Promise.resolve({ code: CODE }) };
const member = (userId: string) => ({ userId, picks: null, tiebreaker: null, submittedAt: null, paid: false, paymentNote: null, joinedAt: new Date(), user: { id: userId, name: userId, profile: null } });
const pool = (members: string[], type: "SQUARES" | "BRACKET" = "SQUARES") => ({ id: "p1", code: CODE, type, season: 2026, name: "Party", ownerId: "owner", color: null, scoring: {}, description: null, owner: { id: "owner", name: "Owner", profile: null }, members: members.map(member) });
const team = (id: string, conference: "AFC" | "NFC") => ({ id, name: id, shortName: id.toUpperCase(), abbreviation: id.toUpperCase(), slug: id, logoUrl: null, primaryColor: null, conference });
const KICKOFF = new Date(Date.now() + 3 * 86_400_000);
const game = (overrides: Record<string, unknown> = {}) => ({ id: "g1", scheduledAt: KICKOFF, status: "SCHEDULED", homeScore: 0, awayScore: 0, quarter: null, clock: null, lineScores: null, seasonType: "REG", week: 15, homeTeam: team("kc", "AFC"), awayTeam: team("sf", "NFC"), ...overrides });
const board = (overrides: Record<string, unknown> = {}) => ({ poolId: "p1", gameId: "g1", superBowl: false, maxPerPlayer: 2, reverse: false, payouts: DEFAULT_SQUARES_PAYOUTS, columnDigits: [] as number[], rowDigits: [] as number[], drawnAt: null as Date | null, createdAt: new Date(), updatedAt: new Date(), game: game(), ...overrides });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "amy" } });
  mocks.plus.mockResolvedValue({ active: false });
  mocks.poolFindUnique.mockResolvedValue(pool(["owner", "amy", "ben"]));
  mocks.boardFindUnique.mockResolvedValue(board());
  mocks.cellFindUnique.mockResolvedValue(null);
  mocks.cellFindMany.mockResolvedValue([]);
  mocks.cellCount.mockResolvedValue(0);
  mocks.gameFindMany.mockResolvedValue([]);
});

describe("creating squares pools", () => {
  beforeEach(() => {
    mocks.session.mockResolvedValue({ user: { id: "owner" } });
    mocks.poolCount.mockResolvedValue(0);
    mocks.poolCreate.mockResolvedValue({ code: CODE });
  });

  it("creates a board for an upcoming NFL game with the organizer's rules", async () => {
    mocks.gameFindFirst.mockResolvedValue({ id: "g1", season: { year: 2026 } });
    const response = await createPool(new Request("https://superbowl.gg/api/pools", { method: "POST", headers: { "Content-Type": "application/json", origin: "https://superbowl.gg" }, body: JSON.stringify({ type: "SQUARES", name: "Party", gameId: "g1", maxPerPlayer: 5, reverse: true, payouts: { Q1: 25, HALF: 25, Q3: 25, FINAL: 25 } }) }));
    expect(response.status).toBe(200);
    const data = mocks.poolCreate.mock.calls[0]![0].data;
    expect(data).toMatchObject({ type: "SQUARES", season: 2026, scoring: {} });
    expect(data.squares.create).toMatchObject({ gameId: "g1", superBowl: false, maxPerPlayer: 5, reverse: true, payouts: { Q1: 25, HALF: 25, Q3: 25, FINAL: 25 }, columnDigits: [], rowDigits: [] });
  });

  it("rejects games that are not upcoming and falls back to the default split for bad payouts", async () => {
    mocks.gameFindFirst.mockResolvedValue(null);
    const body = (extra: Record<string, unknown>) => new Request("https://superbowl.gg/api/pools", { method: "POST", headers: { "Content-Type": "application/json", origin: "https://superbowl.gg" }, body: JSON.stringify({ type: "SQUARES", name: "Party", ...extra }) });
    const rejected = await createPool(body({ gameId: "old" }));
    expect(rejected.status).toBe(400);
    expect((await rejected.json()).code).toBe("INVALID_GAME");
    // Super Bowl board before the matchup is known.
    expect((await createPool(body({ payouts: { Q1: 50, HALF: 50, Q3: 50, FINAL: 50 } }))).status).toBe(200);
    expect(mocks.poolCreate.mock.calls[0]![0].data.squares.create).toMatchObject({ gameId: null, superBowl: true, maxPerPlayer: 10, payouts: DEFAULT_SQUARES_PAYOUTS });
  });
});

describe("claiming squares", () => {
  it("only lets members of a squares pool claim valid squares", async () => {
    expect((await claim(request({ cell: 5 }, "https://evil.example"), params)).status).toBe(403);
    mocks.session.mockResolvedValue({ user: { id: "stranger" } });
    expect((await claim(request({ cell: 5 }), params)).status).toBe(403);
    mocks.session.mockResolvedValue({ user: { id: "amy" } });
    expect((await claim(request({ cell: 100 }), params)).status).toBe(400);
    mocks.poolFindUnique.mockResolvedValue(pool(["owner", "amy"], "BRACKET"));
    expect((await claim(request({ cell: 5 }), params)).status).toBe(404);
  });

  it("claims a free square, releases your own and refuses someone else's", async () => {
    const ok = await claim(request({ cell: 42 }), params);
    expect(await ok.json()).toMatchObject({ ok: true, cell: 42, owner: { userId: "amy" } });
    expect(mocks.cellCreate).toHaveBeenCalledWith({ data: { poolId: "p1", cell: 42, userId: "amy" } });

    mocks.cellFindUnique.mockResolvedValue({ userId: "amy", guestName: null });
    expect(await (await claim(request({ cell: 42 }), params)).json()).toMatchObject({ owner: null });
    expect(mocks.cellDelete).toHaveBeenCalled();

    mocks.cellFindUnique.mockResolvedValue({ userId: "ben", guestName: null });
    const taken = await claim(request({ cell: 42 }), params);
    expect(taken.status).toBe(409);
    expect((await taken.json()).code).toBe("TAKEN");
  });

  it("enforces the per-player maximum and reports a lost race as taken", async () => {
    mocks.cellCount.mockResolvedValue(2);
    const max = await claim(request({ cell: 1 }), params);
    expect(max.status).toBe(409);
    expect(await max.json()).toMatchObject({ code: "MAX_SQUARES", max: 2 });
    mocks.cellCount.mockResolvedValue(0);
    mocks.cellCreate.mockRejectedValue(new Error("Unique constraint failed"));
    expect((await (await claim(request({ cell: 1 }), params)).json()).code).toBe("TAKEN");
  });

  it("locks once the numbers are drawn or the game kicks off", async () => {
    mocks.boardFindUnique.mockResolvedValue(board({ drawnAt: new Date() }));
    expect((await (await claim(request({ cell: 1 }), params)).json()).code).toBe("LOCKED");
    mocks.boardFindUnique.mockResolvedValue(board({ game: game({ scheduledAt: new Date(Date.now() - 60_000) }) }));
    expect((await claim(request({ cell: 1 }), params)).status).toBe(409);
    // A Super Bowl board without a matchup yet stays open.
    expect(squaresLocked({ drawnAt: null, game: null })).toBe(false);
  });

  it("lets the organizer assign squares to members and names within the player limit", async () => {
    mocks.session.mockResolvedValue({ user: { id: "owner" } });
    const guest = await claim(request({ cell: 7, assign: { guestName: "Grandma" } }), params);
    expect(await guest.json()).toMatchObject({ owner: { userId: null, guestName: "Grandma" } });
    expect(mocks.cellUpsert).toHaveBeenCalledWith(expect.objectContaining({ create: { poolId: "p1", cell: 7, userId: null, guestName: "Grandma" } }));

    expect((await claim(request({ cell: 8, assign: { userId: "nobody" } }), params)).status).toBe(400);
    expect((await (await claim(request({ cell: 8, assign: null }), params)).json()).owner).toBeNull();

    // Ten different players already on the board (free pool) → an eleventh name is refused.
    mocks.cellFindMany.mockResolvedValue(Array.from({ length: 10 }, (_, index) => ({ userId: null, guestName: `Guest ${index}` })));
    const full = await claim(request({ cell: 9, assign: { guestName: "New person" } }), params);
    expect((await full.json()).code).toBe("FULL");
    // …but an existing name may take another square.
    expect((await claim(request({ cell: 9, assign: { guestName: "guest 3" } }), params)).status).toBe(200);

    mocks.session.mockResolvedValue({ user: { id: "amy" } });
    expect((await claim(request({ cell: 7, assign: null }), params)).status).toBe(403);
  });
});

describe("drawing the numbers", () => {
  it("is for the organizer, needs a claimed square and happens once", async () => {
    expect((await draw(request(), params)).status).toBe(403);
    mocks.session.mockResolvedValue({ user: { id: "owner" } });
    expect((await (await draw(request(), params)).json()).code).toBe("EMPTY");
    mocks.cellCount.mockResolvedValue(3);
    mocks.boardUpdateMany.mockResolvedValue({ count: 1 });
    const ok = await draw(request(), params);
    const body = await ok.json();
    expect([...body.columnDigits].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...body.rowDigits].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(mocks.boardUpdateMany.mock.calls[0]![0].where).toEqual({ poolId: "p1", drawnAt: null });
    mocks.boardFindUnique.mockResolvedValue(board({ drawnAt: new Date() }));
    expect((await (await draw(request(), params)).json()).code).toBe("ALREADY_DRAWN");
  });
});

describe("board results", () => {
  const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const cell = (index: number, name: string): SquaresCellRow => ({ cell: index, userId: null, guestName: name, user: null });

  it("uses AFC columns on Super Bowl boards and away columns otherwise", () => {
    const sb = squaresAxes(board({ superBowl: true, game: game({ homeTeam: team("sf", "NFC"), awayTeam: team("kc", "AFC") }) }) as unknown as SquaresBoardRow);
    expect([sb.column.label, sb.row.label, sb.homeIsColumn]).toEqual(["KC", "SF", false]);
    const pending = squaresAxes(board({ superBowl: true, game: null }) as unknown as SquaresBoardRow);
    expect([pending.column.label, pending.row.label]).toEqual(["AFC", "NFC"]);
    const regular = squaresAxes(board() as unknown as SquaresBoardRow);
    expect([regular.column.label, regular.row.label]).toEqual(["SF", "KC"]);
  });

  it("names quarter winners and the live square", () => {
    // Away (columns) SF 3 after Q1, home (rows) KC 0; now in Q2 at SF 10 – KC 7.
    const live = board({ drawnAt: new Date(), columnDigits: DIGITS, rowDigits: DIGITS, game: game({ status: "LIVE", quarter: 2, clock: "8:12", awayScore: 10, homeScore: 7, lineScores: { home: [0, 7], away: [3, 7] } }) });
    const { results, live: liveCell } = squaresResults(live as unknown as SquaresBoardRow, [cell(3, "Amy")]);
    expect(results).toEqual([expect.objectContaining({ period: "Q1", column: 3, row: 0, cell: 3, winner: "Amy", share: 20 })]);
    expect(liveCell).toBe(70);
  });

  it("only offers games between 30 minutes and 3 weeks out", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    expect(squaresWindow(new Date("2026-12-08T12:20:00Z"), now)).toBe(false);
    expect(squaresWindow(new Date("2026-12-10T12:00:00Z"), now)).toBe(true);
    expect(squaresWindow(new Date("2027-01-10T12:00:00Z"), now)).toBe(false);
  });
});
