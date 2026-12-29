export interface AppNotification {
  id: string;
  type: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  data?: { reservationId?: string; listingId?: string; path?: string } | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  notifications: AppNotification[];
  nextCursor: string | null;
}
