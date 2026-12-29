"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/il8n/LanguageProvider";
import { getConversation } from "@/features/message/queries";
import { ReserveButton } from "@/features/reservations/ReserveButton";
import { getAuthSession } from "@/lib/auth";

export function ListingActions({ listingId, listingTitle, listingPriceCents, available }: { listingId: string; listingTitle: string; listingPriceCents: number; available: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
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

  return (
    <div className="space-y-2">
      <ReserveButton listingId={listingId} listingTitle={listingTitle} listingPriceCents={listingPriceCents} size="lg" fullWidth disabled={!available}>
        {available ? t("listing.reserveItem") : t("badges.reserved")}
      </ReserveButton>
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
