import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminController } from './admin.controller.js';
import { AdminPricingController } from './admin-pricing.controller.js';
import { AdminReservationsController } from './admin-reservations.controller.js';
import { AdminRevenueController } from './admin-revenue.controller.js';
import { AdminReportsService } from './services/admin-reports.service.js';
import { ResolveReportService } from './services/resolve-report.service.js';
import { AdminUsersService } from './services/admin-users.service.js';
import { AdminListingsService } from './services/admin-listings.service.js';
import { AdminOverviewService } from './services/admin-overview.service.js';
import { AdminAuditLogsService } from './services/admin-audit-logs.service.js';
import { RemoveListingService } from './services/remove-listing.service.js';
import { RestoreListingService } from './services/restore-listing.service.js';
import { SuspendUserService } from './services/suspend-user.service.js';
import { UnsuspendUserService } from './services/unsuspend-user.service.js';
import { DeleteUserService } from './services/delete-user.service.js';
import { RestoreUserService } from './services/restore-user.service.js';
import { ModeratorGuard } from './moderator.guard.js';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [AdminController, AdminPricingController, AdminReservationsController, AdminRevenueController],
  providers: [AdminReportsService, AdminUsersService, AdminListingsService, AdminOverviewService, AdminAuditLogsService, ResolveReportService, SuspendUserService, UnsuspendUserService, DeleteUserService, RestoreUserService, RemoveListingService, RestoreListingService, ModeratorGuard],
})
export class AdminModule {}
