import { Injectable, Logger } from '@nestjs/common';
import { RenderedNotification } from './rendered-notification.type.js';
import { TemplatedType, ContextForType } from './template-contexts.type.js';
import {
  listingApprovedTemplate,
  listingRemovedTemplate,
  listingExpiringSoonTemplate,
  listingExpiredTemplate,
  reservationCreatedTemplate,
  reservationCompletedTemplate,
  reservationAutoCompletedTemplate,
  reservationCancelledTemplate,
  disputeOpenedTemplate,
  disputeResolvedTemplate,
  refundProcessedTemplate,
  ratingPromptTemplate,
  ratingReceivedTemplate,
  reportActionedTemplate,
  accountSuspendedTemplate,
  accountRestoredTemplate,
  termsViolationTemplate,
} from './templates/index.js';

type Renderers = {
  [K in TemplatedType]: (context: ContextForType<K>) => RenderedNotification;
};

@Injectable()
export class TemplateRegistryService {
  private readonly logger = new Logger(TemplateRegistryService.name);

  // Each key is paired with its own context type. A missing key is a
  // compile error, so a template can't be forgotten.
  private readonly renderers: Renderers = {
    LISTING_APPROVED: listingApprovedTemplate,
    LISTING_REMOVED: listingRemovedTemplate,
    LISTING_EXPIRING_SOON: listingExpiringSoonTemplate,
    LISTING_EXPIRED: listingExpiredTemplate,
    RESERVATION_CREATED: reservationCreatedTemplate,
    RESERVATION_COMPLETED: reservationCompletedTemplate,
    RESERVATION_AUTO_COMPLETED: reservationAutoCompletedTemplate,
    RESERVATION_CANCELLED: reservationCancelledTemplate,
    DISPUTE_OPENED: disputeOpenedTemplate,
    DISPUTE_RESOLVED: disputeResolvedTemplate,
    REFUND_PROCESSED: refundProcessedTemplate,
    RATING_PROMPT: ratingPromptTemplate,
    RATING_RECEIVED: ratingReceivedTemplate,
    REPORT_ACTIONED: reportActionedTemplate,
    ACCOUNT_SUSPENDED: accountSuspendedTemplate,
    ACCOUNT_RESTORED: accountRestoredTemplate,
    TERMS_VIOLATION: termsViolationTemplate,
  };

  render<K extends TemplatedType>(type: K, context: ContextForType<K>): RenderedNotification {
    this.logger.debug(`[RENDER] Rendering template for type=${type}`);
    
    try {
      const renderer = this.renderers[type] as (ctx: ContextForType<K>) => RenderedNotification;
      const result = renderer(context);
      this.logger.log(`[RENDER] Successfully rendered template for type=${type}`);
      return result;
    } catch (error) {
      this.logger.error(`[ERROR] Failed to render template for type=${type} - ${this.errorMessage(error)}`);
      throw new Error(`Failed to render notification template for type ${type}: ${this.errorMessage(error)}`);
    }
  }

  hasTemplate(type: string): type is TemplatedType {
    const has = Object.prototype.hasOwnProperty.call(this.renderers, type);
    if (!has) {
      this.logger.warn(`[HAS_TEMPLATE] Template not found for type=${type}`);
    }
    return has;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
