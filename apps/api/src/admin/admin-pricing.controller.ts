import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModeratorGuard } from './moderator.guard.js';

@Controller('admin/pricing')
@UseGuards(AuthGuard('jwt'), ModeratorGuard)
export class AdminPricingController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('reservation-fee-tiers')
  async listReservationFeeTiers() {
    const data = await this.prisma.commissionTier.findMany({
      orderBy: [{ isActive: 'desc' }, { minPriceCents: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        minPriceCents: true,
        maxPriceCents: true,
        percentageBps: true,
        minFeeCents: true,
        maxFeeCents: true,
        isActive: true,
      },
    });
    return { success: true, data } as const;
  }
}
