import { BadRequestException, ConflictException } from '@nestjs/common';
import { ListingStatus, ReservationStatus } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { DeleteStorageObjectService } from './delete-storage-object.service.js';
import type { PresignedUploadService } from './presigned-upload.service.js';
import type { VerifyUploadService } from './verify-upload.service.js';
import { StorageImageService } from './storage-image.service.js';

describe('StorageImageService.deleteImage', () => {
  const image = {
    id: 'image-1',
    listingId: 'listing-1',
    storageKey: 'listings/listing-1/photo.jpg',
  };

  function createService(status: ListingStatus, imageCount: number, activeReservation = false) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      listingImage: {
        findUnique: vi.fn().mockResolvedValue(image),
        count: vi.fn().mockResolvedValue(imageCount),
        delete: vi.fn().mockResolvedValue(image),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn(),
      },
      listing: {
        findUnique: vi.fn().mockResolvedValue({ status }),
      },
    };

    const prismaMock = {
      listing: {
        findUnique: vi.fn().mockResolvedValue({ sellerId: 'seller-1', status }),
      },
      listingImage: {
        findUnique: vi.fn().mockResolvedValue(image),
      },
      reservation: {
        findFirst: vi.fn().mockResolvedValue(activeReservation ? { id: 'reservation-1' } : null),
      },
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(tx)),
    };

    const deleteObject = { delete: vi.fn().mockResolvedValue(undefined) };

    const service = new StorageImageService(
      prismaMock as unknown as PrismaService,
      {} as PresignedUploadService,
      {} as VerifyUploadService,
      deleteObject as unknown as DeleteStorageObjectService,
    );

    return { service, prismaMock, tx, deleteObject };
  }

  it('removes a photo from a published listing when more than one remains', async () => {
    const { service, tx, deleteObject } = createService(ListingStatus.ACTIVE, 2);

    await expect(service.deleteImage('image-1', 'seller-1')).resolves.toBeUndefined();
    expect(tx.listingImage.delete).toHaveBeenCalledWith({ where: { id: 'image-1' } });
    expect(deleteObject.delete).toHaveBeenCalledWith(image.storageKey);
  });

  it('refuses to remove the final photo from a published listing', async () => {
    const { service, tx, deleteObject } = createService(ListingStatus.ACTIVE, 1);

    await expect(service.deleteImage('image-1', 'seller-1')).rejects.toThrow(BadRequestException);
    expect(tx.listingImage.delete).not.toHaveBeenCalled();
    expect(deleteObject.delete).not.toHaveBeenCalled();
  });

  it('allows a draft listing to have all photos removed', async () => {
    const { service, tx } = createService(ListingStatus.DRAFT, 1);

    await expect(service.deleteImage('image-1', 'seller-1')).resolves.toBeUndefined();
    expect(tx.listingImage.delete).toHaveBeenCalledWith({ where: { id: 'image-1' } });
  });

  it('locks photo edits while a transaction is in progress', async () => {
    const { service, prismaMock, tx } = createService(ListingStatus.ACTIVE, 3, true);

    await expect(service.deleteImage('image-1', 'seller-1')).rejects.toThrow(ConflictException);
    expect(prismaMock.reservation.findFirst).toHaveBeenCalledWith({
      where: {
        listingId: 'listing-1',
        status: { in: [ReservationStatus.RESERVED, ReservationStatus.DISPUTED] },
      },
      select: { id: true },
    });
    expect(tx.listingImage.delete).not.toHaveBeenCalled();
  });
});
