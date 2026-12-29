"use client";

import { useEffect } from "react";
import { authenticatedApiRequest, getAuthSession } from "@/lib/auth";

/** Records one distinct view for a signed-in visitor after the detail page opens. */
export function ListingViewTracker({ listingId }: { listingId: string }) {
  useEffect(() => {
    if (!getAuthSession()) return;
    void authenticatedApiRequest(`/listings/${encodeURIComponent(listingId)}`, { cache: "no-store" }).catch(() => {
      // View tracking must never interrupt the listing page.
    });
  }, [listingId]);

  return null;
}
