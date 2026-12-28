import { apiRequest } from "@/lib/api";
import type { Listing, ListingCondition, ListingStatus } from "@/features/listings/types";

type PublicProfile = {
  id: string;
  displayName: string;
  avatarKey: string | null;
  bio: string | null;
  city: { id: string; nameEn: string; nameAm: string } | null;
  subcity: { id: string; nameEn: string; nameAm: string } | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  pickupPhoneConfirmed: boolean;
  googleVerified: boolean;
  ratingAvg: number;
  ratingCount: number;
  memberSince: string;
};

type PublicListing = {
  id: string;
  sellerId: string;
  categoryId: string;
  title: string;
  description: string;
  condition: string;
  priceCents: number;
  isNegotiable: boolean;
  attributes: Record<string, unknown> | null;
  landmark: string | null;
  status: string;
  publishedAt: string | null;
  createdAt: string;
  viewCount: number;
  saveCount: number;
  category: { id: string; nameEn: string };
  city: { nameEn: string };
  subcity: { nameEn: string } | null;
  images: Array<{ id: string; storageKey: string; width: number | null; height: number | null }>;
};

export type PublicSellerProfile = PublicProfile & { avatarUrl?: string; listings: Listing[] };

function assetUrl(storageKey: string | null | undefined) {
  if (!storageKey) return undefined;
  if (/^https?:\/\//.test(storageKey) || storageKey.startsWith("/")) return storageKey;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api").replace(/\/$/, "");
  const storageBase = process.env.NEXT_PUBLIC_STORAGE_BASE_URL?.replace(/\/$/, "") ?? `${apiBase}/storage`;
  return `${storageBase}/${storageKey}`;
}

function mapCondition(value: string): ListingCondition {
  const condition = value.toLowerCase();
  return (condition === "poor" ? "fair" : condition) as ListingCondition;
}

function mapListing(value: PublicListing, profile: PublicProfile): Listing {
  const attributes = Object.fromEntries(
    Object.entries(value.attributes ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
  return {
    id: value.id,
    title: value.title,
    description: value.description,
    priceCents: value.priceCents,
    isNegotiable: value.isNegotiable,
    acceptsSwap: value.attributes?.acceptsSwap === true,
    condition: mapCondition(value.condition),
    status: value.status.toLowerCase() as ListingStatus,
    categoryId: value.categoryId,
    categoryName: value.category.nameEn,
    city: value.city.nameEn,
    subcity: value.subcity?.nameEn ?? value.city.nameEn,
    landmark: value.landmark ?? undefined,
    images: value.images.map((image) => ({
      id: image.id,
      url: assetUrl(image.storageKey) ?? "/image/logo.png",
      width: image.width ?? 1200,
      height: image.height ?? 900,
    })),
    seller: {
      id: profile.id,
      handle: profile.id,
      displayName: profile.displayName,
      avatarUrl: assetUrl(profile.avatarKey),
      city: value.city.nameEn,
      subcity: value.subcity?.nameEn ?? value.city.nameEn,
      ratingAvg: profile.ratingAvg,
      ratingCount: profile.ratingCount,
      responseRate: 0,
      responseTime: "",
      memberSince: profile.memberSince,
      isVerified: profile.emailVerified || profile.phoneVerified || profile.googleVerified,
    },
    publishedAt: value.publishedAt ?? value.createdAt,
    viewCount: value.viewCount,
    saveCount: value.saveCount,
    promotion: null,
    attributes,
  };
}

export async function getPublicSellerProfile(userId: string): Promise<PublicSellerProfile> {
  const response = await apiRequest<{
    success: true;
    data: { profile: PublicProfile; listings: PublicListing[] };
  }>(`/users/${encodeURIComponent(userId)}`, { next: { revalidate: 60 } });
  return {
    ...response.data.profile,
    avatarUrl: assetUrl(response.data.profile.avatarKey),
    listings: response.data.listings.map((listing) => mapListing(listing, response.data.profile)),
  };
}
