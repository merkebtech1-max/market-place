import {
  ALLOWED_LISTING_IMAGE_TYPES,
  type AllowedListingImageType,
} from './storage-image.constants.js';

/** Profile photos are capped lower than listing photos (3 MB vs 5 MB). */
export const MAX_PROFILE_IMAGE_SIZE = 3 * 1024 * 1024;

/** Same formats as listing photos — one bucket, one set of allowed types. */
export const ALLOWED_PROFILE_IMAGE_TYPES = ALLOWED_LISTING_IMAGE_TYPES;

export type AllowedProfileImageType = AllowedListingImageType;
