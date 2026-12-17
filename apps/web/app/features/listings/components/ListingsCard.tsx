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
        "tap-target flex items-center justify-center rounded-full bg-white/92 text-ink shadow-elevation-1 ring-1 ring-black/5 backdrop-blur transition hover:scale-[1.02] hover:text-danger",
        saved && "text-danger",
        className
      )}
    >
      <HeartIcon filled={saved} className="h-5 w-5" />
    </button>
  );
}

function ListingImage({
  src,
  alt,
  priority,
  sizes,
  className,
}: {
  src?: string;
  alt: string;
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={cn("flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-soft/60 via-surface to-ink/5 text-ink-muted", className)}>
        <div className="flex flex-col items-center gap-2 px-4 text-center">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-8 w-8 opacity-60" aria-hidden="true">
            <path d="M4 7h3l1.2-2h7.6L17 7h3v11H4V7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span className="text-[11px] font-medium">No photo yet</span>
        </div>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      priority={priority}
      quality={90}
      sizes={sizes}
      className={cn("object-cover transition-transform duration-300 group-hover:scale-[1.02]", className)}
    />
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
        <Link href={href} className="flex min-w-0 gap-3 rounded-card border border-transparent p-1 transition hover:border-border/70 hover:bg-surface sm:p-1.5">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-control bg-ink/5 sm:h-32 sm:w-32">
            <ListingImage src={cover?.url} alt={listing.title} sizes="128px" />
            <div className="absolute left-1.5 top-1.5 flex flex-wrap gap-1">
              <PromotionBadge listing={listing} />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-1 pr-12">
            <p className="truncate text-[11px] font-medium uppercase tracking-wide text-ink-muted">{listing.categoryName}</p>
            <h3 className="line-clamp-2 text-sm font-semibold text-ink group-hover:text-primary sm:text-[15px]">
              {listing.title}
            </h3>
            <p className="truncate text-xs text-ink-muted">
              {t(`condition.${listing.condition}`)} · {listing.subcity}
            </p>
            <p className="pt-1 text-base font-semibold text-primary">{formatETB(listing.priceCents, locale)}</p>
          </div>
        </Link>
        <SaveButton listing={listing} className="absolute right-2 top-2 h-10 w-10" />
      </article>
    );
  }

  return (
    <article className="group relative min-w-0">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-card bg-ink/5 ring-1 ring-black/5 sm:aspect-[3/4]">
        <Link href={href} className="absolute inset-0">
          <ListingImage
            src={cover?.url}
            alt={listing.title}
            priority={priority}
            sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 48vw"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:opacity-100" />
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 z-10 flex max-w-[calc(100%-3.5rem)] flex-wrap gap-1">
          <PromotionBadge listing={listing} />
          {listing.acceptsSwap && <Badge variant="swap">{t("badges.swap")}</Badge>}
        </div>
        <SaveButton listing={listing} className="absolute bottom-2 right-2 z-10 h-10 w-10" />
      </div>
      <Link href={href} className="block min-w-0">
        <div className="min-w-0 space-y-1 px-0.5 pb-1 pt-2.5">
          <p className="truncate text-[11px] font-medium uppercase tracking-wide text-ink-muted">{listing.categoryName}</p>
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-ink group-hover:text-primary">
            {listing.title}
          </h3>
          <div className="flex items-end justify-between gap-2">
            <p className="text-sm font-semibold text-primary sm:text-base">
              {formatETB(listing.priceCents, locale)}
            </p>
            <p className="truncate text-[11px] text-ink-muted">{listing.subcity}</p>
          </div>
        </div>
      </Link>
    </article>
  );
}

