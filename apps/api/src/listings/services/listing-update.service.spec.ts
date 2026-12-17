import { ConflictException } from '@nestjs/common';
import { ListingStatus } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ListingValidationService } from './listing-validation.service.js';
import { ListingUpdateService } from './listing-update.service.js';

describe('ListingUpdateService', () => {
  const prismaMock = {
    listing: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    reservation: {
      findFirst: vi.fn(),
    },
  };

  const service = new ListingUpdateService(
    prismaMock as unknown as PrismaService,
    {} as ListingValidationService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.reservation.findFirst.mockResolvedValue(null);
    prismaMock.listing.update.mockImplementation(async ({ data }) => ({
      id: 'listing-1',
      ...data,
    }));
  });

  function mockListing(status: ListingStatus) {
    prismaMock.listing.findUnique.mockResolvedValue({
      id: 'listing-1',
      sellerId: 'seller-1',
      status,
    });
  }

  it('lets the seller edit a published listing without a transaction', async () => {
    mockListing(ListingStatus.ACTIVE);

    await expect(
      service.updateListing('listing-1', 'seller-1', { title: 'Updated title' }),
    ).resolves.toMatchObject({ title: 'Updated title' });
    expect(prismaMock.reservation.findFirst).toHaveBeenCalledWith({
      where: { listingId: 'listing-1' },
      select: { id: true },
    });
    expect(prismaMock.listing.update).toHaveBeenCalledTimes(1);
  });

  it('does not gate editing on the listing status alone', async () => {
    mockListing(ListingStatus.SOLD);

    await expect(
      service.updateListing('listing-1', 'seller-1', { title: 'Updated title' }),
    ).resolves.toMatchObject({ title: 'Updated title' });
    expect(prismaMock.listing.update).toHaveBeenCalledTimes(1);
  });

  it('blocks editing when a transaction is associated with the listing', async () => {
    mockListing(ListingStatus.ACTIVE);
    prismaMock.reservation.findFirst.mockResolvedValue({ id: 'reservation-1' });

    await expect(
      service.updateListing('listing-1', 'seller-1', { title: 'Updated title' }),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.listing.update).not.toHaveBeenCalled();
  });

  it('blocks a sold listing that has a completed transaction', async () => {
    mockListing(ListingStatus.SOLD);
    prismaMock.reservation.findFirst.mockResolvedValue({ id: 'reservation-1' });

    await expect(
      service.updateListing('listing-1', 'seller-1', { title: 'Updated title' }),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.listing.update).not.toHaveBeenCalled();
  });
});
