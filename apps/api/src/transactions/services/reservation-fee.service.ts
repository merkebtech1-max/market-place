import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface ReservationFeeQuote {
  commissionTierId: string;
  commissionCents: number;
  percentageBps: number;
  minimumApplied?: true;
}

/** Resolves the active price tier and calculates the server-owned reservation fee. */
@Injectable()
export class ReservationFeeService {
  constructor(private readonly prisma: PrismaService) {}

  async quote(priceCents: number): Promise<ReservationFeeQuote> {
    if (!Number.isSafeInteger(priceCents) || priceCents < 100) {
      throw new BadRequestException(
        'A listing must cost at least ETB 1 to be reserved.',
      );
    }

    const tier = await this.prisma.commissionTier.findFirst({
      where: {
        isActive: true,
        minPriceCents: { lte: priceCents },
        OR: [{ maxPriceCents: null }, { maxPriceCents: { gte: priceCents } }],
      },
      orderBy: { minPriceCents: 'desc' },
      select: {
        id: true,
        percentageBps: true,
        minFeeCents: true,
        maxFeeCents: true,
      },
    });

    if (!tier) {
      throw new InternalServerErrorException(
        'Reservation pricing is not configured for this listing price.',
      );
    }
    if (
      !Number.isInteger(tier.percentageBps) ||
      tier.percentageBps <= 0 ||
      tier.percentageBps > 10_000
    ) {
      throw new InternalServerErrorException(
        'The active reservation pricing tier is invalid.',
      );
    }

    const percentageFeeCents = Math.round(
      (priceCents * tier.percentageBps) / 10_000,
    );
    let commissionCents = percentageFeeCents;
    if (tier.minFeeCents !== null)
      commissionCents = Math.max(commissionCents, tier.minFeeCents);
    if (tier.maxFeeCents !== null)
      commissionCents = Math.min(commissionCents, tier.maxFeeCents);

    if (!Number.isSafeInteger(commissionCents) || commissionCents <= 0) {
      throw new InternalServerErrorException(
        'The calculated reservation fee is invalid.',
      );
    }

    return {
      commissionTierId: tier.id,
      commissionCents,
      percentageBps: tier.percentageBps,
      ...(commissionCents > percentageFeeCents ? { minimumApplied: true } : {}),
    };
  }
}
