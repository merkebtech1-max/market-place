import { BadRequestException } from '@nestjs/common';
import type { R2ClientService } from './r2-client.service.js';
import { profileScope } from '../storage-scope.js';
import { VerifyUploadService } from './verify-upload.service.js';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const KEY = `profiles/${USER_ID}/22222222-2222-2222-2222-222222222222.png`;

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);

describe('VerifyUploadService', () => {
  function createService() {
    const send = vi.fn();
    const service = new VerifyUploadService({
      bucket: 'test-bucket',
      client: { send },
    } as unknown as R2ClientService);
    return { service, send };
  }

  function headResponse(contentType: string, size: number) {
    return { ContentType: contentType, ContentLength: size };
  }

  function bodyResponse(bytes: Uint8Array) {
    return { Body: { transformToByteArray: vi.fn().mockResolvedValue(bytes) } };
  }

  it('accepts an object whose bytes match its declared type', async () => {
    const { service, send } = createService();
    send
      .mockResolvedValueOnce(headResponse('image/png', 2048))
      .mockResolvedValueOnce(bodyResponse(PNG_BYTES));

    await expect(
      service.verifyObject(KEY, profileScope(USER_ID), 3 * 1024 * 1024),
    ).resolves.toEqual({ contentType: 'image/png', size: 2048 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('rejects bytes that do not match the declared type', async () => {
    const { service, send } = createService();
    send
      .mockResolvedValueOnce(headResponse('image/png', 2048))
      .mockResolvedValueOnce(bodyResponse(JPEG_BYTES));

    await expect(
      service.verifyObject(KEY, profileScope(USER_ID), 3 * 1024 * 1024),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a key outside the expected scope before reading the object', async () => {
    const { service, send } = createService();

    await expect(
      service.verifyObject(
        'profiles/44444444-4444-4444-4444-444444444444/55555555-5555-5555-5555-555555555555.png',
        profileScope(USER_ID),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(send).not.toHaveBeenCalled();
  });

  it('enforces the scope-specific size limit', async () => {
    const { service, send } = createService();
    send.mockResolvedValueOnce(headResponse('image/png', 4 * 1024 * 1024));

    await expect(
      service.verifyObject(KEY, profileScope(USER_ID), 3 * 1024 * 1024),
    ).rejects.toThrow(BadRequestException);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
