import { authenticatedApiRequest } from "@/lib/auth";
import type { NotificationPage } from "./types";

export const NOTIFICATIONS_READ_EVENT = "merkeb-notifications-read";

export function getNotifications(cursor?: string) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authenticatedApiRequest<NotificationPage>(`/notifications${query}`, { cache: "no-store" });
}

export async function getUnreadNotificationCount() {
  const { count } = await authenticatedApiRequest<{ count: number }>("/notifications/unread-count", { cache: "no-store" });
  return count;
}

export async function markNotificationsRead(id?: string) {
  const path = id ? `/notifications/${encodeURIComponent(id)}/read` : "/notifications/read-all";
  await authenticatedApiRequest<void>(path, { method: "PATCH" });
  window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT));
}
