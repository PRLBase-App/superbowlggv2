import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class KnownRequestError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  }
  return { prisma: {} as any, KnownRequestError };
});

vi.mock("@sbgg/db", () => ({
  prisma: mocks.prisma,
  Prisma: {
    PrismaClientKnownRequestError: mocks.KnownRequestError,
    TransactionIsolationLevel: { Serializable: "Serializable" },
  },
}));

import { recordAffiliateClick, recordAffiliateConversion, redeemMarketplaceOffer } from "./service";

type State = {
  offer: any;
  balance: number;
  redemptions: any[];
  walletTransactions: any[];
};

function installStore(overrides: Partial<State> = {}) {
  const state: State = {
    offer: {
      id: "offer-1",
      slug: "test-reward",
      title: "Test reward",
      status: "ACTIVE",
      coinPrice: 50,
      inventory: 1,
      promoCode: "PROMO",
      destinationUrl: "https://partner.example/reward",
      startAt: null,
      endAt: null,
    },
    balance: 100,
    redemptions: [],
    walletTransactions: [],
    ...overrides,
  };
  const tx = {
    marketplaceOffer: {
      findUnique: vi.fn(async () => state.offer),
      updateMany: vi.fn(async () => {
        if (state.offer.inventory == null || state.offer.inventory <= 0) return { count: 0 };
        state.offer.inventory -= 1;
        return { count: 1 };
      }),
    },
    marketplaceRedemption: {
      findUnique: vi.fn(async ({ where }: any) => state.redemptions.find(item => item.userId === where.userId_offerId.userId && item.offerId === where.userId_offerId.offerId) ?? null),
      create: vi.fn(async ({ data }: any) => {
        const redemption = { id: `redemption-${state.redemptions.length + 1}`, ...data };
        state.redemptions.push(redemption);
        return redemption;
      }),
    },
    wallet: {
      findUnique: vi.fn(async ({ where }: any) => where.userId ? { id: `wallet-${where.userId}`, userId: where.userId, balance: state.balance } : null),
      update: vi.fn(async ({ data }: any) => { state.balance = data.balance; return { balance: state.balance }; }),
    },
    walletTransaction: {
      create: vi.fn(async ({ data }: any) => { state.walletTransactions.push(data); return data; }),
    },
  };
  mocks.prisma.$transaction = vi.fn(async (operation: (client: typeof tx) => Promise<unknown>) => operation(tx));
  mocks.prisma.marketplaceRedemption = {
    findFirst: vi.fn(async () => state.redemptions[0] ? { ...state.redemptions[0], offer: state.offer } : null),
  };
  return state;
}

beforeEach(() => {
  for (const key of Object.keys(mocks.prisma)) delete mocks.prisma[key];
});

describe("rewards store redemption", () => {
  it("allows only one parallel redemption of the last inventory item", async () => {
    const state = installStore();
    const results = await Promise.all([
      redeemMarketplaceOffer("user-1", "test-reward"),
      redeemMarketplaceOffer("user-2", "test-reward"),
    ]);
    expect(results.filter(result => result.ok)).toHaveLength(1);
    expect(results.filter(result => result.error === "Sold out")).toHaveLength(1);
    expect(state.balance).toBe(50);
    expect(state.redemptions).toHaveLength(1);
    expect(state.walletTransactions).toHaveLength(1);
  });

  it("does not debit coins for a sold-out reward", async () => {
    const state = installStore({ offer: { ...installStore().offer, inventory: 0 } });
    await expect(redeemMarketplaceOffer("user-1", "test-reward")).resolves.toEqual({ ok: false, error: "Sold out" });
    expect(state.balance).toBe(100);
    expect(state.redemptions).toHaveLength(0);
    expect(state.walletTransactions).toHaveLength(0);
  });

  it("returns an existing reward after the offer is archived", async () => {
    const prior = { id: "redemption-1", userId: "user-1", offerId: "offer-1", promoCode: "PROMO", coinsSpent: 50 };
    const base = installStore();
    const state = installStore({ offer: { ...base.offer, status: "ARCHIVED", inventory: 0 }, redemptions: [prior] });
    await expect(redeemMarketplaceOffer("user-1", "test-reward")).resolves.toEqual({
      ok: true,
      promoCode: "PROMO",
      destinationUrl: "https://partner.example/reward",
      duplicate: true,
    });
    expect(state.balance).toBe(100);
  });

  it("turns a concurrent unique-key race into the prior successful redemption", async () => {
    const state = installStore({ redemptions: [{ id: "redemption-1", userId: "user-1", offerId: "offer-1", promoCode: "PROMO" }] });
    mocks.prisma.$transaction = vi.fn(async () => { throw new mocks.KnownRequestError("P2002"); });
    await expect(redeemMarketplaceOffer("user-1", "test-reward")).resolves.toMatchObject({ ok: true, duplicate: true, promoCode: "PROMO" });
    expect(mocks.prisma.marketplaceRedemption.findFirst).toHaveBeenCalledOnce();
    expect(state.balance).toBe(100);
  });
});

