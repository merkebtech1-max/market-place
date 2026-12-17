import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';

/**
 * Initialises a single S3-compatible client pointed at Cloudflare R2 and
 * exposes it for injection into other storage services. Credentials stay
 * exclusively on the backend — nothing here is returned to the frontend.
 */
@Injectable()
export class R2ClientService implements OnModuleInit {
  private readonly logger = new Logger(R2ClientService.name);

  private _client!: S3Client;
  private _bucket!: string;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const endpoint = this.config.getOrThrow<string>('R2_ENDPOINT');
    const accessKeyId = this.config.getOrThrow<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.config.getOrThrow<string>('R2_SECRET_ACCESS_KEY');
    const bucket = this.config.getOrThrow<string>('R2_BUCKET_NAME');

    this._bucket = bucket;
    this._client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });

    this.logger.log(`R2 client initialised — bucket=${bucket}`);
  }

  get client(): S3Client {
    return this._client;
  }

  get bucket(): string {
    return this._bucket;
  }

  /** Public base URL for serving R2 objects (no trailing slash). */
  get publicBaseUrl(): string {
    return this.config.get<string>('R2_PUBLIC_BASE_URL', '').replace(/\/$/, '');
  }
}
