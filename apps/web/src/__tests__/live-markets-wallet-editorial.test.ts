import { describe, expect, it } from "vitest";
import type { PlayerGameStats } from "@sbgg/db";
import { Wallet } from "ethers";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { playerStatColumns } from "@/lib/player-stats";
import { liveFreshness } from "@/lib/live-freshness";
import { liveEventCursorTime, mergeLiveEventPage } from "@/lib/live-event-page";
import { mergeLiveUpdates } from "@/components/live-game-poller";
import { validMarketIdentity } from "@/lib/external-market-mapping";
import { normalizeWalletAddress, verifyWalletChallenge, walletChallengeMessage } from "@/lib/wallet-link";
import { editorialClaimAllowed, validateEditorialSubmission, type EditorialSubmission, type EvidenceBundle } from "@/lib/editorial-validation";

const row = (values: Partial<PlayerGameStats>) => values as PlayerGameStats;

describe("observed player stats", () => {
  it("keeps a measured zero and never converts a missing observation to zero", () => {
    const yards = playerStatColumns("QB").find((column) => column.label === "Pass yds")!;
    const rate = playerStatColumns("QB").find((column) => column.label === "Comp %")!;
    expect(yards.value([row({ passingYards: 0 })])).toBe(0);
    expect(yards.value([row({ passingYards: 0 }), row({ passingYards: null })])).toBeNull();
    expect(rate.value([row({ completions: 0, attempts: 2 })])).toBe(0);
    expect(rate.value([row({ completions: 0, attempts: 0 })])).toBeNull();
  });

  it("selects position-specific observed fields", () => {
    expect(playerStatColumns("WR").map((column) => column.label)).toContain("Targets");
    expect(playerStatColumns("DE").map((column) => column.label)).toContain("TFL");
    expect(playerStatColumns("K").map((column) => column.label)).toContain("FG long");
    expect(playerStatColumns("P").map((column) => column.label)).toContain("Punts");
    expect(playerStatColumns("KR").map((column) => column.label)).toContain("Kick returns");
  });
});

describe("live and market safety", () => {
  it("labels 2-minute and 10-minute freshness boundaries", () => {
    const now = new Date("2026-09-28T10:00:00Z");
    expect(liveFreshness("LIVE", new Date(now.getTime() - 119_999), now)).toBe("Live");
    expect(liveFreshness("LIVE", new Date(now.getTime() - 120_000), now)).toBe("Delayed");
    expect(liveFreshness("LIVE", new Date(now.getTime() - 600_001), now)).toBe("Updates temporarily unavailable");
  });

  it("merges later live pages and provider corrections without duplicates", () => {
    const first = { id: "play-1", observedAt: "2026-09-28T10:00:00.000Z", revision: 0 };
    const corrected = { id: "play-1", observedAt: "2026-09-28T10:02:00.000Z", revision: 1 };
    const next = { id: "play-2", observedAt: "2026-09-28T10:01:00.000Z", revision: 0 };
    expect(mergeLiveUpdates([first], [next, corrected])).toEqual([next, corrected]);
  });

  it("pages corrected events by correction time while preserving first observation", () => {
    const first: { id: string; observedAt: Date; correctedAt: Date | null } = { id: "play-1", observedAt: new Date("2026-09-28T10:00:00Z"), correctedAt: null };
    const next: typeof first = { id: "play-2", observedAt: new Date("2026-09-28T10:01:00Z"), correctedAt: null };
    const correction = { ...first, correctedAt: new Date("2026-09-28T10:02:00Z") };
    expect(mergeLiveEventPage([next], [correction])).toEqual([next, correction]);
    expect(liveEventCursorTime(correction).toISOString()).toBe("2026-09-28T10:02:00.000Z");
    expect(correction.observedAt.toISOString()).toBe("2026-09-28T10:00:00.000Z");
  });

  it("rejects malformed token IDs and lookalike domains", () => {
    expect(validMarketIdentity("POLYMARKET", "12345678901234567890", "https://polymarket.com/event/nfl")).toBe(true);
    expect(validMarketIdentity("POLYMARKET", "12345678901234567890", "https://fakepolymarket.com/nfl")).toBe(false);
    expect(validMarketIdentity("DFLOW", "11111111111111111111111111111111", "https://dflow.net/proof")).toBe(true);
    expect(validMarketIdentity("DFLOW", "11111111111111111111111111111111", "https://dflow.net.evil.test/")).toBe(false);
  });
});

