"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { CheckIcon, MapPinIcon, SettingsIcon, StarIcon } from "@/components/ui/Icon";
import { ListingCard } from "@/features/listings/components/ListingsCard";
import { getMyListings } from "@/features/seller/queries";
import { getLocationTree } from "@/features/listings/api";
import type { SellerListing } from "@/features/seller/types";
import { getIsAuthenticated, getServerIsAuthenticated, subscribeAuthSession } from "@/lib/auth";
import { useTranslations } from "@/il8n/LanguageProvider";
import { accountAvatarUrl, useAccountProfile } from "../profile";

type LocationNode = { id: string; nameEn: string; children?: LocationNode[] };

function findLocation(locations: LocationNode[], id: string | null): LocationNode | null {
  for (const location of locations) {
    if (location.id === id) return location;
    const nested: LocationNode | null = findLocation(location.children ?? [], id);
    if (nested) return nested;
  }
  return null;
}

export function ProfileView() {
  const t = useTranslations();
  const isAuthenticated = useSyncExternalStore(subscribeAuthSession, getIsAuthenticated, getServerIsAuthenticated);
  const profile = useAccountProfile(isAuthenticated);
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [locations, setLocations] = useState<LocationNode[]>([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    getMyListings("all")
      .then(({ items }) => setListings(items.filter((item) => item.status === "active" || item.status === "reserved")))
      .catch(() => setListings([]));
    getLocationTree().then((result) => setLocations(result as LocationNode[])).catch(() => undefined);
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">Sign in to view your profile</h1>
        <ButtonLink href="/sign-in?mode=login&next=%2Fprofile" className="mt-6">Sign in</ButtonLink>
      </div>
    );
  }

  if (!profile) return <div className="h-72 animate-pulse rounded-card bg-ink/5" />;
  const subcity = findLocation(locations, profile.subcityId);

  return (
    <div className="space-y-10">
      <section className="border-b border-border pb-8 pt-4">
        <div className="grid gap-7 md:grid-cols-[190px_1fr_auto] md:items-start">
          <Avatar name={profile.displayName} src={accountAvatarUrl(profile.avatarKey)} size="xl" />
          <div className="min-w-0 pt-2">
            <h1 className="truncate text-2xl font-semibold text-ink">{profile.displayName}</h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
              <span className="flex gap-0.5 text-border">{Array.from({ length: 5 }).map((_, index) => <StarIcon key={index} className="h-4 w-4" />)}</span>
              <span>{profile.ratingCount} reviews</span>
            </div>
            <div className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs text-ink-muted">About</p>
                <p className="mb-2 flex items-center gap-2 text-ink-muted"><MapPinIcon className="h-4 w-4" /> {[subcity?.nameEn, "Addis Ababa", "Ethiopia"].filter(Boolean).join(", ")}</p>
                <p className="leading-6 text-ink">{profile.bio || "No profile description added yet."}</p>
              </div>
              <div>
                <p className="mb-2 text-xs text-ink-muted">{t("sellerPhone.accountInfo")}</p>
                {(profile.hasGoogleIdentity || profile.emailVerifiedAt) && (
                  <p className="mb-2 flex items-center gap-2"><CheckIcon className="h-4 w-4 text-primary" /> {profile.hasGoogleIdentity ? "Google" : "Email"}</p>
                )}
                {(profile.pickupPhone || profile.phoneVerifiedAt) && (
                  <p className="flex items-center gap-2" title={profile.pickupPhone ? t("sellerPhone.confirmed") : undefined}>
                    <CheckIcon className="h-4 w-4 text-primary" /> {t("sellerPhone.number")}
                  </p>
                )}
              </div>
            </div>
          </div>
          <ButtonLink href="/settings" variant="outline" size="sm" className="justify-self-start md:justify-self-end">
            <SettingsIcon className="h-4 w-4" /> Edit profile
          </ButtonLink>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center gap-8 border-b border-border">
          <h2 className="border-b-2 border-primary px-3 pb-3 text-sm font-medium text-ink">Listings</h2>
          <span className="px-3 pb-3 text-sm text-ink-muted">Reviews ({profile.ratingCount})</span>
        </div>
        {listings.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        ) : (
          <div className="rounded-card border border-dashed border-border py-14 text-center text-sm text-ink-muted">
            You do not have any active listings yet. <Link href="/sell" className="font-medium text-primary hover:underline">Sell an item</Link>
          </div>
        )}
      </section>
    </div>
  );
}
