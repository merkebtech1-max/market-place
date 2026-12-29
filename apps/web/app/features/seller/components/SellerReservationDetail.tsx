"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/layout/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getSellerReservations, type SellerReservation } from "@/features/reservations/api";
import { useLanguage } from "@/il8n/LanguageProvider";
import { storageImageUrl } from "@/lib/storage";
import { formatETB } from "@/lib/utils";

export function SellerReservationDetail({ listingId }: { listingId: string }) {
  const { locale } = useLanguage();
  const [reservation, setReservation] = useState<SellerReservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSellerReservations(listingId)
      .then((items) => {
        if (!active) return;
        setReservation(items[0] ?? null);
        setLoading(false);
      })
      .catch((cause) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Unable to load reservation details.");
        setLoading(false);
      });
    return () => { active = false; };
  }, [listingId]);

  if (loading) {
    return <Container className="max-w-2xl px-3 py-8"><Skeleton className="h-80 w-full" /></Container>;
  }
  if (error) {
    return <Container className="max-w-2xl px-3 py-8"><p role="alert" className="rounded-control bg-danger-soft p-4 text-sm text-danger">{error}</p></Container>;
  }
  if (!reservation) {
    return <Container className="max-w-2xl px-3 py-8"><div className="rounded-card border border-border bg-surface p-6"><h1 className="text-xl font-semibold text-ink">Reservation not found</h1><p className="mt-2 text-sm text-ink-muted">There is no active reservation for this listing.</p><ButtonLink href="/dashboard/listings" className="mt-5">Back to my listings</ButtonLink></div></Container>;
  }

  const { buyer, listing, payment } = reservation;
  const paid = payment?.status === "VERIFIED";
  return (
    <Container className="max-w-2xl px-3 py-6 sm:py-10">
      <Link href="/dashboard/listings?status=reserved" className="text-sm font-medium text-primary hover:underline">← Back to reserved listings</Link>
      <section className="mt-4 rounded-card border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Reserved item</p>
            <h1 className="mt-1 text-2xl font-bold text-ink">{listing.title}</h1>
            <p className="mt-1 text-sm font-semibold text-primary">{formatETB(listing.priceCents, locale)}</p>
          </div>
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{reservation.status}</span>
        </div>

        <div className="mt-5 rounded-control bg-primary-soft/40 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Reserved by</p>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={buyer.displayName} src={buyer.avatarKey ? storageImageUrl(buyer.avatarKey) : undefined} size="md" />
            <div className="min-w-0">
              <p className="font-semibold text-ink">{buyer.displayName || "Buyer"}</p>
              <p className="text-sm text-ink-muted">Buyer details unlocked after payment</p>
            </div>
          </div>
          <dl className="mt-4 space-y-2 border-t border-primary/10 pt-4 text-sm">
            {buyer.phone && <div className="flex justify-between gap-4"><dt className="text-ink-muted">Phone</dt><dd className="font-medium text-ink">{buyer.phone}</dd></div>}
            {buyer.email && <div className="flex justify-between gap-4"><dt className="text-ink-muted">Email</dt><dd className="break-all text-right font-medium text-ink">{buyer.email}</dd></div>}
          </dl>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-ink-muted">Payment</dt><dd className={paid ? "font-semibold text-success" : "font-medium text-ink"}>{payment?.status ?? "Not available"}{paid && payment.paidAt ? ` · ${new Date(payment.paidAt).toLocaleString()}` : ""}</dd></div>
          {payment && <div className="flex justify-between gap-4"><dt className="text-ink-muted">Reservation fee</dt><dd className="font-medium text-ink">{formatETB(payment.amountCents, locale)}</dd></div>}
          <div className="flex justify-between gap-4"><dt className="text-ink-muted">Expires</dt><dd className="font-medium text-ink">{new Date(reservation.expiresAt).toLocaleString(locale === "am" ? "am-ET" : "en-ET")}</dd></div>
        </dl>
        <p className="mt-5 rounded-control border border-border bg-ink/5 p-3 text-sm text-ink-muted">Meet in a public place and confirm the exchange with the buyer’s reservation QR code.</p>
      </section>
    </Container>
  );
}
