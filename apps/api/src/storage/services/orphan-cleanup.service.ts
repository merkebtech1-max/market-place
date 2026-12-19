import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import { PrismaService } from '../../prisma/prisma.service.js';
import { R2ClientService } from './r2-client.service.js';
import { DeleteStorageObjectService } from './delete-storage-object.service.js';

/** Prefixes under which images are stored. Listing and profile photos share the bucket. */
const STORAGE_PREFIXES = ['listings/', 'profiles/'] as const;

interface CleanupResult {
  scanned: number;
  orphans: number;
  deleted: number;
  skipped: number;
  failed: number;
}

/**
 * Scheduled job that finds R2 objects with no corresponding ListingImage row
 * or User.avatarKey and deletes them (or logs them in dry-run mode).
 *
 * Safety rules:
 * - Only objects older than ORPHAN_CLEANUP_GRACE_HOURS are considered.
 *   This protects in-flight uploads that have been PUT to R2 but not yet
 *   confirmed via /storage/confirm-upload or /storage/profile/confirm-upload.
 * - If the database query fails the entire run aborts. We must never treat
 *   a DB error as an empty set of referenced keys.
 * - The job holds an in-memory lock to prevent overlapping executions within
 *   the same process. For multi-instance deployments a distributed lock
 *   (e.g. a DB advisory lock or Redis) would be needed.
 */
@Injectable()
export class OrphanCleanupService {
  private readonly logger = new Logger(OrphanCleanupService.name);
  private isRunning = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly r2: R2ClientService,
    private readonly deleteObject: DeleteStorageObjectService,
  ) {}

  // ─── Scheduled entry point ──────────────────────────────────────────────────

  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'UTC' })
  async handleScheduledCleanup(): Promise<void> {
    // Env vars arrive as strings — parse explicitly rather than relying on
    // implicit truthiness ("false" is truthy in JS).
    const enabled = this.config.get<string>('ENABLE_ORPHAN_CLEANUP', 'false') === 'true';
    if (!enabled) {
      this.logger.debug('Orphan cleanup is disabled (ENABLE_ORPHAN_CLEANUP != "true"). Skipping.');
      return;
    }

    await this.runCleanup();
  }

  // ─── Core cleanup logic ─────────────────────────────────────────────────────

  async runCleanup(): Promise<CleanupResult> {
    if (this.isRunning) {
      this.logger.warn('Orphan cleanup already in progress — skipping overlapping execution.');
      return { scanned: 0, orphans: 0, deleted: 0, skipped: 0, failed: 0 };
    }

    this.isRunning = true;

    const result: CleanupResult = { scanned: 0, orphans: 0, deleted: 0, skipped: 0, failed: 0 };

    try {
      // Deletion is permitted only when explicitly set to "false" — any other
      // value (including typos, missing var, or empty string) keeps dry-run on.
      const dryRun = this.config.get<string>('ORPHAN_CLEANUP_DRY_RUN', 'true') !== 'false';

      const graceHours = Number(
        this.config.get<string>('ORPHAN_CLEANUP_GRACE_HOURS', '24'),
      );
      if (!Number.isFinite(graceHours) || graceHours < 24) {
        throw new Error(
          'ORPHAN_CLEANUP_GRACE_HOURS must be a valid number of at least 24.',
        );
      }

      const cutoff = new Date(Date.now() - graceHours * 60 * 60 * 1000);

      this.logger.log(
        `[START] Orphan cleanup — dryRun=${dryRun}, graceHours=${graceHours}, cutoff=${cutoff.toISOString()}`,
      );
      // Step 1 — Fetch the full set of referenced storage keys from the DB.
      // If this fails we abort immediately: an empty set would cause every
      // object to look like an orphan and trigger mass deletion.
      const referencedKeys = await this.loadReferencedKeys();

      // Step 2 — Page through each storage prefix and process its objects.
      for (const prefix of STORAGE_PREFIXES) {
        let continuationToken: string | undefined;

        do {
          const response = await this.r2.client.send(
            new ListObjectsV2Command({
              Bucket: this.r2.bucket,
              Prefix: prefix,
              ContinuationToken: continuationToken,
            }),
          );

          for (const obj of response.Contents ?? []) {
            const key = obj.Key;
            const lastModified = obj.LastModified;

            if (!key || !lastModified) continue;

            result.scanned++;

            // Skip objects within the grace period — they may be mid-upload.
            if (lastModified > cutoff) continue;

            // Skip objects whose key is in the database.
            if (referencedKeys.has(key)) continue;

            // This object is an orphan.
            result.orphans++;

            if (dryRun) {
              this.logger.log(
                `[DRY-RUN] Would delete orphan: key=${key}, lastModified=${lastModified.toISOString()}`,
              );
            } else {
              const outcome = await this.deleteOrphan(key, lastModified);
              if (outcome === 'deleted') result.deleted++;
              else if (outcome === 'skipped') result.skipped++;
              else result.failed++;
            }
          }

          if (response.IsTruncated && !response.NextContinuationToken) {
            throw new Error(
              'R2 returned a truncated listing without a continuation token.',
            );
          }
          continuationToken = response.NextContinuationToken;
        } while (continuationToken);
      }

      this.logger.log(
        `[DONE] Orphan cleanup — scanned=${result.scanned}, orphans=${result.orphans}, deleted=${result.deleted}, skipped=${result.skipped}, failed=${result.failed}, dryRun=${dryRun}`,
      );
    } catch (error) {
      this.logger.error(
        '[ERROR] Orphan cleanup aborted',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    } finally {
      this.isRunning = false;
    }

    return result;
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Loads every storageKey currently referenced by a ListingImage row or a
   * User avatar. Throws on DB failure — the caller must not proceed with an
   * empty set.
   */
  private async loadReferencedKeys(): Promise<Set<string>> {
    const [images, avatars] = await Promise.all([
      this.prisma.listingImage.findMany({ select: { storageKey: true } }),
      this.prisma.user.findMany({
        where: { avatarKey: { not: null } },
        select: { avatarKey: true },
      }),
    ]);
    const keys = [
      ...images.map((img) => img.storageKey),
      ...avatars.map((user) => user.avatarKey).filter((key): key is string => key !== null),
    ];
    this.logger.debug(`Loaded ${keys.length} referenced storage keys from DB.`);
    return new Set(keys);
  }

  /** Attempts to delete a single orphan. Returns 'deleted', 'skipped', or 'failed'. */
  private async deleteOrphan(key: string, lastModified: Date): Promise<'deleted' | 'skipped' | 'failed'> {
    // Final check: re-query the DB immediately before deletion. An image
    // confirmed between the initial snapshot and now would otherwise be
    // incorrectly deleted. This doesn't eliminate the race entirely (a commit
    // could land between this query and the R2 call), but it narrows the
    // window substantially without requiring a distributed lock.
    const [image, avatarOwner] = await Promise.all([
      this.prisma.listingImage.findUnique({ where: { storageKey: key } }),
      this.prisma.user.findFirst({ where: { avatarKey: key }, select: { id: true } }),
    ]);
    if (image || avatarOwner) {
      this.logger.warn(
        `[SKIPPED] Object became referenced during cleanup: key=${key}`,
      );
      return 'skipped';
    }

    try {
      await this.deleteObject.delete(key);
      this.logger.log(
        `[DELETED] Orphan removed: key=${key}, lastModified=${lastModified.toISOString()}`,
      );
      return 'deleted';
    } catch (error) {
      this.logger.error(
        `[FAILED] Could not delete orphan: key=${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      return 'failed';
    }
  }
}
