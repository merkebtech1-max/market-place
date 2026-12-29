"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { CallSeller } from "./CallSeller";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PackageIcon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLanguage } from "@/il8n/LanguageProvider";
import { storageImageUrl } from "@/lib/storage";
import { formatETB } from "@/lib/utils";
import { ReviewSheet } from "@/features/message/components/ReviewSheet";
import { createRating } from "@/features/reviews/api";
import {
  cancelReservation,
  completeReservation,
  getMyReservations,
  getReservationQr,
  type Reservation,
} from "../api";

export function ReservationsView() {
  const { t, locale } = useLanguage();
  const [items, setItems] = useState<Reservation[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [qr, setQr] = useState<{ reservationId: string; token: string; expiresAt: string } | null>(null);
  const [qrImage, setQrImage] = useState("");
  const [scanToken, setScanToken] = useState("");
  const [completion, setCompletion] = useState("");
  const [ratingReservation, setRatingReservation] = useState<Reservation | null>(null);
  const [detailsReservation, setDetailsReservation] = useState<Reservation | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await getMyReservations());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("reservation.loadError"));
      setItems([]);
    }
  }, [t]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);

  async function showQr(id: string) {
    setBusyId(id);
    setError("");
    setQrImage("");
    try {
      const nextQr = await getReservationQr(id);
      setQr(nextQr);
      setQrImage(
        await QRCode.toDataURL(nextQr.token, { width: 280, margin: 2, errorCorrectionLevel: "M" })
      );
    } catch (qrError) {
      setError(qrError instanceof Error ? qrError.message : t("reservation.qrError"));
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(id: string) {
    if (!window.confirm(t("reservation.cancelConfirm"))) return;
    setBusyId(id);
    setError("");
    try {
      await cancelReservation(id);
      if (qr?.reservationId === id) {
        setQr(null);
        setQrImage("");
      }
      await load();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : t("reservation.cancelError"));
    } finally {
      setBusyId(null);
    }
  }

  async function scan(event: React.FormEvent) {
    event.preventDefault();
    if (!scanToken.trim()) return;
    setError("");
    setCompletion("");
    try {
      const result = await completeReservation(scanToken.trim());
      setCompletion(t("reservation.completed", { id: result.reservationId }));
      setScanToken("");
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : t("reservation.scanError"));
    }
  }

  return (
    <Container className="max-w-3xl px-3 py-4 sm:py-8">
      <h1 className="text-xl font-bold text-ink">{t("reservation.title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("reservation.subtitle")}</p>

      {error && <p role="alert" className="mt-4 rounded-control bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {completion && <p role="status" className="mt-4 rounded-control bg-success-soft p-3 text-sm text-ink">{completion}</p>}

      <section className="mt-6" aria-labelledby="buyer-reservations">
        <h2 id="buyer-reservations" className="mb-3 font-semibold text-ink">{t("reservation.mine")}</h2>
        {items === null ? (
          <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : items.length === 0 ? (
          <EmptyState icon={<PackageIcon />} title={t("reservation.empty")} />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const imageUrl = storageImageUrl(item.listing.firstImage?.storageKey);
              return (
                <li key={item.id} className="overflow-hidden rounded-card border border-border bg-surface">
                  <div className="flex gap-3 p-3 sm:p-4">
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-control bg-ink/5 sm:h-28 sm:w-28">
                      <Image src={imageUrl} alt={item.listing.title} fill sizes="112px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="line-clamp-2 font-semibold text-ink">{item.listing.title}</p>
                          <p className="mt-1 text-sm font-bold text-primary">{formatETB(item.agreedPriceCents ?? item.listing.priceCents, locale)}</p>
                          <p className="text-xs text-ink-muted">{item.listing.seller.displayName}</p>
                          {item.payment && (
                            <div className="mt-1 text-xs text-ink-muted">
                              <p>Paid: <span className="font-medium text-ink">{formatETB(item.payment.amountCents, locale)}</span></p>
                              <p>Remaining to pay: <span className="font-semibold text-primary">{formatETB(Math.max(0, (item.agreedPriceCents ?? item.listing.priceCents) - item.payment.amountCents), locale)}</span></p>
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                          {t(`reservation.status.${item.status.toLowerCase()}`)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-ink-muted">
                        {t("reservation.expires", { date: new Date(item.expiresAt).toLocaleString(locale === "am" ? "am-ET" : "en") })}
                      </p>
                      <Button size="sm" variant="outline" className="mt-3" onClick={() => setDetailsReservation(item)}>
                        {t("reservation.viewDetails")}
                      </Button>
                      {item.status === "RESERVED" && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => showQr(item.id)} loading={busyId === item.id}>
                            {t("reservation.showQr")}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => cancel(item.id)} disabled={busyId === item.id}>
                            {t("reservation.cancel")}
                          </Button>
                          {item.threadId && <CallSeller key={item.threadId} threadId={item.threadId} />}
                        </div>
                      )}
                      {item.status === "COMPLETED" && !item.hasRated && (
                        <Button className="mt-3" size="sm" onClick={() => setRatingReservation(item)}>
                          {t("reservation.rateSeller")}
                        </Button>
                      )}
                      {item.hasRated && (
                        <p className="mt-3 text-sm font-medium text-success">{t("reservation.rated")}</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {detailsReservation && (
        <section className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" role="dialog" aria-modal="true" aria-labelledby="reservation-details-title">
          <div className="w-full max-w-md rounded-card border border-border bg-surface p-5 shadow-elevation-2">
            <div className="flex items-start justify-between gap-3">
              <h2 id="reservation-details-title" className="text-lg font-semibold text-ink">{t("reservation.detailsTitle")}</h2>
              <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => setDetailsReservation(null)}>{t("common.close")}</button>
            </div>
            <p className="mt-4 font-semibold text-ink">{detailsReservation.listing.title}</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">{t("reservation.statusLabel")}</dt><dd className="font-medium text-ink">{t(`reservation.status.${detailsReservation.status.toLowerCase()}`)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">{t("reservation.itemPrice")}</dt><dd className="font-medium text-ink">{formatETB(detailsReservation.agreedPriceCents ?? detailsReservation.listing.priceCents, locale)}</dd></div>
              {detailsReservation.payment && <>
                <div className="flex justify-between gap-4"><dt className="text-ink-muted">{t("reservation.paid")}</dt><dd className="font-medium text-ink">{formatETB(detailsReservation.payment.amountCents, locale)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-ink-muted">{t("reservation.checkout.remainingBuyer")}</dt><dd className="font-semibold text-primary">{formatETB(Math.max(0, (detailsReservation.agreedPriceCents ?? detailsReservation.listing.priceCents) - detailsReservation.payment.amountCents), locale)}</dd></div>
              </>}
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">{t("reservation.expiresLabel")}</dt><dd className="text-right font-medium text-ink">{new Date(detailsReservation.expiresAt).toLocaleString(locale === "am" ? "am-ET" : "en-ET")}</dd></div>
            </dl>
          </div>
        </section>
      )}

      {qr && (
        <section className="mt-6 rounded-card border border-primary/30 bg-primary-soft/30 p-4">
          <h2 className="font-semibold text-ink">{t("reservation.buyerQr")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("reservation.buyerQrHelp")}</p>
          {qrImage && (
            <img
              src={qrImage}
              alt={t("reservation.buyerQr")}
              width={280}
              height={280}
              className="mx-auto mt-3 rounded-control bg-white p-2"
            />
          )}
          <code className="mt-3 block break-all rounded-control bg-surface p-3 text-xs text-ink">{qr.token}</code>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(qr.token)}>
            {t("reservation.copyToken")}
          </Button>
        </section>
      )}

      {items?.some((item) => item.status === "RESERVED") && (
        <section className="mt-8 rounded-card border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">{t("reservation.sellerScan")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("reservation.sellerScanHelp")}</p>
          <form onSubmit={scan} className="mt-3 space-y-3">
            <textarea
              value={scanToken}
              onChange={(event) => setScanToken(event.target.value)}
              rows={3}
              placeholder={t("reservation.tokenPlaceholder")}
              className="w-full rounded-control border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <Button type="submit" disabled={!scanToken.trim()}>{t("reservation.complete")}</Button>
          </form>
        </section>
      )}

      <ReviewSheet
        key={ratingReservation?.id}
        open={ratingReservation !== null}
        onOpenChange={(open) => !open && setRatingReservation(null)}
        peerName={ratingReservation?.listing.seller.displayName ?? ""}
        onSubmit={async ({ stars, comment }) => {
          if (!ratingReservation) return;
          await createRating(ratingReservation.id, stars, comment);
          setItems((current) =>
            current?.map((item) =>
              item.id === ratingReservation.id ? { ...item, hasRated: true } : item
            ) ?? []
          );
        }}
      />
    </Container>
  );
}

