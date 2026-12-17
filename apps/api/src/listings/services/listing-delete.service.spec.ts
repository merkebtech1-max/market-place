import { BadRequestException, ConflictException } from '@nestjs/common';
import { ListingStatus, ReservationStatus } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ListingDeleteService } from './listing-delete.service.js';

describe('ListingDeleteService', () => {
  const prismaMock = {
    listing: {
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    reservation: {
      findFirst: vi.fn(),
    },
  };

  const service = new ListingDeleteService(prismaMock as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.reservation.findFirst.mockResolvedValue(null);
  });

  it('soft deletes a published listing when no transaction has started', async () => {
    prismaMock.listing.findUnique.mockResolvedValue({
      id: 'listing-1',
      sellerId: 'seller-1',
      status: ListingStatus.ACTIVE,
    });

    await expect(service.deleteListing('listing-1', 'seller-1')).resolves.toBeUndefined();
    expect(prismaMock.listing.update).toHaveBeenCalledWith({
      where: { id: 'listing-1' },
      data: { status: ListingStatus.REMOVED },
    });
    expect(prismaMock.listing.delete).not.toHaveBeenCalled();
  });

  it('blocks deletion when an active reservation exists', async () => {
    prismaMock.listing.findUnique.mockResolvedValue({
      id: 'listing-1',
      sellerId: 'seller-1',
      status: ListingStatus.ACTIVE,
    });
    prismaMock.reservation.findFirst.mockResolvedValue({ id: 'reservation-1' });

    await expect(service.deleteListing('listing-1', 'seller-1')).rejects.toThrow(ConflictException);
    expect(prismaMock.reservation.findFirst).toHaveBeenCalledWith({
      where: {
        listingId: 'listing-1',
        status: { in: [ReservationStatus.RESERVED, ReservationStatus.DISPUTED] },
      },
      select: { id: true },
    });
    expect(prismaMock.listing.update).not.toHaveBeenCalled();
    expect(prismaMock.listing.delete).not.toHaveBeenCalled();
  });

  it('still blocks a listing that is already sold', async () => {
    prismaMock.listing.findUnique.mockResolvedValue({
      id: 'listing-1',
      sellerId: 'seller-1',
      status: ListingStatus.SOLD,
    });

    await expect(service.deleteListing('listing-1', 'seller-1')).rejects.toThrow(BadRequestException);
    expect(prismaMock.listing.update).not.toHaveBeenCalled();
    expect(prismaMock.listing.delete).not.toHaveBeenCalled();
  });

  it('hard deletes a draft listing', async () => {
    prismaMock.listing.findUnique.mockResolvedValue({
      id: 'listing-1',
      sellerId: 'seller-1',
      status: ListingStatus.DRAFT,
    });

    await expect(service.deleteListing('listing-1', 'seller-1')).resolves.toBeUndefined();
    expect(prismaMock.listing.delete).toHaveBeenCalledWith({ where: { id: 'listing-1' } });
  });
});
