import type { NotificationType } from '../../generated/prisma/enums.js';

export interface ListingApprovedContext {
  listingTitle: string;
}

export interface ListingRemovedContext {
  listingTitle: string;
  reason: string;
}

export interface ListingExpiringSoonContext {
  listingTitle: string;
  expiryDate: string;
}

export interface ListingExpiredContext {
  listingTitle: string;
}

export interface ReservationCreatedContext {
  listingTitle: string;
  buyerName?: string;
}

export interface ReservationCompletedContext {
  listingTitle: string;
}

export interface ReservationAutoCompletedContext {
  listingTitle: string;
}

export interface ReservationCancelledContext {
  listingTitle: string;
  reason: string;
}

export interface DisputeOpenedContext {
  reservationId: string;
  reason: string;
}

export interface DisputeResolvedContext {
  reservationId: string;
  resolution: string;
}

export interface RefundProcessedContext {
  amount: string;
  reason: string;
}

export interface RatingPromptContext {
  listingTitle: string;
}

export interface RatingReceivedContext {
  rating: number;
  comment?: string;
}

export interface ReportActionedContext {
  targetType: string;
  resolution: string;
}

export interface AccountSuspendedContext {
  reason: string;
}

export interface AccountRestoredContext {}

export interface TermsViolationContext {
  violationType: string;
  description: string;
}

/**
 * One entry per templated notification type.
 * SYSTEM is intentionally absent: admin broadcasts carry their own text
 * and never go through the template registry.
 */
export interface TemplateContextMap {
  LISTING_APPROVED: ListingApprovedContext;
  LISTING_REMOVED: ListingRemovedContext;
  LISTING_EXPIRING_SOON: ListingExpiringSoonContext;
  LISTING_EXPIRED: ListingExpiredContext;
  RESERVATION_CREATED: ReservationCreatedContext;
  RESERVATION_COMPLETED: ReservationCompletedContext;
  RESERVATION_AUTO_COMPLETED: ReservationAutoCompletedContext;
  RESERVATION_CANCELLED: ReservationCancelledContext;
  DISPUTE_OPENED: DisputeOpenedContext;
  DISPUTE_RESOLVED: DisputeResolvedContext;
  REFUND_PROCESSED: RefundProcessedContext;
  RATING_PROMPT: RatingPromptContext;
  RATING_RECEIVED: RatingReceivedContext;
  REPORT_ACTIONED: ReportActionedContext;
  ACCOUNT_SUSPENDED: AccountSuspendedContext;
  ACCOUNT_RESTORED: AccountRestoredContext;
  TERMS_VIOLATION: TermsViolationContext;
}

export type TemplatedType = keyof TemplateContextMap;

export type ContextForType<K extends TemplatedType> = TemplateContextMap[K];

/** Union of every context shape (kept for any code that imported it before). */
export type TemplateContext = TemplateContextMap[TemplatedType];

/**
 * Compile-time guard: if someone adds a value to the NotificationType enum
 * in schema.prisma without adding it to TemplateContextMap (or excluding it
 * above), this line fails to compile.
 */
type MissingFromContextMap = Exclude<NotificationType, 'SYSTEM' | TemplatedType>;
export const notificationTypesAreExhaustive: [MissingFromContextMap] extends [never]
  ? true
  : never = true;
