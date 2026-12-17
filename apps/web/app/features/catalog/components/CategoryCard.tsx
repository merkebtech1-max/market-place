"use client";

import Link from "next/link";
import { useLanguage } from "@/il8n/LanguageProvider";

export const marketplaceCategories = [
  { href: "/c/womens-fashion", en: "Women", am: "ሴቶች" },
  { href: "/c/mens-fashion", en: "Men", am: "ወንዶች" },
  { href: "/search?q=designer", en: "Designer", am: "ዲዛይነር" },
  { href: "/c/kids-fashion", en: "Kids", am: "ልጆች" },
  { href: "/c/home", en: "Home", am: "ቤት" },
  { href: "/c/electronics", en: "Electronics", am: "ኤሌክትሮኒክስ" },
  { href: "/search?q=books", en: "Books & Media", am: "መጻሕፍት እና ሚዲያ" },
  { href: "/search?q=collectibles", en: "Hobbies & collectibles", am: "የትርፍ ጊዜ እና ስብስቦች" },
  { href: "/search?q=sports", en: "Sports", am: "ስፖርት" },
] as const;

/** Slim, text-only marketplace navigation matching the desktop catalog bar. */
export function CategoryRail() {
  const { locale } = useLanguage();

  return (
    <div className="scrollbar-none flex items-center gap-2 overflow-x-auto overscroll-x-contain px-2 py-1.5 md:h-12 md:items-stretch md:gap-0 md:px-0 md:py-0">
      <Link
        href="/search"
        className="flex h-8 shrink-0 items-center rounded-full border border-border px-3 text-sm font-normal text-ink-muted hover:border-primary/50 hover:text-primary md:hidden"
      >
        {locale === "am" ? "ሁሉም" : "All"}
      </Link>
      {marketplaceCategories.map((category) => (
        <Link
          key={category.en}
          href={category.href}
          className="flex h-8 shrink-0 items-center rounded-full border border-border px-3 text-sm font-normal text-ink-muted transition-colors hover:border-primary/50 hover:text-primary md:h-auto md:min-h-12 md:rounded-none md:border-x md:border-y-0 md:border-transparent md:px-5 md:text-[15px] md:hover:border-border/60 md:hover:bg-ink/[0.025] md:hover:text-ink"
        >
          {locale === "am" ? category.am : category.en}
        </Link>
      ))}
    </div>
  );
}
