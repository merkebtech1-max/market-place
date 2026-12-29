"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PackageIcon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { PickupPhoneDialog } from "@/features/auth/components/PickupPhoneDialog";
import { useLanguage } from "@/il8n/LanguageProvider";
import {
  getIsAuthenticated,
  getServerIsAuthenticated,
  subscribeAuthSession,
} from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { cn, formatETB, listingHref } from "@/lib/utils";
import { deleteMyListing, publishDraft } from "../actions";
import { getMyListings } from "../queries";
import { SELLER_TABS, type SellerCounts, type SellerListing, type SellerTab } from "../types";

const STATUS_BADGE = {
  draft: "neutral",
  active: "success",
  reserved: "reserved",
  sold: "primary",
} as const;

/** Drafts, live listings and expired listings can still be edited or deleted. */
const MANAGEABLE_STATUSES = new Set(["draft", "active", "expired"]);

export function SellerListings() {
  const { t, locale } = useLanguage();
  const isAuthenticated = useSyncExternalStore(
    subscribeAuthSession,
    getIsAuthenticated,
    getServerIsAuthenticated
  );
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get("status");
  const tab: SellerTab = SELLER_TABS.find((k) => k === raw) ?? "all";

  const [data, setData] = useState<{ items: SellerListing[]; counts: SellerCounts } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [verifyFor, setVerifyFor] = useState<SellerListing | null>(null);

  const load = useCallback(() => getMyListings(tab).then(setData), [tab]);

  useEffect(() => {
    // Fetch on tab change; the mock seam resolves immediately.
    void load();
  }, [load]);

  const selectTab = (k: SellerTab) => {
    setData(null);
    router.replace(k === "all" ? pathname : `${pathname}?status=${k}`, { scroll: false });
  };

  const publish = async (l: SellerListing) => {
    setPublishingId(l.id);
    setNotice(null);
    setError(null);
    try {
      await publishDraft(l.id);
      setNotice(t("dashboard.publishedDone", { title: l.title }));
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 412) {
        setVerifyFor(l);
        setError(t("sellerPhone.required"));
      } else {
        setError(cause instanceof Error ? cause.message : "Unable to publish this listing.");
      }
    } finally {
      setPublishingId(null);
    }
  };

  const removeListing = async (listing: SellerListing) => {
    if (!window.confirm(t("dashboard.deleteConfirm", { title: listing.title }))) return;
    setDeletingId(listing.id);
    setNotice(null);
    setError(null);
    try {
      await deleteMyListing(listing.id);
      setNotice(t("dashboard.deletedDone", { title: listing.title }));
      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? t("dashboard.deleteBlocked")
          : cause instanceof Error
            ? cause.message
            : "Unable to delete this listing.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <Container className="max-w-md px-3 py-10">
        <EmptyState
          icon={<PackageIcon />}
          title={t("dashboard.signInTitle")}
          body={t("dashboard.signInBody")}
          action={<ButtonLink href="/sign-in?mode=login&next=%2Fdashboard%2Flistings">{t("header.signIn")}</ButtonLink>}
        />
      </Container>
    );
  }

  return (
    <Container className="max-w-3xl px-3 py-4 sm:py-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-ink">{t("dashboard.listingsTitle")}</h1>
        <ButtonLink href="/sell" size="sm">
          {t("header.sellShort")}
        </ButtonLink>
      </div>

      <div role="tablist" aria-label={t("dashboard.listingsTitle")} className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {SELLER_TABS.map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => selectTab(k)}
            className={cn(
              "tap-target shrink-0 rounded-full px-4 text-sm font-medium",
              tab === k ? "bg-primary text-white" : "bg-primary-soft text-primary"
            )}
          >
            {t(`dashboard.tabs.${k}`)}
            {data && <span className="ml-1.5 text-xs opacity-80">{data.counts[k]}</span>}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="mb-3 rounded-control bg-success-soft px-3 py-2 text-sm text-ink">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {!data ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<PackageIcon />}
          title={t("dashboard.emptyTitle")}
          body={t(`dashboard.empty.${tab}`)}
          action={
            <ButtonLink href="/sell" size="sm">
              {t("header.sellShort")}
            </ButtonLink>
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((l) => {
            const cover = l.images[0];
            const canManage = MANAGEABLE_STATUSES.has(l.status);
            const editHref = `/dashboard/listings/${l.id}/edit`;
            const primaryHref = l.status === "draft"
              ? editHref
              : l.status === "reserved"
                ? `/dashboard/listings/${l.id}`
                : listingHref(l.id, l.title);
            return (
              <li key={l.id} className="rounded-card border border-border bg-surface p-3 transition hover:border-primary/20 hover:shadow-elevation-1">
                <Link href={primaryHref} className="flex gap-3 rounded-control focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                  <div className="shrink-0">
                    {cover ? (
                      <Image
                        src={cover.url}
                        alt=""
                        width={96}
                        height={96}
                        className="h-20 w-20 rounded-control object-cover sm:h-24 sm:w-24"
                      />
                    ) : (
                      <span className="block h-20 w-20 rounded-control bg-ink/5 sm:h-24 sm:w-24" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-sm font-semibold text-ink">{l.title}</p>
                      <Badge variant={STATUS_BADGE[l.status as keyof typeof STATUS_BADGE] ?? "neutral"} className="shrink-0">
                        {t(`dashboard.status.${l.status}`)}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-primary">{formatETB(l.priceCents, locale)}</p>
                    {l.status === "reserved" && l.reservationSummary && (
                      <div className="mt-1 text-xs text-ink-muted">
                        <p>Paid reservation fee: <span className="font-medium text-ink">{formatETB(l.reservationSummary.paidCents, locale)}</span></p>
                        <p>Remaining to receive: <span className="font-semibold text-primary">{formatETB(Math.max(0, (l.reservationSummary.agreedPriceCents ?? l.priceCents) - l.reservationSummary.paidCents), locale)}</span></p>
                      </div>
                    )}
                    <p className="text-xs text-ink-muted">
                      {t("dashboard.stats", { views: l.viewCount, saves: l.saveCount })}
                    </p>
                    {l.status === "draft" && (
                      <p className="pt-1 text-xs font-medium text-primary">Tap to continue editing</p>
                    )}
                  </div>
                </Link>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border/70 pt-3">
                  {canManage && (
                    <ButtonLink href={editHref} variant="outline" size="sm">
                      {t("dashboard.edit")}
                    </ButtonLink>
                  )}
                  {l.status === "draft" && (
                    l.images.length === 0 ? (
                      <ButtonLink href={editHref} size="sm">
                        Add photo
                      </ButtonLink>
                    ) : (
                      <Button size="sm" disabled={publishingId === l.id} onClick={() => publish(l)}>
                        {t("dashboard.publish")}
                      </Button>
                    )
                  )}
                  {canManage && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={deletingId === l.id}
                      onClick={() => removeListing(l)}
                    >
                      {t("dashboard.delete")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {verifyFor && (
        <PickupPhoneDialog
          onClose={() => setVerifyFor(null)}
          onConfirmed={() => {
            setVerifyFor(null);
            void publish(verifyFor);
          }}
        />
      )}
    </Container>
  );
}
