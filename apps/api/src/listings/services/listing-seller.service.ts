import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListingModel } from '../../generated/prisma/models/Listing.js';

@Injectable()
export class ListingSellerService {
  private readonly logger = new Logger(ListingSellerService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSellerListings(sellerId: string): Promise<Array<ListingModel & { reservationSummary: { status: string; paidCents: number } | null }>> {
    this.logger.log(`[START] Fetching all listings for seller=${sellerId}`);

    try {
      const listings = await this.prisma.listing.findMany({
        where: { sellerId },
        include: {
          images: { orderBy: { position: 'asc' } },
          category: true,
          city: true,
          subcity: true,
          reservations: {
            where: { status: 'RESERVED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, agreedPriceCents: true, commissionCents: true, payment: { select: { amountCents: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      this.logger.log(`[SUCCESS] Retrieved ${listings.length} listings for seller=${sellerId}`);
      return listings.map(({ reservations, ...listing }) => ({
        ...listing,
        reservationSummary: reservations[0]
          ? { status: reservations[0].status, agreedPriceCents: reservations[0].agreedPriceCents, paidCents: reservations[0].payment?.amountCents ?? reservations[0].commissionCents ?? 0 }
          : null,
      }));
    } catch (error) {
      this.logger.error(`[ERROR] Failed to get listings for seller=${sellerId} - ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw new BadRequestException('Unable to retrieve your listings at this time. Please try again later.');
    }
  }
}
