"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useLanguage } from "@/il8n/LanguageProvider";
import { getAuthSession } from "@/lib/auth";
import { getConversation } from "@/features/message/queries";
import { initializeReservationPayment, type ReservationPaymentCheckout } from "./api";
import { completeReservationCheckout } from "./checkout";

type ReserveButtonProps = Pick<ButtonProps, "children" | "disabled" | "fullWidth" | "size" | "variant"> & {
  listingId: string;
  listingTitle: string;
  threadId?: string;
};

function isExpired(checkout: ReservationPaymentCheckout) {
  return Date.parse(checkout.expiresAt) <= Date.now();
}

export function ReserveButton({ listingId, listingTitle, threadId, ...buttonProps }: ReserveButtonProps) {
  const { locale, t } = useLanguage();
  const router = useRouter();
  const busy = useRef(false);
  const hostedWindow = useRef<{ paymentId: string; tab: Window } | null>(null);
  const [open, setOpen] = useState(false);
  const [checkout, setCheckout] = useState<ReservationPaymentCheckout | null>(null);
  const [step, setStep] = useState<"preparing" | "paying" | null>(null);
  const [error, setError] = useState("");
  const [refreshed, setRefreshed] = useState(false);

  const prepare = async (refresh = false) => {
    if (busy.current) return;
    busy.current = true;
    setStep("preparing");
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
      setStep(null);
    }
  };

  const review = () => {
    if (!getAuthSession()) {
      const next = window.location.pathname + window.location.search;
      router.push(`/sign-in?mode=login&next=${encodeURIComponent(next)}`);
      return;
    }
    setOpen(true);
    if (!checkout || isExpired(checkout)) void prepare(Boolean(checkout));
  };

  const pay = async () => {
    if (!checkout || busy.current) return;
    if (isExpired(checkout)) {
      await prepare(true);
      return;
    }

    const previous = hostedWindow.current;
    const existingTab = previous?.paymentId === checkout.paymentId && !previous.tab.closed ? previous.tab : null;
    const paymentWindow = existingTab ?? window.open("about:blank", "_blank");
    if (!paymentWindow) {
      setError(t("reservation.checkout.popupBlocked"));
      return;
    }

    hostedWindow.current = { paymentId: checkout.paymentId, tab: paymentWindow };
    busy.current = true;
    setStep("paying");
    setError("");
    setRefreshed(false);
    try {
      if (existingTab) existingTab.focus();
      await completeReservationCheckout(checkout, paymentWindow, { alreadyOpened: Boolean(existingTab) });
      setOpen(false);
      setCheckout(null);
      router.push("/reservations");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("reservation.createError"));
    } finally {
      busy.current = false;
      setStep(null);
    }
  };

  const money = checkout && new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-ET", {
    style: "currency",
    currency: checkout.currency,
    currencyDisplay: "code",
  });
  const providerFee = checkout
    ? (Math.round(checkout.totalAmount * 100) - Math.round(checkout.baseAmount * 100)) / 100
    : 0;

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
              <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                {t("common.back")}
              </Button>
              <Button
                type="button"
                className="flex-1"
                loading={step !== null}
                disabled={buttonProps.disabled || (!checkout && !error)}
                onClick={() => checkout ? void pay() : void prepare()}
              >
                {t(!checkout && error ? "common.retry" : "reservation.checkout.continue")}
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
                <div className="flex justify-between gap-3">
                  <dt>{t("reservation.checkout.providerFee")}</dt>
                  <dd className="shrink-0 tabular-nums">{money.format(providerFee)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
                  <dt>{t("reservation.checkout.total")}</dt>
                  <dd className="shrink-0 tabular-nums">{money.format(checkout.totalAmount)}</dd>
                </div>
              </dl>
            )}
            {step === "preparing" && <p role="status" className="text-sm">{t("reservation.checkout.preparing")}</p>}
            {step === "paying" && <p role="status" className="text-sm">{t("reservation.checkout.verifying")}</p>}
            {refreshed && <p role="status" className="text-sm">{t("reservation.checkout.refreshed")}</p>}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
