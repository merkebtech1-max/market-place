import { RenderedNotification } from '../rendered-notification.type.js';
import {
  ListingApprovedContext,
  ListingRemovedContext,
  ListingExpiringSoonContext,
  ListingExpiredContext,
  ReservationCreatedContext,
  ReservationCompletedContext,
  ReservationAutoCompletedContext,
  ReservationCancelledContext,
  DisputeOpenedContext,
  DisputeResolvedContext,
  RefundProcessedContext,
  RatingPromptContext,
  RatingReceivedContext,
  ReportActionedContext,
  AccountSuspendedContext,
  AccountRestoredContext,
  TermsViolationContext,
} from '../template-contexts.type.js';

export const listingApprovedTemplate = (
  context: ListingApprovedContext,
): RenderedNotification => ({
  titleEn: 'Listing Approved',
  titleAm: 'ማስታወቂያዎ ጸድቋል',
  bodyEn: `Your listing "${context.listingTitle}" has been approved and is now visible to other users.`,
  bodyAm: `ማስታወቂያዎ ጸድቆ አሁን ለሌሎች ተጠቃሚዎች ይታያል።`,
  isPersistent: false,
});

export const listingRemovedTemplate = (
  context: ListingRemovedContext,
): RenderedNotification => ({
  titleEn: 'Listing Removed',
  titleAm: 'ማስታወቂያዎ ተወግዷል',
  bodyEn: `Your listing "${context.listingTitle}" has been removed. Reason: ${context.reason}`,
  bodyAm: `ማስታወቂያዎ ተወግዷል። ምክንያቱ፦ ${context.reason}`,
  isPersistent: true,
});

export const listingExpiringSoonTemplate = (
  context: ListingExpiringSoonContext,
): RenderedNotification => ({
  titleEn: 'Listing Expiring Soon',
  titleAm: 'የማስታወቂያዎ ጊዜ በቅርቡ ያበቃል',
  bodyEn: `Your listing "${context.listingTitle}" will expire on ${context.expiryDate}.`,
  bodyAm: `የማስታወቂያዎ ጊዜ በ${context.expiryDate} ያበቃል።`,
  isPersistent: false,
});

export const listingExpiredTemplate = (
  context: ListingExpiredContext,
): RenderedNotification => ({
  titleEn: 'Listing Expired',
  titleAm: 'የማስታወቂያዎ ጊዜ አልፏል',
  bodyEn: `Your listing "${context.listingTitle}" has expired.`,
  bodyAm: `የማስታወቂያዎ ጊዜ አልፏል።`,
  isPersistent: false,
});

export const reservationCreatedTemplate = (
  context: ReservationCreatedContext,
): RenderedNotification => ({
  titleEn: 'New Reservation',
  titleAm: 'አዲስ የግዢ ማስያዣ',
  bodyEn: context.buyerName
    ? `${context.buyerName} has reserved your listing "${context.listingTitle}".`
    : `Your listing "${context.listingTitle}" has been reserved.`,
  bodyAm: `አንድ ተጠቃሚ ማስታወቂያዎን ለመግዛት አስይዟል።`,
  isPersistent: false,
});

export const reservationCompletedTemplate = (
  context: ReservationCompletedContext,
): RenderedNotification => ({
  titleEn: 'Reservation Completed',
  titleAm: 'የግዢ ማስያዣው ተጠናቅቋል',
  bodyEn: `Your reservation for "${context.listingTitle}" has been completed.`,
  bodyAm: `ያደረጉት የግዢ ማስያዣ ተጠናቅቋል።`,
  isPersistent: false,
});

export const reservationAutoCompletedTemplate = (
  context: ReservationAutoCompletedContext,
): RenderedNotification => ({
  titleEn: 'Reservation Auto-Completed',
  titleAm: 'የግዢ ማስያዣው በራስ-ሰር ተጠናቅቋል',
  bodyEn: `Your reservation for "${context.listingTitle}" has been automatically completed due to QR code expiry.`,
  bodyAm: `የግዢ ማስያዣው ምክንያቱ QR ኮድ ጊዜ ካለፈ በራስ-ሰር ተጠናቅቋል።`,
  isPersistent: false,
});

export const reservationCancelledTemplate = (
  context: ReservationCancelledContext,
): RenderedNotification => ({
  titleEn: 'Reservation Cancelled',
  titleAm: 'የግዢ ማስያዣው ተሰርዟል',
  bodyEn: `Your reservation for "${context.listingTitle}" has been cancelled. Reason: ${context.reason}`,
  bodyAm: `የግዢ ማስያዣው ተሰርዟል። ምክንያት፡ ${context.reason}`,
  isPersistent: true,
});

