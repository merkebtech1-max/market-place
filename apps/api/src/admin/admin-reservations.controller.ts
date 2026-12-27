import { Controller, Get, NotFoundException, Param, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import type { Prisma } from '../generated/prisma/client.js';
import { ReservationStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModeratorGuard } from './moderator.guard.js';

class ListAdminReservationsDto {
  @IsOptional()
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;
}

const PAGE_SIZE = 20;

const reservationSummary = {
  id: true,
  status: true,
  createdAt: true,
  listing: { select: { id: true, title: true } },
  buyer: { select: { id: true, displayName: true } },
  seller: { select: { id: true, displayName: true } },
  payment: { select: { status: true } },
} satisfies Prisma.ReservationSelect;

@Controller('admin/reservations')
@UseGuards(AuthGuard('jwt'), ModeratorGuard)
export class AdminReservationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query() query: ListAdminReservationsDto) {
    const { page, status } = query;
    const where = status ? { status } : {};
    const [data, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: reservationSummary,
      }),
      this.prisma.reservation.count({ where }),
    ]);
    return { success: true, data, pagination: { page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) } } as const;
  }

  @Get(':id')
  async getDetail(@Param('id') id: string) {
    const data = await this.prisma.reservation.findUnique({
      where: { id },
      select: {
        ...reservationSummary,
        expiresAt: true,
        completedAt: true,
        completionMethod: true,
        commissionCents: true,
        listing: { select: { ...reservationSummary.listing.select, priceCents: true } },
        payment: {
          select: {
            status: true,
            provider: true,
            amountCents: true,
            providerFeeCents: true,
            paidAt: true,
          },
        },
      },
    });
    if (!data) throw new NotFoundException('Reservation not found.');
    return { success: true, data } as const;
  }
}
