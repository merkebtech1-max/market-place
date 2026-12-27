"use client";

import { useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/il8n/LanguageProvider";
import { getAuthSession, getServerAuthSession, subscribeAuthSession } from "@/lib/auth";
import { ReportSheet } from "./ReportSheet";

/** Report entry point for the listing detail page (FR-S1). */
export function ReportListingButton({ listingId, sellerId }: { listingId: string; sellerId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const userId = useSyncExternalStore(subscribeAuthSession, () => getAuthSession()?.userId ?? null, getServerAuthSession);
  if (userId === sellerId) return null;

  return (
    <>
      <Button type="button" variant="ghost" size="sm" fullWidth onClick={() => {
        if (!userId) router.push(`/sign-in?mode=login&next=${encodeURIComponent(pathname)}`);
        else setOpen(true);
      }}>
        {t("report.listingCta")}
      </Button>
      <ReportSheet open={open} onOpenChange={setOpen} defaultTarget="listing" targetIds={{ listing: listingId }} />
    </>
  );
}
