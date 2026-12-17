import { Controller, Get, Patch, Param, Query, UseGuards, Post, Body, Logger } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../auth/jwt/jwt-token.service.js';
import { NotificationsService } from './services/notifications.service.js';
import { GetNotificationsDto } from './dto/get-notifications.dto.js';
import { AdminAnnouncementDto } from './dto/admin-announcement.dto.js';
import { ModeratorGuard } from '../admin/moderator.guard.js';
import type { Prisma } from '../generated/prisma/client.js';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  /**
   * Get notifications for the authenticated user.
   */
  @Get()
  async getNotifications(
    @CurrentUser() user: TokenPayload,
    @Query() query: GetNotificationsDto,
  ) {
    try {
      this.logger.debug(`[GET] Fetching notifications for userId=${user.sub}`);
      const result = await this.notificationsService.getNotifications(
        user.sub,
        query.limit,
        query.cursor,
      );
      this.logger.log(`[GET] Successfully fetched ${result.notifications.length} notifications for userId=${user.sub}`);
      return result;
    } catch (error) {
      this.logger.error(`[GET] Failed to fetch notifications for userId=${user.sub} - ${this.errorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Get unread count for the authenticated user.
   */
  @Get('unread-count')
  async getUnreadCount(@CurrentUser() user: TokenPayload) {
    try {
      this.logger.debug(`[COUNT] Fetching unread count for userId=${user.sub}`);
      const count = await this.notificationsService.getUnreadCount(user.sub);
      this.logger.log(`[COUNT] Unread count for userId=${user.sub}: ${count}`);
      return { count };
    } catch (error) {
      this.logger.error(`[COUNT] Failed to fetch unread count for userId=${user.sub} - ${this.errorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Mark all notifications as read for the authenticated user.
   */
  @Patch('read-all')
  async markAllAsRead(@CurrentUser() user: TokenPayload) {
    try {
      this.logger.debug(`[READ_ALL] Marking all notifications as read for userId=${user.sub}`);
      await this.notificationsService.markAllAsRead(user.sub);
      this.logger.log(`[READ_ALL] Successfully marked all notifications as read for userId=${user.sub}`);
    } catch (error) {
      this.logger.error(`[READ_ALL] Failed to mark all as read for userId=${user.sub} - ${this.errorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Mark a specific notification as read.
   */
  @Patch(':notificationId/read')
  async markAsRead(
    @CurrentUser() user: TokenPayload,
    @Param('notificationId') notificationId: string,
  ) {
    try {
      this.logger.debug(`[READ] Marking notification as read: notificationId=${notificationId}, userId=${user.sub}`);
      await this.notificationsService.markAsRead(user.sub, notificationId);
      this.logger.log(`[READ] Successfully marked notification as read: notificationId=${notificationId}, userId=${user.sub}`);
    } catch (error) {
      this.logger.error(`[READ] Failed to mark notification as read: notificationId=${notificationId}, userId=${user.sub} - ${this.errorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Create a system/admin announcement.
   * Requires MODERATOR or ADMIN role.
   */
  @Post('system')
  @UseGuards(ModeratorGuard)
  async createSystemAnnouncement(
    @CurrentUser() user: TokenPayload,
    @Body() dto: AdminAnnouncementDto,
  ) {
    try {
      this.logger.debug(`[SYSTEM] Creating system announcement by actor=${user.sub}, audience=${dto.audience}`);
      
      if (dto.audience === 'ALL') {
        const result = await this.notificationsService.sendSystemNotificationToAll(
          user.sub,
          dto.titleEn,
          dto.titleAm,
          dto.bodyEn,
          dto.bodyAm,
          dto.data as Prisma.InputJsonValue | undefined,
        );
        this.logger.log(`[SYSTEM] Successfully sent system announcement to ${result.count} users, actor=${user.sub}`);
        return { message: 'System announcement sent to all users', count: result.count };
      } else {
        const notification = await this.notificationsService.sendSystemNotificationToUser(
          user.sub,
          dto.userId,
          dto.titleEn,
          dto.titleAm,
          dto.bodyEn,
          dto.bodyAm,
          dto.data as Prisma.InputJsonValue | undefined,
        );
        this.logger.log(`[SYSTEM] Successfully sent system notification to userId=${dto.userId}, actor=${user.sub}`);
        return { message: 'System notification sent', notificationId: notification.id };
      }
    } catch (error) {
      this.logger.error(`[SYSTEM] Failed to create system announcement by actor=${user.sub}, audience=${dto.audience} - ${this.errorMessage(error)}`);
      throw error;
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