describe("wallet ownership", () => {
  it("accepts a matching EVM signature and rejects another address", async () => {
    const wallet = Wallet.createRandom();
    const address = normalizeWalletAddress("EVM", wallet.address)!;
    const message = walletChallengeMessage({ chain: "EVM", address, nonce: "abc123456789", origin: "https://superbowl.gg", issuedAt: new Date("2026-09-28T10:00:00Z"), expiresAt: new Date("2026-09-28T10:05:00Z"), chainId: 137 });
    const signature = await wallet.signMessage(message);
    expect(verifyWalletChallenge("EVM", address, message, signature)).toBe(true);
    expect(verifyWalletChallenge("EVM", "0x0000000000000000000000000000000000000001", message, signature)).toBe(false);
  });

  it("accepts a matching Solana signature and rejects altered text", () => {
    const keypair = nacl.sign.keyPair();
    const address = bs58.encode(keypair.publicKey);
    const message = walletChallengeMessage({ chain: "SOLANA", address, nonce: "abc123456789", origin: "https://superbowl.gg", issuedAt: new Date("2026-09-28T10:00:00Z"), expiresAt: new Date("2026-09-28T10:05:00Z") });
    const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), keypair.secretKey));
    expect(normalizeWalletAddress("SOLANA", address)).toBe(address);
    expect(verifyWalletChallenge("SOLANA", address, message, signature)).toBe(true);
    expect(verifyWalletChallenge("SOLANA", address, `${message} altered`, signature)).toBe(false);
  });
});

describe("evidence-bound editorial", () => {
  it("permits AGY as the sole writer for new jobs and legacy retries", () => {
    expect(editorialClaimAllowed("PENDING", 0, "agy")).toBe(true);
    expect(editorialClaimAllowed("PENDING", 0, "codex")).toBe(false);
    expect(editorialClaimAllowed("RETRY", 1, "agy")).toBe(true);
    expect(editorialClaimAllowed("RETRY", 2, "agy")).toBe(true);
    expect(editorialClaimAllowed("RETRY", 3, "agy")).toBe(false);
    expect(editorialClaimAllowed("CLAIMED", 1, "agy")).toBe(false);
  });
  const bundle: EvidenceBundle = {
    gameId: "game1234567890", status: "FINAL", boxScoreAvailable: true, playsAvailable: false,
    teams: { home: { name: "Home Team", slug: "home-team" }, away: { name: "Away Team", slug: "away-team" } },
    sources: [{ title: "Game", url: "https://superbowl.gg/games/game1234567890" }, { title: "NFL", url: "https://www.nfl.com/schedules/" }],
    facts: [{ id: "score.home", value: 20 }],
  };
  const article = {
    agent: "agy", evidenceVersion: "a".repeat(64), title: "An evidence-backed game recap", slug: "evidence-backed-game-recap",
    excerpt: "A clear source-backed report on the completed game and its context.",
    body: "The home team scored 20 points. [[E:score.home]]\n[Game](/games/game1234567890) [Home](/nfl/teams/home-team) [Away](/nfl/teams/away-team)",
    tags: ["NFL"], sourceLinks: bundle.sources,
  } as EditorialSubmission;

  it("accepts measured claims and rejects uncited numbers or unknown sources", () => {
    expect(validateEditorialSubmission(article, bundle, "RECAP")).toEqual([]);
    expect(validateEditorialSubmission({ ...article, body: article.body.replace("20", "21") }, bundle, "RECAP")).toContain("Number 21 on line 1 lacks matching evidence");
    expect(validateEditorialSubmission({ ...article, sourceLinks: [{ title: "Unknown", url: "https://example.com" }] }, bundle, "RECAP")).toContain("Source is outside the evidence bundle: https://example.com");
  });

  it("accepts the day of an ISO kickoff date when that exact fact is cited", () => {
    const dated = { ...bundle, facts: [...bundle.facts, { id: "game.kickoff", value: "2026-09-29T00:15:00.000Z" }] };
    const body = "Kickoff is September 29, 2026 at 00:15 UTC. [[E:game.kickoff]]\n[Game](/games/game1234567890) [Home](/nfl/teams/home-team) [Away](/nfl/teams/away-team)";
    expect(validateEditorialSubmission({ ...article, body }, dated, "RECAP")).toEqual([]);
  });

  it("does not treat digits in a team name as a score source", () => {
    const named = { ...bundle, facts: [...bundle.facts, { id: "team.name", value: "San Francisco 49ers" }] };
    const body = "The team scored 49 points. [[E:team.name]]\n[Game](/games/game1234567890) [Home](/nfl/teams/home-team) [Away](/nfl/teams/away-team)";
    expect(validateEditorialSubmission({ ...article, body }, named, "RECAP")).toContain("Number 49 on line 1 lacks matching evidence");
  });

  it("blocks recaps without postgame box score or plays", () => {
    expect(validateEditorialSubmission(article, { ...bundle, boxScoreAvailable: false }, "RECAP")).toContain("Recap evidence is incomplete");
  });

  it("keeps preview publication free of postgame-data filler and overlong copy", () => {
    expect(validateEditorialSubmission({ ...article, body: `${article.body}\nPlayer box scores are unavailable in this evidence bundle.` }, bundle, "PREVIEW"))
      .toContain("Preview should not discuss absent postgame data");
    expect(validateEditorialSubmission({ ...article, body: `${article.body} ${"context ".repeat(751)}` }, bundle, "PREVIEW"))
      .toContain("Article exceeds the 750-word editorial limit");
  });
});
