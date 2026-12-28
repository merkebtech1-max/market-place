import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ReservationFeeService } from './reservation-fee.service.js';

describe('ReservationFeeService', () => {
  const prismaMock = {
    commissionTier: {
      findFirst: vi.fn(),
    },
  };
  let service: ReservationFeeService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReservationFeeService(prismaMock as any);
  });

  it.each([
    [50_000, 500, 2_500],
    [50_001, 400, 2_000],
    [100_000, 400, 4_000],
    [100_001, 300, 3_000],
    [200_000, 300, 6_000],
    [200_001, 200, 4_000],
  ])(
    'calculates the configured percentage for price=%i cents',
    async (priceCents, percentageBps, expectedFee) => {
      prismaMock.commissionTier.findFirst.mockResolvedValue({
        id: `tier-${percentageBps}`,
        percentageBps,
        minFeeCents: null,
        maxFeeCents: null,
      });

      await expect(service.quote(priceCents)).resolves.toEqual({
        commissionTierId: `tier-${percentageBps}`,
        commissionCents: expectedFee,
        percentageBps,
      });
    },
  );

  it('applies optional minimum and maximum fee limits', async () => {
    prismaMock.commissionTier.findFirst
      .mockResolvedValueOnce({
        id: 'tier',
        percentageBps: 500,
        minFeeCents: 100,
        maxFeeCents: 1_000,
      })
      .mockResolvedValueOnce({
        id: 'tier',
        percentageBps: 500,
        minFeeCents: 100,
        maxFeeCents: 1_000,
      });

    await expect(service.quote(1_000)).resolves.toMatchObject({
      commissionCents: 100,
      minimumApplied: true,
    });
    await expect(service.quote(100_000)).resolves.toMatchObject({
      commissionCents: 1_000,
    });
  });

  it('rejects prices below ETB 1', async () => {
    await expect(service.quote(99)).rejects.toThrow(BadRequestException);
  });

  it('fails safely when no active tier matches', async () => {
    prismaMock.commissionTier.findFirst.mockResolvedValue(null);
    await expect(service.quote(50_000)).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});
