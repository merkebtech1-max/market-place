"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { BellIcon, ShieldIcon, StarIcon, TagIcon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLanguage } from "@/il8n/LanguageProvider";
import { cn, formatRelativeTime } from "@/lib/utils";
import { getNotifications, markNotificationsRead } from "../queries";
import type { AppNotification, NotificationPage } from "../types";

function notificationIcon(type: string) {
  if (type.startsWith("RESERVATION_")) return TagIcon;
  if (type.startsWith("RATING_")) return StarIcon;
  if (type.startsWith("ACCOUNT_") || type === "LISTING_REMOVED" || type === "REPORT_ACTIONED") return ShieldIcon;
  return BellIcon;
}

export function NotificationsView() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [page, setPage] = useState<NotificationPage>();
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"loadError" | "readError">();

  useEffect(() => {
    let cancelled = false;
    getNotifications()
      .then((result) => { if (!cancelled) setPage(result); })
      .catch(() => { if (!cancelled) setError("loadError"); });
    return () => { cancelled = true; };
  }, [retry]);

  async function loadMore() {
    if (!page?.nextCursor || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const next = await getNotifications(page.nextCursor);
      const known = new Set(page.notifications.map(({ id }) => id));
      setPage({ ...next, notifications: [...page.notifications, ...next.notifications.filter(({ id }) => !known.has(id))] });
    } catch {
      setError("loadError");
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id?: string) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await markNotificationsRead(id);
      const readAt = new Date().toISOString();
      setPage((current) => current && ({
        ...current,
        notifications: current.notifications.map((item) =>
          item.readAt || (id && item.id !== id) ? item : { ...item, readAt }
        ),
      }));
    } catch {
      setError("readError");
    } finally {
      setBusy(false);
    }
  }

  function displayText(item: AppNotification, field: "title" | "body") {
    return locale === "am" ? item[`${field}Am`] || item[`${field}En`] : item[`${field}En`] || item[`${field}Am`];
  }

  function notificationHref(item: AppNotification) {
    if (item.data?.path?.startsWith("/") && !item.data.path.startsWith("//")) return item.data.path;
    if (item.type.startsWith("RESERVATION_") && item.data?.listingId) return `/dashboard/listings/${item.data.listingId}`;
    if (item.type.startsWith("RESERVATION_")) return "/reservations";
    if (item.type.startsWith("LISTING_")) return item.data?.listingId ? `/dashboard/listings/${item.data.listingId}` : "/dashboard/listings";
    if (item.type.startsWith("RATING_")) return "/dashboard";
    if (item.type === "REPORT_ACTIONED") return "/support";
    if (item.type.startsWith("ACCOUNT_")) return "/profile";
    return "/notifications";
  }

  async function openNotification(item: AppNotification) {
    if (!item.readAt) await markRead(item.id);
    router.push(notificationHref(item));
  }

  return (
    <Container className="max-w-2xl px-3 py-4 sm:py-8">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-ink">{t("notif.title")}</h1>
        {(page?.nextCursor || page?.notifications.some((item) => !item.readAt)) && (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void markRead()}>
            {t("notif.markAllRead")}
          </Button>
        )}
      </div>
      {error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-2 rounded-control bg-danger-soft p-3 text-sm text-ink">
          {t(`notif.${error}`)}
          {!page && <Button variant="outline" size="sm" onClick={() => { setError(undefined); setRetry((value) => value + 1); }}>{t("notif.retry")}</Button>}
        </div>
      )}
      {!page ? !error && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : page.notifications.length === 0 ? (
        <EmptyState icon={<BellIcon />} title={t("notif.emptyTitle")} body={t("notif.emptyBody")} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {page.notifications.map((item) => {
            const Icon = notificationIcon(item.type);
            return (
              <li
                key={item.id}
                role="link"
                tabIndex={0}
                onClick={() => void openNotification(item)}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void openNotification(item); } }}
                className={cn("flex cursor-pointer items-start gap-3 px-3 py-4 transition-colors hover:bg-primary-soft/20", !item.readAt && "bg-primary-soft/30")}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("break-words text-sm text-ink", !item.readAt && "font-semibold")}>{displayText(item, "title")}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-muted">{displayText(item, "body")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <time dateTime={item.createdAt} className="text-xs text-ink-muted">{formatRelativeTime(item.createdAt, locale)}</time>
                    {!item.readAt && (
                      <Button variant="link" size="sm" disabled={busy} onClick={(event) => { event.stopPropagation(); void markRead(item.id); }}>{t("notif.markRead")}</Button>
                    )}
                  </div>
                </div>
                {!item.readAt && <span aria-label={t("notif.unread")} className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
              </li>
            );
          })}
        </ul>
      )}
      {page?.nextCursor && (
        <Button variant="outline" className="mt-4 w-full" disabled={busy} onClick={() => void loadMore()}>{t("notif.loadMore")}</Button>
      )}
    </Container>
  );
}
