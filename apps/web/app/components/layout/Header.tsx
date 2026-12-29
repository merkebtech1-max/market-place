"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentType, type SVGProps } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { AccountMenu, AccountMenuContent } from "@/components/layout/AccountMenu";
import {
  BellIcon,
  BookmarkIcon,
  ChatIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CloseIcon,
  HeartIcon,
  HelpCircleIcon,
  HomeIcon,
  MenuIcon,
  PackageIcon,
  SettingsIcon,
  StarIcon,
  TagIcon,
  UserIcon,
  UserPlusIcon,
} from "@/components/ui/Icon";
import { marketplaceCategories } from "@/features/catalog/components/CategoryCard";
import { getSavedListingCount } from "@/features/listings/api";
import { SAVED_LISTINGS_CHANGED_EVENT } from "@/features/listings/saved";
import { MESSAGES_READ_EVENT } from "@/features/message/action";
import { getUnreadMessageCount } from "@/features/message/queries";
import { getUnreadNotificationCount, NOTIFICATIONS_READ_EVENT } from "@/features/notifications/queries";
import { SearchInput } from "@/features/search/components/SearchInput";
import { localeShortLabels, locales, type Locale } from "@/il8n/config";
import { useLanguage, useTranslations } from "@/il8n/LanguageProvider";
import {
  getAuthSession,
  getServerAuthSession,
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

function IconBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span aria-hidden="true" className="absolute -right-2 -top-1.5 rounded-pill bg-primary px-1 text-[10px] font-semibold leading-4 text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function MessagesButton({ count }: { count: number }) {
  const t = useTranslations();
  return (
    <HeaderIconLink href="/messages" label={count ? `${t("nav.messages")} (${t("chat.unread", { count })})` : t("nav.messages")}>
      <span className="relative">
        <ChatIcon className="h-5.5 w-5.5" />
        <IconBadge count={count} />
      </span>
    </HeaderIconLink>
  );
}

function NotificationsButton({ count }: { count: number }) {
  const t = useTranslations();

  return (
    <HeaderIconLink href="/notifications" label={count ? t("notif.bellUnread", { count }) : t("header.notifications")}>
      <span className="relative">
        <BellIcon className="h-6 w-6" />
        <IconBadge count={count} />
      </span>
    </HeaderIconLink>
  );
}

