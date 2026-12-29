import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentStatus, ReservationStatus, UserStatus } from '../../generated/prisma/enums.js';

/** Lightweight listing card embedded in a reservation card. */
export interface ReservationListingCard {
  id: string;
  title: string;
  priceCents: number;
  condition: string;
  city: { id: string; nameEn: string; nameAm: string };
  subcity: { id: string; nameEn: string; nameAm: string } | null;
  firstImage: { storageKey: string; width: number | null; height: number | null; blurhash: string | null } | null;
  seller: {
    id: string;
    displayName: string;
    avatarKey: string | null;
    ratingAvg: string;
    ratingCount: number;
  };
}

/** Reservation card representation for the "my reservations" list. */
export interface ReservationCard {
  id: string;
  threadId: string;
  status: ReservationStatus;
  expiresAt: Date;
  createdAt: Date;
  listing: ReservationListingCard;
  hasRated: boolean;
  agreedPriceCents: number | null;
  payment: { status: PaymentStatus; amountCents: number } | null;
}

/** Reservation details visible to the seller who owns the listing. */
export interface SellerReservationCard {
  id: string;
  listingId: string;
  status: ReservationStatus;
  expiresAt: Date;
  createdAt: Date;
  commissionCents: number | null;
  agreedPriceCents: number | null;
  payment: { status: PaymentStatus; amountCents: number; providerFeeCents: number; paidAt: Date | null } | null;
  buyer: { id: string; displayName: string; phone: string | null; pickupPhone: string | null; email: string | null; avatarKey: string | null };
  listing: { id: string; title: string; priceCents: number; condition: string; firstImage: { storageKey: string; width: number | null; height: number | null } | null };
}

const RESERVATION_CARD_SELECT = {
  id: true,
  threadId: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  agreedPriceCents: true,
  payment: { select: { status: true, amountCents: true } },
  listing: {
    select: {
      id: true,
      title: true,
      priceCents: true,
      condition: true,
      city: { select: { id: true, nameEn: true, nameAm: true } },
      subcity: { select: { id: true, nameEn: true, nameAm: true } },
      images: {
        select: { storageKey: true, width: true, height: true, blurhash: true, position: true },
        orderBy: { position: 'asc' },
        take: 1,
      },
      seller: { select: { id: true, displayName: true, avatarKey: true, ratingAvg: true, ratingCount: true } },
    },
  },
} satisfies Prisma.ReservationSelect;

type ReservationRow = Prisma.ReservationGetPayload<{ select: typeof RESERVATION_CARD_SELECT }>;

/**
 * Owns the "my reservations" list use case.
 *
 * Returns reservations for the authenticated buyer with a lightweight
 * listing-card representation. Active (RESERVED) reservations appear first,
 * then newest first within each status group.
 */
@Injectable()
export class ReservationListService {
  private readonly logger = new Logger(ReservationListService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getPickupPhone(buyerId: string, threadId: string): Promise<string | null> {
    const reservation = await this.prisma.reservation.findFirst({
      where: {
        buyerId,
        threadId,
        status: ReservationStatus.RESERVED,
        expiresAt: { gt: new Date() },
        payment: { status: PaymentStatus.VERIFIED },
        seller: {
          status: UserStatus.ACTIVE,
          sharePickupPhone: true,
          pickupPhone: { not: null },
          blocksMade: { none: { blockedId: buyerId } },
          blocksReceived: { none: { blockerId: buyerId } },
        },
      },
      select: { seller: { select: { pickupPhone: true } } },
    });
    return reservation?.seller.pickupPhone ?? null;
  }

  async getMyReservations(buyerId: string, status?: ReservationStatus): Promise<ReservationCard[]> {
    this.logger.log(`[START] Fetching reservations for buyer=${buyerId}, status=${status || 'all'}`);

    const reservations = await this.prisma.reservation.findMany({
      where: { buyerId, ...(status ? { status } : {}) },
      select: RESERVATION_CARD_SELECT,
      orderBy: { createdAt: 'desc' },
    });

    this.logger.log(`[SUCCESS] Retrieved ${reservations.length} reservations for buyer=${buyerId}`);

    // Business ordering: active (RESERVED) first, then newest first.
    // Explicit sort rather than relying on DB enum ordering.
    const ratedListings = reservations.length
      ? await this.prisma.rating.findMany({
          where: { raterId: buyerId, listingId: { in: reservations.map((row) => row.listing.id) } },
          select: { listingId: true },
        })
      : [];
    const ratedListingIds = new Set(ratedListings.map((rating) => rating.listingId));
    const cards = reservations.map((row) => this.toCard(row, ratedListingIds.has(row.listing.id)));
    return cards.sort((a, b) => {
      if (a.status === ReservationStatus.RESERVED && b.status !== ReservationStatus.RESERVED) return -1;
      if (a.status !== ReservationStatus.RESERVED && b.status === ReservationStatus.RESERVED) return 1;
      return 0; // already sorted by createdAt DESC from the query
    });
  }

  async getSellerReservations(sellerId: string, listingId?: string): Promise<SellerReservationCard[]> {
    const reservations = await this.prisma.reservation.findMany({
      where: { sellerId, ...(listingId ? { listingId } : {}) },
      select: {
        id: true,
        listingId: true,
        agreedPriceCents: true,
        status: true,
        expiresAt: true,
        createdAt: true,
        commissionCents: true,
        payment: { select: { status: true, amountCents: true, providerFeeCents: true, paidAt: true } },
        buyer: { select: { id: true, displayName: true, phone: true, pickupPhone: true, email: true, avatarKey: true } },
        listing: {
          select: {
            id: true,
            title: true,
            priceCents: true,
            condition: true,
            images: {
              select: { storageKey: true, width: true, height: true },
              orderBy: { position: 'asc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return reservations.map(({ listing, ...reservation }) => ({
      ...reservation,
      listing: { ...listing, firstImage: listing.images[0] ?? null },
    }));
  }

  private toCard(row: ReservationRow, hasRated: boolean): ReservationCard {
    return {
      id: row.id,
      threadId: row.threadId,
      status: row.status,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      hasRated,
      agreedPriceCents: row.agreedPriceCents,
      payment: row.payment,
      listing: {
        id: row.listing.id,
        title: row.listing.title,
        priceCents: row.listing.priceCents,
        condition: row.listing.condition,
        city: row.listing.city,
        subcity: row.listing.subcity,
        firstImage: row.listing.images[0]
          ? {
              storageKey: row.listing.images[0].storageKey,
              width: row.listing.images[0].width,
              height: row.listing.images[0].height,
              blurhash: row.listing.images[0].blurhash,
            }
          : null,
        seller: {
          id: row.listing.seller.id,
          displayName: row.listing.seller.displayName,
          avatarKey: row.listing.seller.avatarKey,
          ratingAvg: row.listing.seller.ratingAvg.toString(),
          ratingCount: row.listing.seller.ratingCount,
        },
      },
    };
  }
}
