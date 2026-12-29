"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink, type ButtonProps } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useLanguage } from "@/il8n/LanguageProvider";
import { getAuthSession } from "@/lib/auth";
import { getConversation } from "@/features/message/queries";
import { getReservationPaymentStatus, initializeReservationPayment, type ReservationPaymentCheckout } from "./api";

type ReserveButtonProps = Pick<ButtonProps, "children" | "disabled" | "fullWidth" | "size" | "variant"> & {
  listingId: string;
  listingTitle: string;
  listingPriceCents?: number;
  threadId?: string;
};

function isExpired(checkout: ReservationPaymentCheckout) {
  return Date.parse(checkout.expiresAt) <= Date.now();
}

export function ReserveButton({ listingId, listingTitle, listingPriceCents, threadId, ...buttonProps }: ReserveButtonProps) {
  const { locale, t } = useLanguage();
  const router = useRouter();
  const busy = useRef(false);
  const checkPayment = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [checkout, setCheckout] = useState<ReservationPaymentCheckout | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, setPending] = useState<{ id: string; userId: string; tab: Window } | null>(null);
  const [delayed, setDelayed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [refreshed, setRefreshed] = useState(false);

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    let inFlight = false;
    let finished = false;
    let timer: number | undefined;
    const slowAfter = Date.now() + 120_000;
    const delayNotice = window.setTimeout(() => setDelayed(true), 120_000);

    async function refresh(manual = false) {
      if (!pending || cancelled || finished || inFlight || getAuthSession()?.userId !== pending.userId) return;
      window.clearTimeout(timer);
      inFlight = true;
      if (manual) setChecking(true);
      try {
        const payment = await getReservationPaymentStatus(pending.id);
        if (cancelled || getAuthSession()?.userId !== pending.userId) return;
        if (payment.status === "VERIFIED" && payment.reservationId) {
          finished = true;
          if (!pending.tab.closed) pending.tab.close();
          window.focus();
          setOpen(false);
          router.replace("/reservations");
        } else if (payment.status === "FAILED" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED") {
          finished = true;
          if (!pending.tab.closed) pending.tab.close();
          setPending(null);
          setCheckout(null);
          setError(t("reservation.checkout.paymentFailed"));
        }
      } catch {
        // Keep the same payment when the status request fails temporarily.
      } finally {
        inFlight = false;
        if (!cancelled && getAuthSession()?.userId === pending.userId) {
          if (manual) setChecking(false);
          if (!finished) timer = window.setTimeout(refresh, Date.now() < slowAfter ? 2_000 : 15_000);
        }
      }
    }

    const onReturn = () => { if (!document.hidden) void refresh(); };
    checkPayment.current = () => void refresh(true);
    void refresh();
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      cancelled = true;
      checkPayment.current = null;
      window.clearTimeout(timer);
      window.clearTimeout(delayNotice);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [pending, router, t]);

  const prepare = async (refresh = false) => {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    setError("");
    setRefreshed(false);
    setCheckout(null);
    try {
      const conversationId = threadId ?? (await getConversation(`l-${listingId}`))?.id;
      if (!conversationId) throw new Error(t("reservation.createError"));
      const session = await initializeReservationPayment(listingId, conversationId);
      setCheckout(session);
      setRefreshed(refresh);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("reservation.checkout.loadError"));
    } finally {
      busy.current = false;
      setPreparing(false);
    }
  };

  const review = () => {
    if (!getAuthSession()) {
      const next = window.location.pathname + window.location.search;
      router.push(`/sign-in?mode=login&next=${encodeURIComponent(next)}`);
      return;
    }
    setOpen(true);
    if (!pending && (!checkout || isExpired(checkout))) void prepare(Boolean(checkout));
  };

  const pay = async () => {
    const userId = getAuthSession()?.userId;
    if (!checkout || busy.current || pending || !userId) return;
    if (isExpired(checkout)) {
      await prepare(true);
      return;
    }

    const paymentWindow = window.open("about:blank", "_blank");
    if (!paymentWindow) {
      setError(t("reservation.checkout.popupBlocked"));
      return;
    }

    setError("");
    setRefreshed(false);
    setDelayed(false);
    try {
      paymentWindow.opener = null;
      paymentWindow.location.href = checkout.checkoutUrl;
      setPending({ id: checkout.paymentId, userId, tab: paymentWindow });
    } catch (cause) {
      paymentWindow.close();
      setError(cause instanceof Error ? cause.message : t("reservation.createError"));
    }
  };

  const money = checkout && new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-ET", {
    style: "currency",
    currency: checkout.currency,
    currencyDisplay: "code",
  });
  const remainingBuyerCents = checkout && listingPriceCents !== undefined
    ? Math.max(0, listingPriceCents - Math.round(checkout.baseAmount * 100))
    : null;

  return (
    <>
      <Button {...buttonProps} type="button" onClick={review} />
      {open && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          title={t("reservation.checkout.title")}
          footer={
            <>
              {pending ? (
                <ButtonLink href="/reservations" variant="outline" className="flex-1">
                  {t("reservation.checkout.viewReservations")}
                </ButtonLink>
              ) : (
                <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                  {t("common.back")}
                </Button>
              )}
              <Button
                type="button"
                className="flex-1"
                loading={preparing || checking}
                disabled={!pending && (buttonProps.disabled || (!checkout && !error))}
                onClick={() => pending ? checkPayment.current?.() : checkout ? void pay() : void prepare()}
              >
                {t(pending ? "reservation.checkout.checkStatus" : !checkout && error ? "common.retry" : "reservation.checkout.continue")}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <p className="break-words font-semibold text-ink">{listingTitle}</p>
              <p className="mt-1 text-sm text-ink-muted">{t("reservation.checkout.description")}</p>
            </div>
            {checkout && money && (
              <dl className="space-y-2 rounded-control border border-border p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt>
                    {t("reservation.checkout.reservationFee")}
                    {checkout.minimumApplied && (
                      <span className="block text-xs text-ink-muted">{t("reservation.checkout.minimumFeeApplied")}</span>
                    )}
                  </dt>
                  <dd className="shrink-0 tabular-nums">{money.format(checkout.baseAmount)}</dd>
                </div>
                {remainingBuyerCents !== null && (
                  <div className="flex justify-between gap-3">
                    <dt>{t("reservation.checkout.remainingBuyer")}</dt>
                    <dd className="shrink-0 tabular-nums">{money.format(remainingBuyerCents / 100)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
                  <dt>{t("reservation.checkout.total")}</dt>
                  <dd className="shrink-0 tabular-nums">{money.format(checkout.totalAmount)}</dd>
                </div>
              </dl>
            )}
            {preparing && <p role="status" className="text-sm">{t("reservation.checkout.preparing")}</p>}
            {pending && <p role="status" className="text-sm">{t(delayed ? "reservation.checkout.delayed" : "reservation.checkout.verifying")}</p>}
            {refreshed && <p role="status" className="text-sm">{t("reservation.checkout.refreshed")}</p>}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
