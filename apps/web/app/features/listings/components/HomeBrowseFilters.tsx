"use client";

import { useEffect, useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { TagIcon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { ListingCard } from "@/features/listings/components/ListingsCard";
import type { Listing, ListingCondition } from "@/features/listings/types";
import { useTranslations } from "@/il8n/LanguageProvider";
import { getCategories } from "../api";

const CONDITIONS: ListingCondition[] = ["new", "like_new", "good", "fair", "for_parts"];

/** Category + condition dropdowns under the home hero; filters the home feed. */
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
  const [categories, setCategories] = useState<Awaited<ReturnType<typeof getCategories>>>([]);
  useEffect(() => {
    let active = true;
    getCategories().then((items) => {
      if (active) setCategories(items);
    }).catch(() => setCategories([]));
    return () => { active = false; };
  }, []);
  const [categoryId, setCategoryId] = useState("");
  const [condition, setCondition] = useState<ListingCondition | "">("");

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      if (categoryId && l.categoryId !== categoryId) return false;
      if (condition && l.condition !== condition) return false;
      return true;
    });
  }, [listings, categoryId, condition]);

  const selectedCategory = categories.find((category) => category.id === categoryId);

  return (
    <div className="space-y-6">
      <section aria-label={t("home.feedTitle", { location: t("search.anyCategory") })}>
        <div className="mb-4 hidden flex-wrap items-center gap-2 sm:gap-3 md:flex">
          <Select
            wrapperClassName="min-w-0 flex-1 basis-28 sm:basis-40"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label={t("search.category")}
          >
            <option value="">{t("search.anyCategory")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.nameEn}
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
            href={`/search${categoryId || condition ? `?${new URLSearchParams({
              ...(selectedCategory ? { category: selectedCategory.slug } : {}),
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
