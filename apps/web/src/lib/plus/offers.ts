import { getAffiliateOffers, getMarketplaceOffers } from "@/lib/data";
import { getPlusStatus } from "@/lib/plus/membership";

type OfferCollections = {
  plus: boolean;
  offers: Awaited<ReturnType<typeof getMarketplaceOffers>>;
  affiliateOffers: Awaited<ReturnType<typeof getAffiliateOffers>>;
};

/** SBGG+ promises no marketplace or affiliate offers; redemption history is handled separately. */
export async function getVisibleOffersForUser(userId: string | null | undefined): Promise<OfferCollections> {
  const { active } = await getPlusStatus(userId);
  if (active) return { plus: true, offers: [], affiliateOffers: [] };
  const [offers, affiliateOffers] = await Promise.all([getMarketplaceOffers(), getAffiliateOffers()]);
  return { plus: false, offers, affiliateOffers };
}
