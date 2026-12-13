"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ChevronDownIcon, SearchIcon } from "@/components/ui/Icon";
import { useTranslations } from "@/il8n/LanguageProvider";
import { cn } from "@/lib/utils";

/**
 * The single search entry point (SRS §3.3 FR-D1) — reused in the Header and
 * the Home hero. Deliberately does not read useSearchParams: it always
 * starts a fresh query, so it never forces the pages that host it (every
 * route, via the Header) out of static rendering.
 */
export function SearchInput({
  autoFocus,
  className,
  defaultValue,
  placeholder,
  showCatalog = false,
  mobileHeader = false,
}: {
  autoFocus?: boolean;
  className?: string;
  defaultValue?: string;
  /** Pass `""` to hide the hint text (used on the home hero). */
  placeholder?: string;
  showCatalog?: boolean;
  mobileHeader?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations();
  const [query, setQuery] = useState(defaultValue ?? "");
  const hint = placeholder === undefined ? t("header.searchPlaceholder") : placeholder;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    router.push(`/search${params.toString() ? `?${params.toString()}` : ""}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={cn(
        "flex h-11 items-stretch overflow-hidden rounded-control border border-transparent bg-paper transition-colors focus-within:border-primary focus-within:bg-surface",
        mobileHeader && "h-10",
        className
      )}
    >
      {showCatalog && (
        <Link
          href="/home#categories-nav"
          className={cn(
            "hidden shrink-0 items-center gap-2 border-r border-border px-4 text-sm font-medium text-ink hover:bg-primary-soft/50 lg:flex",
            mobileHeader && "flex px-3 text-xs lg:flex"
          )}
        >
          {t("home.categoriesTitle")}
          <ChevronDownIcon className="h-4 w-4 text-ink-muted" />
        </Link>
      )}
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-3">
        <SearchIcon className="h-4 w-4 shrink-0 text-ink-muted" />
        <input
          type="search"
          name="q"
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={hint}
          aria-label={t("nav.search")}
          className="h-full w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
        />
      </div>
      <button
        type="submit"
        className={cn(
          "tap-target flex shrink-0 items-center gap-1.5 border-l border-border bg-surface px-3.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft sm:px-5",
          mobileHeader && "hidden"
        )}
      >
        <SearchIcon className="h-4 w-4 sm:hidden" />
        <span className="hidden sm:inline">{t("nav.search")}</span>
      </button>
    </form>
  );
}
