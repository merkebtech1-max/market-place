import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './services/notifications.service.js';
import { TemplateRegistryService } from './templates/template-registry.service.js';
import { ModeratorGuard } from '../admin/moderator.guard.js';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, TemplateRegistryService, ModeratorGuard],
  exports: [NotificationsService],
})
export class NotificationsModule {}
