import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Container } from "@/components/layout/Container";
import { CheckIcon, MapPinIcon } from "@/components/ui/Icon";
import { ListingCard } from "@/features/listings/components/ListingsCard";
import { RatingStars } from "@/features/reviews/components/RatingsStars";
import { getPublicSellerProfile } from "@/features/profiles/api";
import { ApiError } from "@/lib/api";

type SellerProfilePageProps = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: SellerProfilePageProps): Promise<Metadata> {
  const { handle } = await params;
  const seller = await getPublicSellerProfile(handle).catch(() => null);
  return seller
    ? { title: `${seller.displayName} — Merkeb Market`, description: seller.bio ?? `View ${seller.displayName}'s marketplace listings.` }
    : { title: "Seller not found — Merkeb Market" };
}

export default async function SellerProfilePage({ params }: SellerProfilePageProps) {
  const { handle } = await params;
  let seller;
  try {
    seller = await getPublicSellerProfile(handle);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const location = [seller.subcity?.nameEn, seller.city?.nameEn, "Ethiopia"].filter(Boolean).join(", ");

  return (
    <Container className="space-y-10 px-4 py-8 sm:py-10">
      <section className="border-b border-border pb-8">
        <div className="grid gap-7 md:grid-cols-[190px_1fr] md:items-start">
          <Avatar name={seller.displayName} src={seller.avatarUrl} size="xl" />
          <div className="min-w-0 pt-2">
            <h1 className="truncate text-2xl font-semibold text-ink">{seller.displayName}</h1>
            <RatingStars value={seller.ratingAvg} count={seller.ratingCount} size="md" className="mt-2" />
            <div className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs text-ink-muted">About</p>
                <p className="mb-3 flex items-center gap-2 text-ink-muted"><MapPinIcon className="h-4 w-4" /> {location}</p>
                <p className="leading-6 text-ink">{seller.bio || "This seller has not added a profile description yet."}</p>
              </div>
              <div>
                <p className="mb-2 text-xs text-ink-muted">Account information</p>
                {(seller.googleVerified || seller.emailVerified) && (
                  <p className="mb-2 flex items-center gap-2"><CheckIcon className="h-4 w-4 text-primary" /> {seller.googleVerified ? "Google" : "Email"}</p>
                )}
                {(seller.pickupPhoneConfirmed || seller.phoneVerified) && (
                  <p className="flex items-center gap-2" title={seller.pickupPhoneConfirmed ? "Phone number confirmed by seller" : undefined}>
                    <CheckIcon className="h-4 w-4 text-primary" /> Phone number
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center gap-8 border-b border-border">
          <h2 className="border-b-2 border-primary px-3 pb-3 text-sm font-medium text-ink">Listings</h2>
          <span className="px-3 pb-3 text-sm text-ink-muted">Reviews ({seller.ratingCount})</span>
        </div>
        {seller.listings.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 sm:gap-x-3 lg:grid-cols-4 xl:grid-cols-5">
            {seller.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        ) : (
          <div className="rounded-card border border-dashed border-border py-14 text-center text-sm text-ink-muted">
            This seller has no active listings.
          </div>
        )}
      </section>
    </Container>
  );
}
