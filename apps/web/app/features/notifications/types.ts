export interface AppNotification {
  id: string;
  type: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  notifications: AppNotification[];
  nextCursor: string | null;
}