export const disputeOpenedTemplate = (
  context: DisputeOpenedContext,
): RenderedNotification => ({
  titleEn: 'Dispute Opened',
  titleAm: 'ክርክር ተከፍቷል',
  bodyEn: `A dispute has been opened for reservation ${context.reservationId}. Reason: ${context.reason}`,
  bodyAm: `ለቀጠሮ ${context.reservationId} ክርክር ተከፍቷል። ምክንያት፡ ${context.reason}`,
  isPersistent: true,
});

export const disputeResolvedTemplate = (
  context: DisputeResolvedContext,
): RenderedNotification => ({
  titleEn: 'Dispute Resolved',
  titleAm: 'ክርክሩ ተፈቷል',
  bodyEn: `The dispute for reservation ${context.reservationId} has been resolved. Resolution: ${context.resolution}`,
  bodyAm: `ለቀጠሮ ${context.reservationId} የተከፈተው ክርክር ተፈቷል። ፍትህ፡ ${context.resolution}`,
  isPersistent: true,
});

export const refundProcessedTemplate = (
  context: RefundProcessedContext,
): RenderedNotification => ({
  titleEn: 'Refund Processed',
  titleAm: 'ገንዘብዎ ተመላሽ ተደርጓል',
  bodyEn: `Your refund of ${context.amount} has been processed. Reason: ${context.reason}`,
  bodyAm: `ገንዘብዎ ተመላሽ ተደርጓል። ምክንያት፡ ${context.reason}`,
  isPersistent: true,
});

export const ratingPromptTemplate = (
  context: RatingPromptContext,
): RenderedNotification => ({
  titleEn: 'Rate Your Experience',
  titleAm: 'ተሞክሮዎን ይገምግሙ',
  bodyEn: `How was your experience with "${context.listingTitle}"? Please leave a rating.`,
  bodyAm: `ከ"${context.listingTitle}" ጋር ያጋጠምዎ ተሞክሮ እንዴት ነበር? እባክዎ ደርዝ ይስጡ።`,
  isPersistent: false,
});

export const ratingReceivedTemplate = (
  context: RatingReceivedContext,
): RenderedNotification => ({
  titleEn: 'New Rating Received',
  titleAm: 'አዲስ ደረጃ ተቀብለዋል',
  bodyEn: context.comment
    ? `You received a ${context.rating}-star rating. Comment: "${context.comment}"`
    : `You received a ${context.rating}-star rating.`,
  bodyAm: context.comment
    ? `${context.rating}-ኮከብ ደርዝ ተቀበሉ። አስተያየት፡ "${context.comment}"`
    : `${context.rating}-ኮከብ ደርዝ ተቀበሉ።`,
  isPersistent: false,
});

export const reportActionedTemplate = (
  context: ReportActionedContext,
): RenderedNotification => ({
  titleEn: 'Report Actioned',
  titleAm: 'ሪፖርትዎ ተገምግሷል',
  bodyEn: `Your report regarding ${context.targetType} has been reviewed. Resolution: ${context.resolution}`,
  bodyAm: `ስለ${context.targetType} ያቀረቡት ሪፖርት ተገምግቷል። ፍትህ፡ ${context.resolution}`,
  isPersistent: true,
});

export const accountSuspendedTemplate = (
  context: AccountSuspendedContext,
): RenderedNotification => ({
  titleEn: 'Account Suspended',
  titleAm: 'መለያዎ ታግዷል',
  bodyEn: `Your account has been suspended. Reason: ${context.reason}`,
  bodyAm: `መለያዎ ታግዷል። ምክንያት፡ ${context.reason}`,
  isPersistent: true,
});

export const accountRestoredTemplate = (
  context: AccountRestoredContext,
): RenderedNotification => ({
  titleEn: 'Account Restored',
  titleAm: 'መለያዎ እንደገና ነቅቷል',
  bodyEn: 'Your account has been restored and is now active.',
  bodyAm: 'መለያዎ እንደገና ነቅቷል።',
  isPersistent: false,
});

export const termsViolationTemplate = (
  context: TermsViolationContext,
): RenderedNotification => ({
  titleEn: 'Terms of Service Violation',
  titleAm: 'የአገልግሎት ደንብ ጥሰት',
  bodyEn: `You have violated our terms of service. Type: ${context.violationType}. ${context.description}`,
  bodyAm: `የአገልግሎት ደንብ ጥሰት። ዓይነት፡ ${context.violationType}. ${context.description}`,
  isPersistent: true,
});
