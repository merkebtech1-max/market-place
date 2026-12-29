"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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
  const reservationFeeCents = payment?.amountCents ?? reservation.commissionCents ?? 0;
  const remainingSellerCents = Math.max(0, listing.priceCents - reservationFeeCents);
  const itemImage = listing.firstImage ? storageImageUrl(listing.firstImage.storageKey) : null;
  return (
    <Container className="max-w-2xl px-3 py-6 sm:py-10">
      <Link href="/dashboard/listings?status=reserved" className="text-sm font-medium text-primary hover:underline">← Back to reserved listings</Link>
      <section className="mt-4 rounded-card border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="flex min-w-0 items-center gap-3">
            {itemImage ? (
              <Image src={itemImage} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-control object-cover" />
            ) : (
              <span className="h-16 w-16 shrink-0 rounded-control bg-ink/5" />
            )}
            <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Reserved item</p>
            <h1 className="mt-1 text-2xl font-bold text-ink">{listing.title}</h1>
            <p className="mt-1 text-sm font-semibold text-primary">{formatETB(listing.priceCents, locale)}</p>
            </div>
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
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Phone</dt><dd className="font-medium text-ink">{buyer.phone || buyer.pickupPhone || "Not provided"}</dd></div>
          </dl>
        </div>

        <div className="mt-5 rounded-control border border-border p-4">
          <p className="text-sm font-semibold text-ink">Payment breakdown</p>
          <p className="mt-1 text-xs text-ink-muted">The reservation fee has been paid. The remaining item price is paid to you when you meet.</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Item price</dt><dd className="font-medium text-ink">{formatETB(listing.priceCents, locale)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Reservation fee</dt><dd className="font-medium text-ink">{formatETB(reservationFeeCents, locale)}</dd></div>
            <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-semibold text-ink">Remaining fee you receive</dt><dd className="font-bold text-primary">{formatETB(remainingSellerCents, locale)}</dd></div>
          </dl>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-ink-muted">Payment</dt><dd className={paid ? "font-semibold text-success" : "font-medium text-ink"}>{payment?.status ?? "Not available"}{paid && payment.paidAt ? ` · ${new Date(payment.paidAt).toLocaleString()}` : ""}</dd></div>
          <div className="flex justify-between gap-4"><dt className="font-semibold text-ink">Reservation expires</dt><dd className="text-right font-medium text-ink">{new Date(reservation.expiresAt).toLocaleString(locale === "am" ? "am-ET" : "en-ET")}</dd></div>
        </dl>
        <p className="mt-5 rounded-control border border-warning/30 bg-warning/10 p-3 text-sm text-ink-muted"><strong className="text-ink">If the reservation expires:</strong> the system automatically completes the reservation and marks the listing as sold. Meet before the deadline and confirm the exchange with the buyer’s reservation QR code.</p>
      </section>
    </Container>
  );
}
