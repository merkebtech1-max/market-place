import { ReservationStatus } from '../../generated/prisma/enums.js';
import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Reservation statuses that mean money/contract work has already started.
 * A listing in one of these states is locked for editing and deletion.
 */
export const ACTIVE_TRANSACTION_STATUSES = [
  ReservationStatus.RESERVED,
  ReservationStatus.DISPUTED,
] as const;

/** True when the listing has a reservation that is still in progress. */
export async function hasActiveTransaction(
  prisma: Pick<Prisma.TransactionClient, 'reservation'>,
  listingId: string,
): Promise<boolean> {
  const active = await prisma.reservation.findFirst({
    where: {
      listingId,
      status: { in: [...ACTIVE_TRANSACTION_STATUSES] },
    },
    select: { id: true },
  });

  return active !== null;
}

/**
 * True when any reservation exists for the listing, regardless of status.
 * Used for edits: once a buyer transaction has been attached to a listing,
 * its details are frozen even if the transaction later completes or cancels.
 */
export async function hasListingTransaction(
  prisma: Pick<Prisma.TransactionClient, 'reservation'>,
  listingId: string,
): Promise<boolean> {
  const reservation = await prisma.reservation.findFirst({
    where: { listingId },
    select: { id: true },
  });

  return reservation !== null;
}
