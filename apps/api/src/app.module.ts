import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersCatalogModule } from './users-catalog/users-catalog.module.js';
import { ListingsModule } from './listings/listings.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { TransactionsModule } from './transactions/transactions.module.js';
import { ModerationModule } from './moderation/moderation.module.js';
import { RatingsModule } from './ratings/ratings.module.js';
import { AdminModule } from './admin/admin.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

import { StorageModule } from './storage/storage.module.js';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
    }),
    // Registers the cron scheduler once at the root — must not be imported in
    // child modules.
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    StorageModule,
    UsersCatalogModule,
    ListingsModule,
    MessagingModule,
    TransactionsModule,
    ModerationModule,
    RatingsModule,
    AdminModule,
    CategoriesModule,
    LocationsModule,
    JobsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
