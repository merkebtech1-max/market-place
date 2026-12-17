import { BadRequestException } from '@nestjs/common';
import { MAX_PROFILE_IMAGE_SIZE } from '../constants/storage-profile.constants.js';
import { profileScope } from '../storage-scope.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { DeleteStorageObjectService } from './delete-storage-object.service.js';
import type { PresignedUploadService } from './presigned-upload.service.js';
import type { VerifyUploadService } from './verify-upload.service.js';
import { ProfileImageService } from './profile-image.service.js';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const OLD_KEY = `profiles/${USER_ID}/22222222-2222-2222-2222-222222222222.jpg`;
const NEW_KEY = `profiles/${USER_ID}/33333333-3333-3333-3333-333333333333.png`;
const OTHER_KEY = `profiles/44444444-4444-4444-4444-444444444444/55555555-5555-5555-5555-555555555555.jpg`;

describe('ProfileImageService', () => {
  function createService(avatarKey: string | null) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      user: {
        findUnique: vi.fn().mockResolvedValue({ avatarKey }),
        update: vi.fn().mockResolvedValue({}),
      },
    };
    const prismaMock = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: USER_ID, avatarKey }),
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(tx)),
    };
    const presigned = { generateUploadUrl: vi.fn().mockResolvedValue({
      uploadUrl: 'https://r2.example/upload',
      storageKey: NEW_KEY,
    }) };
    const verify = { verifyObject: vi.fn().mockResolvedValue({ contentType: 'image/png', size: 1024 }) };
    const deleteObject = { deleteSilently: vi.fn().mockResolvedValue(undefined) };

    const service = new ProfileImageService(
      prismaMock as unknown as PrismaService,
      presigned as unknown as PresignedUploadService,
      verify as unknown as VerifyUploadService,
      deleteObject as unknown as DeleteStorageObjectService,
    );

    return { service, prismaMock, tx, presigned, verify, deleteObject };
  }

  it('generates a profile-scoped presigned URL for the authenticated user', async () => {
    const { service, presigned } = createService(null);

    await expect(
      service.requestUploadUrl(
        { fileName: 'me.png', contentType: 'image/png', fileSize: 1024 },
        USER_ID,
      ),
    ).resolves.toMatchObject({ storageKey: NEW_KEY });
    expect(presigned.generateUploadUrl).toHaveBeenCalledWith(
      profileScope(USER_ID),
      'image/png',
      1024,
    );
  });

  it('refuses to presign a file larger than the profile limit', async () => {
    const { service, presigned } = createService(null);

    await expect(
      service.requestUploadUrl(
        {
          fileName: 'big.png',
          contentType: 'image/png',
          fileSize: MAX_PROFILE_IMAGE_SIZE + 1,
        },
        USER_ID,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(presigned.generateUploadUrl).not.toHaveBeenCalled();
  });

  it('saves the new key and removes the old object only after the DB update', async () => {
    const { service, tx, verify, deleteObject } = createService(OLD_KEY);
    deleteObject.deleteSilently.mockImplementation(async () => {
      expect(tx.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { avatarKey: NEW_KEY },
      });
    });

    await expect(
      service.confirmUpload({ storageKey: NEW_KEY }, USER_ID),
    ).resolves.toEqual({ avatarKey: NEW_KEY });
    expect(verify.verifyObject).toHaveBeenCalledWith(
      NEW_KEY,
      profileScope(USER_ID),
      MAX_PROFILE_IMAGE_SIZE,
    );
    expect(deleteObject.deleteSilently).toHaveBeenCalledWith(OLD_KEY);
  });

  it('rejects a key belonging to another user without changing the avatar', async () => {
    const { service, tx, verify, deleteObject } = createService(OLD_KEY);

    await expect(
      service.confirmUpload({ storageKey: OTHER_KEY }, USER_ID),
    ).rejects.toThrow(BadRequestException);
    expect(verify.verifyObject).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });

  it('never deletes an old key outside the user\'s profile directory', async () => {
    const { service, deleteObject } = createService(OTHER_KEY);

    await expect(
      service.confirmUpload({ storageKey: NEW_KEY }, USER_ID),
    ).resolves.toEqual({ avatarKey: NEW_KEY });
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });

  it('keeps the current avatar when the upload fails verification', async () => {
    const { service, tx, deleteObject, verify } = createService(OLD_KEY);
    verify.verifyObject.mockRejectedValue(new BadRequestException('bad upload'));

    await expect(
      service.confirmUpload({ storageKey: NEW_KEY }, USER_ID),
    ).rejects.toThrow(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });

  it('treats a repeated confirmation of the stored key as idempotent', async () => {
    const { service, tx, verify, deleteObject } = createService(NEW_KEY);

    await expect(
      service.confirmUpload({ storageKey: NEW_KEY }, USER_ID),
    ).resolves.toEqual({ avatarKey: NEW_KEY });
    expect(verify.verifyObject).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });

  it('locks the user row, clears the key in the transaction, then deletes the object', async () => {
    const { service, tx, deleteObject } = createService(OLD_KEY);
    deleteObject.deleteSilently.mockImplementation(async () => {
      expect(tx.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { avatarKey: null },
      });
    });

    await expect(service.deleteAvatar(USER_ID)).resolves.toBeUndefined();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.user.findUnique.mock.invocationCallOrder[0]!,
    );
    expect(tx.user.findUnique.mock.invocationCallOrder[0]).toBeLessThan(
      tx.user.update.mock.invocationCallOrder[0]!,
    );
    expect(deleteObject.deleteSilently).toHaveBeenCalledWith(OLD_KEY);
  });

  it('does nothing when there is no avatar to remove', async () => {
    const { service, tx, deleteObject } = createService(null);
    tx.user.findUnique.mockResolvedValue({ avatarKey: null });

    await expect(service.deleteAvatar(USER_ID)).resolves.toBeUndefined();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });

  it('does not delete a stored key owned by another profile directory', async () => {
    const { service, tx, deleteObject } = createService(OTHER_KEY);

    await expect(service.deleteAvatar(USER_ID)).resolves.toBeUndefined();
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { avatarKey: null },
    });
    expect(deleteObject.deleteSilently).not.toHaveBeenCalled();
  });
});
