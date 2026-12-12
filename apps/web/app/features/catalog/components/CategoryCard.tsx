"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/il8n/LanguageProvider";
import type { Category } from "../types";

/** Compact marketplace category link for the horizontal navigation rail. */
export function CategoryCard({ category }: { category: Category }) {
  const { locale } = useLanguage();
  const name = locale === "am" ? category.nameAm : category.nameEn;

  return (
    <Link
      href={`/c/${category.slug}`}
      className="tap-target group flex shrink-0 items-center gap-2 border-b-2 border-transparent px-1 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:border-primary hover:text-primary"
    >
      <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-primary-soft ring-1 ring-primary/10 transition-transform group-hover:scale-105">
        <Image
          src={category.imageUrl}
          alt=""
          fill
          quality={90}
          sizes="28px"
          className="object-contain p-0.5"
        />
      </span>
      <span className="whitespace-nowrap">{name}</span>
    </Link>
  );
}

export function CategoryRail({ categories }: { categories: Category[] }) {
  return (
    <div className="scrollbar-none flex items-center gap-6 overflow-x-auto overscroll-x-contain">
      {categories.map((category) => (
        <CategoryCard key={category.id} category={category} />
      ))}
    </div>
  );
}
