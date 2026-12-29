import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { Badge } from "@/components/ui/Badge";
import { MapPinIcon, ShieldIcon } from "@/components/ui/Icon";
import { ListingGallery } from "@/features/listings/components/ListingGallery";
import { ListingActions } from "@/features/listings/components/ListingActions";
import { ReportListingButton } from "@/features/message/components/ReportListingButton";
import { ListingCard } from "@/features/listings/components/ListingsCard";
import { ListingViewTracker } from "@/features/listings/components/ListingViewTracker";
import { Price } from "@/features/listings/components/Price";
import { SellerHeader } from "@/features/profiles/components/SellerHeader";
import { T } from "@/il8n/T";
import { getListing, getListings } from "@/features/listings/api";
import { cn, formatETB, formatRelativeTime, listingHref } from "@/lib/utils";
import type { Listing } from "@/features/listings/types";

type DetailPageProps = {
  params: Promise<{ id: string; slug: string }>;
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-ET", { year: "numeric", month: "short", day: "numeric" }).format(
    new Date(date)
  );
}

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListing(id).catch(() => null);
  if (!listing) return { title: "Listing not found — Mnalesh" };

  const price = formatETB(listing.priceCents);
  const description = `${price} · ${listing.condition.replace("_", " ")} · ${listing.subcity}, ${listing.city}`;
  const image = listing.images[0]?.url;

  return {
    title: `${listing.title} — Mnalesh`,
    description,
    alternates: { canonical: listingHref(listing.id, listing.title) },
    openGraph: {
      title: listing.title,
      description,
      images: image ? [{ url: image, width: 1200, height: 1200 }] : undefined,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: listing.title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ListingDetailPage({ params }: DetailPageProps) {
  const { id } = await params;
  const listing = await getListing(id).catch(() => null);
  if (!listing) notFound();

  const nearby = (await getListings().catch(() => ({ listings: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } })))
    .listings.filter((item) => item.id !== listing.id && item.categoryId === listing.categoryId && item.city === listing.city)
    .slice(0, 4);
  const nearbyLabel = `${listing.subcity}, ${listing.city}`;

  return (
    <Container className="py-3 sm:py-5">
      <ListingViewTracker listingId={listing.id} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)]">
        <ListingGallery images={listing.images} title={listing.title} />
        <aside className="space-y-4 lg:sticky lg:top-24">
          <ListingSummary listing={listing} />

          <section className="flex items-start gap-3 rounded-control border border-border bg-surface p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <ShieldIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                <T k="listing.safetyTitle" />
              </p>
              <p className="text-sm leading-5 text-ink-muted">
                <T k="listing.safetyBody" />
              </p>
            </div>
          </section>

          <SellerHeader seller={listing.seller} variant="full" />
        </aside>
      </div>

      <div className="mt-8 space-y-6">
        {nearby.length > 0 && (
          <section aria-labelledby="nearby-heading" className="border-t border-border pt-6">
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <h2 id="nearby-heading" className="text-base font-semibold text-ink">
                <T k="listing.nearby" vars={{ location: nearbyLabel }} />
              </h2>
              <p className="flex items-center gap-1 text-sm text-ink-muted">
                <MapPinIcon className="h-4 w-4 text-primary" />
                {nearbyLabel}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {nearby.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          </section>
        )}
      </div>
    </Container>
  );
}

function ListingSummary({ listing, className }: { listing: Listing; className?: string }) {
  const isHobbies = listing.categoryName.toLowerCase().includes("hobbies");
  const attributeRows = [
    { label: isHobbies ? "Brand / maker" : "Brand", value: listing.attributes?.brand },
    { label: "Model", value: listing.attributes?.model },
    { label: "Author / creator", value: listing.attributes?.creator },
    { label: "Size", value: listing.attributes?.size },
    { label: "Material", value: listing.attributes?.material },
    { label: "Color", value: listing.attributes?.color },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));
  return (
    <div className={cn("min-w-0 rounded-control border border-border bg-surface p-4 sm:p-5", className)}>
      <h1 className="text-xl font-semibold text-ink sm:text-2xl">{listing.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {listing.categoryName} · {listing.subcity}, {listing.city} · <T k="listing.postedOn" vars={{ date: formatDate(listing.publishedAt) }} />
      </p>

      <div className="mt-5 flex items-baseline gap-2">
        <p className="text-xl font-semibold text-primary sm:text-2xl">
          <Price cents={listing.priceCents} />
        </p>
        {listing.isNegotiable && (
          <span className="text-sm text-ink-muted">
            · <T k="common.negotiable" />
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {listing.status === "reserved" && (
          <Badge variant="reserved">
            <T k="badges.reserved" />
          </Badge>
        )}
        {listing.promotion === "urgent" && (
          <Badge variant="urgent">
            <T k="badges.urgent" />
          </Badge>
        )}
        {listing.promotion && listing.promotion !== "urgent" && (
          <Badge variant="featured">
            <T k="badges.featured" />
          </Badge>
        )}
        {listing.acceptsSwap && (
          <Badge variant="swap">
            <T k="badges.swap" />
          </Badge>
        )}
      </div>

      <dl className="mt-4 space-y-2 border-y border-border py-4 text-sm">
        {attributeRows.length > 0
          ? attributeRows.map((row) => <DetailRow key={row.label} label={row.label} value={row.value} />)
          : <DetailRow label="Category" value={listing.categoryName} />}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3">
          <dt className="text-ink-muted"><T k="listing.condition" /></dt>
          <dd className="font-medium text-ink"><T k={`condition.${listing.condition}`} /></dd>
        </div>
        {attributeRows.length === 0 && (
          <DetailRow label="Location" value={`${listing.subcity}, ${listing.city}${listing.landmark ? ` · ${listing.landmark}` : ""}`} />
        )}
        <DetailRow label="Uploaded" value={formatRelativeTime(listing.publishedAt)} />
      </dl>

      <p className="whitespace-pre-line border-b border-border py-4 text-sm leading-6 text-ink-muted">
        {listing.description}
      </p>

      <div className="mt-4">
        <ListingActions listingId={listing.id} listingTitle={listing.title} listingPriceCents={listing.priceCents} available={listing.status === "active"} />
        <ReportListingButton listingId={listing.id} sellerId={listing.seller.id} />
      </div>

      <div className="mt-3">
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
