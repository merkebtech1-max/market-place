"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/il8n/LanguageProvider";
import { getConversation } from "@/features/message/queries";
import { completeReservationCheckout } from "@/features/reservations/checkout";
import { getAuthSession } from "@/lib/auth";

export function ListingActions({ listingId, available }: { listingId: string; available: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [reserving, setReserving] = useState(false);
  const [openingConversation, setOpeningConversation] = useState<"offer" | "message" | null>(null);
  const [error, setError] = useState("");

  const openConversation = async (mode: "offer" | "message") => {
    if (!getAuthSession()) {
      const next = window.location.pathname;
      router.push(`/sign-in?mode=login&next=${encodeURIComponent(next)}`);
      return;
    }

    setOpeningConversation(mode);
    setError("");
    try {
      const conversation = await getConversation(`l-${listingId}`);
      if (!conversation) throw new Error("Unable to start a conversation with this seller.");
      router.push(`/messages/${conversation.id}${mode === "offer" ? "?offer=1" : ""}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("chat.loadError"));
    } finally {
      setOpeningConversation(null);
    }
  };

  const reserve = async () => {
    if (!getAuthSession()) {
      const next = window.location.pathname;
      router.push(`/sign-in?mode=login&next=${encodeURIComponent(next)}`);
      return;
    }

    const paymentWindow = window.open("about:blank", "_blank");
    if (!paymentWindow) {
      setError("Please allow pop-ups for Merkeb to open the secure payment page.");
      return;
    }

    let checkoutStarted = false;
    setReserving(true);
    setError("");
    try {
      const conversation = await getConversation(`l-${listingId}`);
      if (!conversation) throw new Error("Unable to start a conversation with this seller.");
      checkoutStarted = true;
      await completeReservationCheckout(listingId, conversation.id, paymentWindow);
      router.push("/reservations");
    } catch (cause) {
      if (!checkoutStarted && !paymentWindow.closed) paymentWindow.close();
      setError(cause instanceof Error ? cause.message : t("reservation.createError"));
    } finally {
      setReserving(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        size="lg"
        fullWidth
        loading={reserving}
        disabled={!available}
        onClick={reserve}
      >
        {available ? t("listing.reserveItem") : t("badges.reserved")}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        fullWidth
        loading={openingConversation === "offer"}
        onClick={() => void openConversation("offer")}
      >
        {t("listing.makeOffer")}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        fullWidth
        loading={openingConversation === "message"}
        onClick={() => void openConversation("message")}
      >
        {t("listing.messageSeller")}
      </Button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
