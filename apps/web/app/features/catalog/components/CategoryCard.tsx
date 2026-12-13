"use client";

import Link from "next/link";
import { useLanguage } from "@/il8n/LanguageProvider";

const marketplaceCategories = [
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
    <div className="scrollbar-none flex h-12 items-stretch overflow-x-auto overscroll-x-contain">
      {marketplaceCategories.map((category) => (
        <Link
          key={category.en}
          href={category.href}
          className="flex min-h-12 shrink-0 items-center border-x border-transparent px-4 text-[15px] font-normal text-ink-muted transition-colors hover:border-border/60 hover:bg-ink/[0.025] hover:text-ink sm:px-5"
        >
          {locale === "am" ? category.am : category.en}
        </Link>
      ))}
    </div>
  );
}