function SavedButton({ count }: { count: number }) {
  const t = useTranslations();
  return (
    <HeaderIconLink href="/saved" label={count ? `${t("nav.saved")} (${count})` : t("nav.saved")}>
      <span className="relative">
        <HeartIcon className="h-5.5 w-5.5" />
        <IconBadge count={count} />
      </span>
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

const mobileCategoryIcons: ComponentType<SVGProps<SVGSVGElement>>[] = [
  UserIcon,
  UserIcon,
  TagIcon,
  UserPlusIcon,
  HomeIcon,
  SettingsIcon,
  BookmarkIcon,
  StarIcon,
  PackageIcon,
];

function useHeaderCount(userId: string | null, fetchCount: () => Promise<number>, refreshEvent: string) {
  const [result, setResult] = useState<{ userId: string; count: number }>();
  useEffect(() => {
    if (!userId) return;
    let request = 0;
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState === "hidden" || getAuthSession()?.userId !== userId) return;
      const current = ++request;
      void fetchCount()
        .then((count) => {
          if (!cancelled && current === request && getAuthSession()?.userId === userId) setResult({ userId, count });
        })
        .catch(() => { /* Keep the last known count. */ });
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener(refreshEvent, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(refreshEvent, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, fetchCount, refreshEvent]);
  return result?.userId === userId ? result.count : 0;
}

export function Header() {
  const t = useTranslations();
  const pathname = usePathname();
  const isHome = pathname === "/home";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setMobileMenuOpen(false);
  }
  const { locale } = useLanguage();
  const userId = useSyncExternalStore(
    subscribeAuthSession,
    () => getAuthSession()?.userId ?? null,
    getServerAuthSession
  );
  const isAuthenticated = Boolean(userId);
  const unreadCount = useHeaderCount(userId, getUnreadNotificationCount, NOTIFICATIONS_READ_EVENT);
  const unreadMessages = useHeaderCount(userId, getUnreadMessageCount, MESSAGES_READ_EVENT);
  const savedCount = useHeaderCount(userId, getSavedListingCount, SAVED_LISTINGS_CHANGED_EVENT);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface shadow-elevation-1">
      <div className="flex h-12 items-center justify-between px-2 md:hidden">
        <Link href="/home" aria-label={t("nav.home")} className="flex items-center text-primary">
          <Image src="/image/logo.png" alt={t("brand.name")} width={104} height={46} className="h-10 w-[96px] object-contain" />
        </Link>
        <div className="flex items-center">
          {isAuthenticated && (
            <>
              <MessagesButton count={unreadMessages} />
              <NotificationsButton count={unreadCount} />
              <SavedButton count={savedCount} />
            </>
          )}
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
            className="flex h-10 w-10 items-center justify-center text-ink-muted"
          >
            <MenuIcon className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="mx-auto hidden h-16 min-w-0 max-w-7xl items-center gap-3 px-6 md:flex">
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
            width={92}
            height={40}
            className="h-10 w-[96px] object-contain"
          />
        </Link>

        <SearchInput className="mx-auto hidden min-w-0 max-w-3xl flex-1 md:flex" />

        <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5 lg:gap-2">
          {isAuthenticated ? (
            <>
              <span className="hidden md:contents">
                <MessagesButton count={unreadMessages} />
                <NotificationsButton count={unreadCount} />
                <SavedButton count={savedCount} />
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

      <div className="px-2 pb-1.5 md:hidden">
        <SearchInput mobileHeader placeholder={locale === "am" ? "እቃዎችን ይፈልጉ" : "Search for items"} />
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] h-dvh w-screen overflow-y-auto overscroll-contain bg-surface md:hidden">
          <div className="flex h-12 items-center justify-between border-b border-border px-2">
            <Link href="/home" onClick={() => setMobileMenuOpen(false)} aria-label={t("nav.home")}>
              <Image src="/image/logo.png" alt={t("brand.name")} width={104} height={46} className="h-10 w-[96px] object-contain" />
            </Link>
            <div className="flex items-center">
              {isAuthenticated && (
                <>
                  <MessagesButton count={unreadMessages} />
                  <NotificationsButton count={unreadCount} />
                  <SavedButton count={savedCount} />
                </>
              )}
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center bg-paper text-ink-muted"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="space-y-2 border-b border-border p-3">
            <ButtonLink href="/sell" fullWidth className="h-10 min-h-10 rounded-[7px] bg-[#007782] text-sm font-semibold">
              {t("header.sellNow")}
            </ButtonLink>
            {!isAuthenticated && (
              <ButtonLink href="/sign-in" variant="outline" fullWidth className="h-10 min-h-10 rounded-[7px] border-primary/70 text-sm text-primary">
                {t("header.signUpOrLogIn")}
              </ButtonLink>
            )}
            <Link href="/support" className="flex h-10 items-center justify-center text-sm font-medium text-primary">
              Visit our Help Center
            </Link>
          </div>

          <nav aria-label="Mobile categories" className="pt-8">
            <p className="px-3 pb-3 text-xs text-ink-muted">Categories</p>
            {marketplaceCategories.map((category, index) => {
              const Icon = mobileCategoryIcons[index] ?? TagIcon;
              return (
                <Link
                  key={category.en}
                  href={category.href}
                  className="flex h-12 items-center gap-3 border-b border-border px-4 text-sm text-ink-muted hover:bg-paper hover:text-ink"
                >
                  <Icon className="h-5 w-5 text-secondary" />
                  {locale === "am" ? category.am : category.en}
                </Link>
              );
            })}
          </nav>

          {isAuthenticated && (
            <section className="mt-8 border-t border-border pt-6">
              <p className="px-3 pb-2 text-xs text-ink-muted">Account</p>
              <AccountMenuContent hideHeaderDuplicates onNavigate={() => setMobileMenuOpen(false)} />
            </section>
          )}

          <div className="border-t border-border p-3">
            <LanguageSwitcher />
          </div>
        </div>
      )}
    </header>
  );
}
