import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { NotificationType, UserStatus } from '../../generated/prisma/enums.js';
import type { NotificationModel } from '../../generated/prisma/models/Notification.js';
import { TemplateRegistryService } from '../templates/template-registry.service.js';
import type { ContextForType, TemplatedType } from '../templates/template-contexts.type.js';
import { NotificationDto, NotificationsResult } from '../dto/notification.dto.js';

const MAX_NOTIFICATIONS_LIMIT = 50;
const DEFAULT_NOTIFICATIONS_LIMIT = 20;
const BROADCAST_CHUNK_SIZE = 1000;
const BROADCAST_TX_TIMEOUT_MS = 60_000;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly templateRegistry: TemplateRegistryService,
  ) {}

  /**
   * Create a templated notification. Called by other modules
   * (listings, transactions, moderation, ratings).
   *
   * Throws on failure. Callers that must not fail because a notification
   * failed (payment webhooks, reservation creation) should use notifySafe().
   * SYSTEM is not a templated type; use the sendSystemNotification* methods.
   */
  async notify<K extends TemplatedType>(
    userId: string,
    type: K,
    context: ContextForType<K>,
    metadata?: Prisma.InputJsonValue,
  ): Promise<NotificationDto> {
    this.logger.debug(`[CREATE] Creating notification for userId=${userId}, type=${type}`);

    try {
      const rendered = this.templateRegistry.render(type, context);

      const notification = await this.prisma.notification.create({
        data: {
          userId,
          type,
          titleEn: rendered.titleEn,
          titleAm: rendered.titleAm,
          bodyEn: rendered.bodyEn,
          bodyAm: rendered.bodyAm,
          metadata: metadata ?? undefined,
          isPersistent: rendered.isPersistent,
        },
      });

      this.logger.log(`[CREATE] Notification created: notificationId=${notification.id}, userId=${userId}, type=${type}`);
      return this.toDto(notification);
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`[ERROR] Failed to create notification for userId=${userId}, type=${type} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to create notification at this time.');
    }
  }

  /**
   * Same as notify(), but never throws. Returns null on failure (already logged).
   * Call it after the caller's own transaction has committed, not inside it.
   */
  async notifySafe<K extends TemplatedType>(
    userId: string,
    type: K,
    context: ContextForType<K>,
    metadata?: Prisma.InputJsonValue,
  ): Promise<NotificationDto | null> {
    try {
      return await this.notify(userId, type, context, metadata);
    } catch (error) {
      this.logger.error(`[SAFE_NOTIFY] Failed to create notification (swallowed): userId=${userId}, type=${type} - ${this.errorMessage(error)}`);
      return null;
    }
  }

  /**
   * Send a system notification to a single user.
   * Atomically creates the notification and an audit log entry.
   */
  async sendSystemNotificationToUser(
    actorId: string,
    userId: string | undefined,
    titleEn: string,
    titleAm: string,
    bodyEn: string,
    bodyAm: string,
    metadata?: Prisma.InputJsonValue,
  ): Promise<NotificationDto> {
    if (!userId) {
      throw new BadRequestException('userId is required when audience is USER.');
    }

    this.logger.debug(`[SYSTEM_USER] Sending system notification to userId=${userId}, actor=${actorId}`);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      this.logger.warn(`[SYSTEM_USER] User not found: userId=${userId}`);
      throw new NotFoundException('User not found.');
    }

    try {
      const notification = await this.prisma.$transaction(async (tx) => {
        const created = await tx.notification.create({
          data: {
            userId,
            type: NotificationType.SYSTEM,
            titleEn,
            titleAm,
            bodyEn,
            bodyAm,
            metadata: metadata ?? undefined,
            isPersistent: true,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'SYSTEM_NOTIFICATION_SENT',
            target: userId,
            diff: { audience: 'USER', notificationId: created.id },
          },
        });

        return created;
      });

      this.logger.log(`[SYSTEM_USER] Notification created: notificationId=${notification.id}, userId=${userId}, actor=${actorId}`);
      return this.toDto(notification);
    } catch (error) {
      this.logger.error(`[ERROR] Failed to send system notification to userId=${userId} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to send system notification at this time.');
    }
  }

  /**
   * Send a system notification to all active users.
   * Inserts in chunks inside one transaction together with the audit log entry.
   */
  async sendSystemNotificationToAll(
    actorId: string,
    titleEn: string,
    titleAm: string,
    bodyEn: string,
    bodyAm: string,
    metadata?: Prisma.InputJsonValue,
  ): Promise<{ count: number }> {
    this.logger.debug(`[SYSTEM_BROADCAST] Sending system notification to all active users, actor=${actorId}`);

    try {
      const activeUsers = await this.prisma.user.findMany({
        where: { status: UserStatus.ACTIVE },
        select: { id: true },
      });

      this.logger.log(`[SYSTEM_BROADCAST] Found ${activeUsers.length} active users`);

      if (activeUsers.length === 0) {
        this.logger.warn(`[SYSTEM_BROADCAST] No active users found, skipping broadcast`);
        return { count: 0 };
      }

      const { count } = await this.prisma.$transaction(
        async (tx) => {
          let total = 0;

          for (let i = 0; i < activeUsers.length; i += BROADCAST_CHUNK_SIZE) {
            const chunk = activeUsers.slice(i, i + BROADCAST_CHUNK_SIZE);
            const result = await tx.notification.createMany({
              data: chunk.map((user) => ({
                userId: user.id,
                type: NotificationType.SYSTEM,
                titleEn,
                titleAm,
                bodyEn,
                bodyAm,
                metadata: metadata ?? undefined,
                isPersistent: true,
              })),
            });
            total += result.count;
          }

          await tx.auditLog.create({
            data: {
              actorId,
              action: 'SYSTEM_NOTIFICATION_SENT',
              target: 'ALL_ACTIVE_USERS',
              diff: { audience: 'ALL', count: total },
            },
          });

          return { count: total };
        },
        { timeout: BROADCAST_TX_TIMEOUT_MS },
      );

      this.logger.log(`[SYSTEM_BROADCAST] Created ${count} system notifications, actor=${actorId}`);
      return { count };
    } catch (error) {
      this.logger.error(`[ERROR] Failed to broadcast system notification - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to broadcast system notification at this time.');
    }
  }

  /**
   * Get notifications for a user, newest first, with cursor pagination.
   *
   * Ordered by (createdAt DESC, id DESC). Ids are UUID v4 (random), so
   * ordering by id alone would not be chronological.
   */
  async getNotifications(
    userId: string,
    limit: number = DEFAULT_NOTIFICATIONS_LIMIT,
    cursor?: string,
  ): Promise<NotificationsResult> {
    this.logger.debug(`[FETCH] Fetching notifications for userId=${userId}, limit=${limit}, cursor=${cursor ?? 'none'}`);

    const effectiveLimit = Math.min(
      Math.max(Math.trunc(limit) || DEFAULT_NOTIFICATIONS_LIMIT, 1),
      MAX_NOTIFICATIONS_LIMIT,
    );

    try {
      const notifications = await this.prisma.notification.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: effectiveLimit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });

      const hasMore = notifications.length > effectiveLimit;
      const items = hasMore ? notifications.slice(0, effectiveLimit) : notifications;
      const nextCursor = hasMore ? items[items.length - 1].id : null;

      this.logger.log(`[FETCH] Retrieved ${items.length} notifications for userId=${userId}, hasMore=${hasMore}`);
      items.forEach((n) =>
        this.logger.log(`[DISPLAYED] notificationId=${n.id}, type=${n.type}, userId=${userId}, readAt=${n.readAt ?? 'unread'}`),
      );
      return {
        notifications: items.map((n) => this.toDto(n)),
        nextCursor,
      };
    } catch (error) {
      this.logger.error(`[ERROR] Failed to fetch notifications for userId=${userId}, limit=${effectiveLimit}, cursor=${cursor ?? 'none'} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to fetch notifications at this time.');
    }
  }

  /**
   * Get the count of unread notifications for a user.
   */
  async getUnreadCount(userId: string): Promise<number> {
    this.logger.debug(`[COUNT] Counting unread notifications for userId=${userId}`);

    try {
      const count = await this.prisma.notification.count({
        where: { userId, readAt: null },
      });

      this.logger.log(`[COUNT] Unread count for userId=${userId}: ${count}`);
      return count;
    } catch (error) {
      this.logger.error(`[ERROR] Failed to count unread notifications for userId=${userId} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to fetch unread count at this time.');
    }
  }

  /**
   * Mark a single notification as read.
   * Idempotent: if already read, returns successfully.
   */
  async markAsRead(userId: string, notificationId: string): Promise<void> {
    this.logger.debug(`[MARK] Marking notification as read: notificationId=${notificationId}, userId=${userId}`);

    try {
      const notification = await this.prisma.notification.findUnique({
        where: { id: notificationId },
      });

      if (!notification) {
        this.logger.warn(`[MARK] Notification not found: notificationId=${notificationId}`);
        throw new NotFoundException('Notification not found.');
      }

      if (notification.userId !== userId) {
        this.logger.warn(`[MARK] User does not own notification: userId=${userId}, notificationId=${notificationId}`);
        throw new ForbiddenException('You do not have permission to access this notification.');
      }

      if (notification.readAt !== null) {
        this.logger.debug(`[MARK] Notification already read: notificationId=${notificationId}`);
        return;
      }

      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { readAt: new Date() },
      });

      this.logger.log(`[MARK] Notification marked as read: notificationId=${notificationId}, userId=${userId}`);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ForbiddenException) {
        throw error;
      }
      this.logger.error(`[ERROR] Failed to mark notification as read: notificationId=${notificationId} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to mark notification as read at this time.');
    }
  }

  /**
   * Mark all notifications for a user as read.
   * Idempotent: safe to call multiple times.
   */
  async markAllAsRead(userId: string): Promise<void> {
    this.logger.debug(`[MARK_ALL] Marking all notifications as read for userId=${userId}`);

    try {
      const result = await this.prisma.notification.updateMany({
        where: { userId, readAt: null },
        data: { readAt: new Date() },
      });

      this.logger.log(`[MARK_ALL] Marked ${result.count} notifications as read for userId=${userId}`);
    } catch (error) {
      this.logger.error(`[ERROR] Failed to mark all notifications as read for userId=${userId} - ${this.errorMessage(error)}`);
      throw new BadRequestException('Unable to mark all notifications as read at this time.');
    }
  }

  private toDto(notification: NotificationModel): NotificationDto {
    return {
      id: notification.id,
      type: notification.type,
      titleEn: notification.titleEn,
      titleAm: notification.titleAm,
      bodyEn: notification.bodyEn,
      bodyAm: notification.bodyAm,
      data: notification.metadata as NotificationDto['data'],
      isPersistent: notification.isPersistent,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    };
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
