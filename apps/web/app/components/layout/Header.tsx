"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { AccountMenu } from "@/components/layout/AccountMenu";
import {
  BellIcon,
  ChatIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  HeartIcon,
  HelpCircleIcon,
} from "@/components/ui/Icon";
import { SearchInput } from "@/features/search/components/SearchInput";
import { localeShortLabels, locales, type Locale } from "@/il8n/config";
import { useLanguage, useTranslations } from "@/il8n/LanguageProvider";
import {
  getIsAuthenticated,
  getServerIsAuthenticated,
  subscribeAuthSession,
} from "@/lib/auth";

function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();
  const t = useTranslations();

  return (
    <div className="relative shrink-0">
      <select
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        aria-label={t("header.language")}
        className="tap-target appearance-none rounded-control bg-transparent py-2 pl-2 pr-7 text-sm font-medium text-ink hover:bg-ink/5 focus:outline-none"
      >
        {locales.map((language) => (
          <option key={language} value={language}>
            {localeShortLabels[language]}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
    </div>
  );
}

function HeaderIconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="tap-target flex items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-primary"
    >
      {children}
    </Link>
  );
}

function MessagesButton() {
  const t = useTranslations();
  return (
    <HeaderIconLink href="/messages" label={t("nav.messages")}>
      <ChatIcon className="h-5.5 w-5.5" />
    </HeaderIconLink>
  );
}

function NotificationsButton() {
  const t = useTranslations();

  return (
    <HeaderIconLink href="/notifications" label={t("header.notifications")}>
      <BellIcon className="h-6 w-6" />
    </HeaderIconLink>
  );
}

function SavedButton() {
  const t = useTranslations();
  return (
    <HeaderIconLink href="/saved" label={t("nav.saved")}>
      <HeartIcon className="h-5.5 w-5.5" />
    </HeaderIconLink>
  );
}

function SupportButton() {
  const t = useTranslations();
  return (
    <HeaderIconLink href="/support" label={t("account.support")}>
      <HelpCircleIcon className="h-5.5 w-5.5" />
    </HeaderIconLink>
  );
}

export function Header() {
  const t = useTranslations();
  const pathname = usePathname();
  const isHome = pathname === "/home";
  const isAuthenticated = useSyncExternalStore(
    subscribeAuthSession,
    getIsAuthenticated,
    getServerIsAuthenticated
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 shadow-elevation-1 backdrop-blur supports-backdrop-filter:bg-surface/90">
      <div className="mx-auto flex h-16 min-w-0 max-w-7xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
        {!isHome && (
          <Link
            href="/home"
            aria-label={t("nav.home")}
            className="tap-target flex shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-ink/5 hover:text-ink"
          >
            <ChevronLeftIcon className="h-5.5 w-5.5" />
          </Link>
        )}

        <Link href="/home" className="flex min-w-0 shrink-0 items-center gap-2 font-bold text-primary">
          <Image
            src="/image/logo.png"
            alt={t("brand.name")}
            width={30}
            height={30}
            className="object-contain"
          />
          <span className="hidden truncate text-base sm:inline">{t("brand.name")}</span>
        </Link>

        <SearchInput showCatalog className="mx-auto hidden min-w-0 max-w-3xl flex-1 md:flex" />

        <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5 lg:gap-2">
          {isAuthenticated ? (
            <>
              <span className="hidden md:contents">
                <MessagesButton />
                <NotificationsButton />
                <SavedButton />
              </span>
              <AccountMenu />
            </>
          ) : (
            <ButtonLink
              href="/sign-in"
              variant="outline"
              size="sm"
              className="hidden h-9 min-h-9 rounded-[7px] border-primary/75 bg-white px-3.5 text-[13px] font-normal text-primary shadow-none hover:bg-primary-soft/25 md:inline-flex"
            >
              {t("header.signUpOrLogIn")}
            </ButtonLink>
          )}

          <ButtonLink
            href="/sell"
            size="sm"
            className="hidden h-9 min-h-9 rounded-[7px] bg-[#007782] px-3.5 text-[13px] font-semibold shadow-none hover:bg-[#006a74] sm:inline-flex"
          >
            {t("header.sellNow")}
          </ButtonLink>

          <span className="hidden md:contents">
            <SupportButton />
          </span>
          <LanguageSwitcher />
        </div>
      </div>

      <div className="border-t border-border px-3 py-2 md:hidden">
        <SearchInput />
      </div>
    </header>
  );
}
