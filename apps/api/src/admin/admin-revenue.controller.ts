import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Matches } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModeratorGuard } from './moderator.guard.js';

const DAY_MS = 86_400_000;
// Addis Ababa is UTC+3 for the marketplace's reporting dates.
const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;

class AdminRevenueQuery {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;
}

function calendarDate(value: string): number {
  const time = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Enter valid start and end dates.');
  }
  return time;
}

interface RevenueDay {
  day: string;
  reservations: number;
  verifiedPayments: number;
  reservationFeeCents: number;
  providerFeeCents: number;
}

@Controller('admin/revenue')
@UseGuards(AuthGuard('jwt'), ModeratorGuard)
export class AdminRevenueController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getRevenue(@Query() query: AdminRevenueQuery) {
    const first = calendarDate(query.from);
    const last = calendarDate(query.to);
    if (last < first || last - first >= 366 * DAY_MS) {
      throw new BadRequestException('Choose a date range of 1 to 366 days.');
    }

    const start = new Date(first - ADDIS_OFFSET_MS).toISOString();
    const end = new Date(last + DAY_MS - ADDIS_OFFSET_MS).toISOString();
    // Prisma stores these timestamp-without-time-zone columns in UTC.
    // Compare against UTC bounds and group each event by its Addis Ababa day.
    const [reservations, payments] = await this.prisma.$transaction([
      this.prisma.$queryRaw<{ day: string; count: bigint }[]>`
        SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM-DD') AS day,
               count(*) AS count
        FROM "Reservation"
        WHERE "createdAt" >= (${start}::timestamptz AT TIME ZONE 'UTC')
          AND "createdAt" < (${end}::timestamptz AT TIME ZONE 'UTC')
        GROUP BY 1
      `,
      this.prisma.$queryRaw<{ day: string; count: bigint; reservationFees: bigint; providerFees: bigint }[]>`
        SELECT to_char("paidAt" + interval '3 hours', 'YYYY-MM-DD') AS day,
               count(*) AS count,
               sum("amountCents") AS "reservationFees",
               sum("providerFeeCents") AS "providerFees"
        FROM "Payment"
        WHERE "status" = 'VERIFIED'
          AND "paidAt" >= (${start}::timestamptz AT TIME ZONE 'UTC')
          AND "paidAt" < (${end}::timestamptz AT TIME ZONE 'UTC')
        GROUP BY 1
      `,
    ]);

    const reservationsByDay = new Map(reservations.map((row) => [row.day, row.count]));
    const paymentsByDay = new Map(payments.map((row) => [row.day, row]));
    const totals = { reservations: 0, verifiedPayments: 0, reservationFeeCents: 0, providerFeeCents: 0 };
    const days: RevenueDay[] = [];
    for (let time = first; time <= last; time += DAY_MS) {
      const day = new Date(time).toISOString().slice(0, 10);
      const payment = paymentsByDay.get(day);
      const row = {
        day,
        reservations: Number(reservationsByDay.get(day) ?? 0),
        verifiedPayments: Number(payment?.count ?? 0),
        reservationFeeCents: Number(payment?.reservationFees ?? 0),
        providerFeeCents: Number(payment?.providerFees ?? 0),
      };
      days.push(row);
      totals.reservations += row.reservations;
      totals.verifiedPayments += row.verifiedPayments;
      totals.reservationFeeCents += row.reservationFeeCents;
      totals.providerFeeCents += row.providerFeeCents;
    }

    return { success: true, data: { totals, days } } as const;
  }
}
