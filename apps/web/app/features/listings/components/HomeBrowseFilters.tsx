"use client";

import { useEffect, useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { TagIcon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { ListingCard } from "@/features/listings/components/ListingsCard";
import type { Listing, ListingCondition } from "@/features/listings/types";
import { useTranslations } from "@/il8n/LanguageProvider";
import { getLocationTree } from "../api";

const CONDITIONS: ListingCondition[] = ["new", "like_new", "good", "fair", "for_parts"];

/** Location + condition dropdowns under Browse categories; filters the home feed. */
export function HomeBrowseFilters({
  listings,
  defaultCity,
  defaultSubcity,
}: {
  listings: Listing[];
  defaultCity: string;
  defaultSubcity: string;
}) {
  const t = useTranslations();
  const [locations, setLocations] = useState<Awaited<ReturnType<typeof getLocationTree>>>([]);
  useEffect(() => {
    let active = true;
    getLocationTree().then((tree) => {
      if (active) setLocations(tree);
    }).catch(() => {
      // Keep the listing-derived fallback if the location service is unavailable.
    });
    return () => { active = false; };
  }, []);
  const subcityOptions = useMemo(() => {
    const city = locations
      .flatMap((region) => region.children ?? [])
      .find((candidate) => candidate.nameEn === defaultCity);
    const complete = city?.children?.map((location) => location.nameEn) ?? [];
    if (complete.length > 0) return complete;
    return [...new Set(listings.filter((listing) => listing.city === defaultCity).map((listing) => listing.subcity))];
  }, [locations, listings, defaultCity]);
  const [subcity, setSubcity] = useState(defaultSubcity);
  const [condition, setCondition] = useState<ListingCondition | "">("");

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      if (subcity && l.subcity !== subcity) return false;
      if (condition && l.condition !== condition) return false;
      return true;
    });
  }, [listings, subcity, condition]);

  return (
    <div className="space-y-6">
      <section aria-label={t("home.feedTitle", { location: subcity || defaultSubcity || t("search.anyLocation") })}>
        <div className="mb-4 hidden flex-wrap items-center gap-2 sm:gap-3 md:flex">
          <Select
            wrapperClassName="min-w-0 flex-1 basis-28 sm:basis-40"
            value={subcity}
            onChange={(e) => setSubcity(e.target.value)}
            aria-label={t("search.location")}
          >
            <option value="">{t("search.anyLocation")}</option>
            {subcityOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>

          <Select
            wrapperClassName="min-w-0 flex-1 basis-28 sm:basis-40"
            value={condition}
            onChange={(e) => setCondition((e.target.value || "") as ListingCondition | "")}
            aria-label={t("search.condition")}
          >
            <option value="">{t("search.anyCondition")}</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {t(`condition.${c}`)}
              </option>
            ))}
          </Select>

          <ButtonLink
            href={`/search${subcity || condition ? `?${new URLSearchParams({
              ...(subcity ? { subcity } : {}),
              ...(condition ? { condition } : {}),
            }).toString()}` : ""}`}
            variant="ghost"
            size="sm"
            className="ml-auto shrink-0"
          >
            {t("common.seeAll")}
          </ButtonLink>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<TagIcon className="h-6 w-6" />}
            title={t("states.emptyFeedTitle")}
            body={t("states.emptyFeedBody")}
            action={
              <ButtonLink href="/sell" size="sm">
                {t("header.sellItem")}
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 sm:gap-x-3 sm:gap-y-6 md:grid-cols-4 xl:grid-cols-5">
            {filtered.map((listing, i) => (
              <ListingCard key={listing.id} listing={listing} priority={i < 4} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
