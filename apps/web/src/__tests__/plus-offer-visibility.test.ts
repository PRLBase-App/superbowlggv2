import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPlusStatus: vi.fn(),
  getMarketplaceOffers: vi.fn(),
  getAffiliateOffers: vi.fn(),
}));
vi.mock("@/lib/plus/membership", () => ({ getPlusStatus: mocks.getPlusStatus }));
vi.mock("@/lib/data", () => ({
  getMarketplaceOffers: mocks.getMarketplaceOffers,
  getAffiliateOffers: mocks.getAffiliateOffers,
}));

import { getVisibleOffersForUser } from "@/lib/plus/offers";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getMarketplaceOffers.mockResolvedValue([{ id: "market" }]);
  mocks.getAffiliateOffers.mockResolvedValue([{ id: "affiliate" }]);
});

describe("SBGG+ server-side offer visibility", () => {
  it("returns no offers and does not query offer tables for active members", async () => {
    mocks.getPlusStatus.mockResolvedValue({ active: true, membership: { id: "membership" } });
    await expect(getVisibleOffersForUser("user_1")).resolves.toEqual({ plus: true, offers: [], affiliateOffers: [] });
    expect(mocks.getPlusStatus).toHaveBeenCalledWith("user_1");
    expect(mocks.getMarketplaceOffers).not.toHaveBeenCalled();
    expect(mocks.getAffiliateOffers).not.toHaveBeenCalled();
  });

  it("preserves both offer collections for guests and non-members", async () => {
    mocks.getPlusStatus.mockResolvedValue({ active: false, membership: null });
    await expect(getVisibleOffersForUser(null)).resolves.toEqual({ plus: false, offers: [{ id: "market" }], affiliateOffers: [{ id: "affiliate" }] });
    expect(mocks.getMarketplaceOffers).toHaveBeenCalledOnce();
    expect(mocks.getAffiliateOffers).toHaveBeenCalledOnce();
  });
});
