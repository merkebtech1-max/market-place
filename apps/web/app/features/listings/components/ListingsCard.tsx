"use client";

import Image from "next/image";
import Link from "next/link";
import { Badge, type BadgeProps } from "@/components/ui/Badge";
import { HeartIcon } from "@/components/ui/Icon";
import { useLanguage, useTranslations } from "@/il8n/LanguageProvider";
import { ApiError } from "@/lib/api";
import { cn, formatETB, listingHref } from "@/lib/utils";
import { useSaved } from "../saved";
import type { Listing } from "../types";

const promotionBadge: Record<NonNullable<Listing["promotion"]>, BadgeProps["variant"]> = {
  featured: "featured",
  urgent: "urgent",
  homepage: "featured",
};

function PromotionBadge({ listing }: { listing: Listing }) {
  const t = useTranslations();
  if (listing.status === "reserved") return <Badge variant="reserved">{t("badges.reserved")}</Badge>;
  if (listing.status === "sold") return <Badge variant="neutral">{t("badges.sold")}</Badge>;
  if (!listing.promotion) return null;
  const label = listing.promotion === "urgent" ? t("badges.urgent") : t("badges.featured");
  return <Badge variant={promotionBadge[listing.promotion]}>{label}</Badge>;
}

function SaveButton({ listing, className }: { listing: Listing; className?: string }) {
  const t = useTranslations();
  const { saved, toggle } = useSaved(String(listing.id), listing.isSaved);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`${saved ? t("common.saved") : t("common.save")}: ${listing.title}`}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          await toggle();
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            window.location.assign("/sign-in?mode=login");
          }
        }
      }}
      className={cn(
        "tap-target flex items-center justify-center rounded-full bg-white/90 text-ink shadow-elevation-1 backdrop-blur transition-colors hover:text-danger",
        saved && "text-danger",
        className
      )}
    >
      <HeartIcon filled={saved} className="h-5 w-5" />
    </button>
  );
}

export function ListingCard({
  listing,
  variant = "grid",
  priority = false,
}: {
  listing: Listing;
  variant?: "grid" | "list";
  priority?: boolean;
}) {
  const { locale } = useLanguage();
  const t = useTranslations();
  const cover = listing.images[0];
  const href = listingHref(listing.id, listing.title);

  if (variant === "list") {
    return (
      <article className="group relative min-w-0">
        <Link href={href} className="flex min-w-0 gap-3 rounded-control hover:bg-ink/3">
          <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-control bg-ink/5 sm:h-36 sm:w-28">
            {cover && (
              <Image
                src={cover.url}
                alt={listing.title}
                fill
                sizes="112px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            )}
            <div className="absolute left-1.5 top-1.5 flex flex-wrap gap-1">
              <PromotionBadge listing={listing} />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pr-12">
            <h3 className="line-clamp-2 text-sm font-medium text-ink group-hover:text-primary">
              {listing.title}
            </h3>
            <p className="truncate text-xs text-ink-muted">
              {t(`condition.${listing.condition}`)} · {listing.subcity}
            </p>
            <p className="text-base font-semibold text-primary">{formatETB(listing.priceCents, locale)}</p>
          </div>
        </Link>
        <SaveButton listing={listing} className="absolute right-1 top-1 h-10 w-10" />
      </article>
    );
  }

  return (
    <article className="group relative min-w-0">
      <div className="relative aspect-2/3 w-full overflow-hidden rounded-control bg-ink/5 sm:aspect-3/5">
        <Link href={href} className="absolute inset-0">
          {cover && (
            <Image
              src={cover.url}
              alt={listing.title}
              fill
              priority={priority}
              quality={90}
              sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          )}
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-wrap gap-1">
          <PromotionBadge listing={listing} />
          {listing.acceptsSwap && <Badge variant="swap">{t("badges.swap")}</Badge>}
        </div>
        <SaveButton listing={listing} className="absolute bottom-2 right-2 z-10 h-10 w-10" />
      </div>
      <Link href={href} className="block min-w-0">
        <div className="min-w-0 space-y-0.5 px-1 pb-2 pt-2.5">
          <h3 className="truncate text-sm font-medium text-ink group-hover:text-primary">
            {listing.title}
          </h3>
          <p className="truncate text-xs text-ink-muted">
            {t(`condition.${listing.condition}`)} · {listing.subcity}
          </p>
          <p className="pt-1 text-sm font-semibold text-primary sm:text-base">
            {formatETB(listing.priceCents, locale)}
          </p>
        </div>
      </Link>
    </article>
  );
}
