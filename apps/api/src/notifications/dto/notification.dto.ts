import { NotificationType } from '../../generated/prisma/enums.js';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  data: unknown;
  isPersistent: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationsResult {
  notifications: NotificationDto[];
  nextCursor: string | null;
}

export interface CreateNotificationOptions {
  userId: string;
  type: NotificationType;
  context: unknown;
  data?: unknown;
}