describe("affiliate tracking safeguards", () => {
  function installAffiliateStore(overrides: Record<string, unknown> = {}) {
    const offer = {
      id: "affiliate-offer-1",
      partnerId: "partner-1",
      slug: "licensed-offer",
      destinationUrl: "https://partner.example/signup?campaign=nfl",
      geoRestrictions: JSON.stringify({ allowedCountries: ["US"] }),
      minimumAge: 21,
      status: "ACTIVE",
      startAt: null,
      endAt: null,
      partner: { id: "partner-1", active: true, approvedAt: new Date(), clickIdParam: "subid" },
      ...overrides,
    };
    mocks.prisma.affiliateOffer = {
      findUnique: vi.fn(async ({ where }: any) => where.slug === offer.slug ? offer : null),
    };
    mocks.prisma.featureFlag = { findUnique: vi.fn(async () => ({ enabled: true })) };
    mocks.prisma.affiliateClick = {
      create: vi.fn(async ({ data }: any) => ({ id: "click-1", ...data })),
      findUnique: vi.fn(async ({ where }: any) => where.id === "click-1" ? { id: "click-1", offerId: offer.id, partnerId: offer.partnerId, userId: null } : null),
    };
    mocks.prisma.affiliateConversion = {
      create: vi.fn(),
      upsert: vi.fn(),
    };
    return offer;
  }

  it("requires an approved partner before an offer can produce a click", async () => {
    installAffiliateStore({ partner: { active: true, approvedAt: null, clickIdParam: "subid" } });
    await expect(recordAffiliateClick({ offerSlug: "licensed-offer", visitor: { country: "US", age: 21 } })).resolves.toBeNull();
    expect(mocks.prisma.affiliateClick.create).not.toHaveBeenCalled();
  });

  it("keeps every direct redirect disabled behind the affiliate feature flag", async () => {
    installAffiliateStore();
    mocks.prisma.featureFlag.findUnique.mockResolvedValue({ enabled: false });
    await expect(recordAffiliateClick({ offerSlug: "licensed-offer", visitor: { country: "US", age: 21 } })).resolves.toBeNull();
    expect(mocks.prisma.affiliateClick.create).not.toHaveBeenCalled();
  });

  it("records attribution and passes the internal click id to a safe HTTPS destination", async () => {
    installAffiliateStore();
    const result = await recordAffiliateClick({ offerSlug: "licensed-offer", visitor: { country: "us", age: 21 }, placementKey: "standings_inline" });
    expect(result).toMatchObject({ allowed: true, clickId: "click-1" });
    expect(new URL(result!.destinationUrl).searchParams.get("subid")).toBe("click-1");
    expect(mocks.prisma.affiliateClick.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ country: "US", placementKey: "standings_inline" }) }));
  });

  it("fails closed for invalid or non-HTTPS partner destinations", async () => {
    installAffiliateStore({ destinationUrl: "http://partner.example/signup" });
    await expect(recordAffiliateClick({ offerSlug: "licensed-offer", visitor: { country: "US", age: 21 } })).resolves.toBeNull();
    expect(mocks.prisma.affiliateClick.create).not.toHaveBeenCalled();
  });

  it("namespaces idempotent conversion references by partner", async () => {
    installAffiliateStore();
    await recordAffiliateConversion({ clickId: "click-1", source: "CSV", externalRef: "conversion-9", amount: 12.5, currency: "USD", status: "CONFIRMED" });
    expect(mocks.prisma.affiliateConversion.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { externalRef: "partner-1:conversion-9" },
      create: expect.objectContaining({ clickId: "click-1", partnerId: "partner-1", amount: 12.5 }),
    }));
  });
});
