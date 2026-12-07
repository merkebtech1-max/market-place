import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface SupabaseUserResponse {
  id?: unknown;
  email?: unknown;
  email_confirmed_at?: unknown;
  app_metadata?: unknown;
  user_metadata?: unknown;
}

export interface GoogleIdentity {
  supabaseUserId: string;
  email: string;
  displayName: string;
}

@Injectable()
export class SupabaseAuthService {
  private readonly logger = new Logger(SupabaseAuthService.name);

  constructor(private readonly config: ConfigService) {}

  /** Validate a browser-issued Supabase token and return only trusted identity fields. */
  async verifyGoogleAccessToken(accessToken: string): Promise<GoogleIdentity> {
    const supabaseUrl = this.config
      .getOrThrow<string>('SUPABASE_URL')
      .replace(/\/$/, '');
    const publishableKey = this.config.getOrThrow<string>(
      'SUPABASE_PUBLISHABLE_KEY',
    );

    let response: Response;
    try {
      response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${accessToken}`,
        },
      });
    } catch (error) {
      this.logger.error(
        'Unable to contact Supabase Auth',
        error instanceof Error ? error.stack : String(error),
      );
      throw new UnauthorizedException(
        'Unable to verify Google sign-in. Please try again.',
      );
    }

    if (!response.ok) {
      this.logger.warn(
        `Supabase rejected Google access token with status=${response.status}`,
      );
      throw new UnauthorizedException(
        'Google sign-in is invalid or expired. Please try again.',
      );
    }

    const user = (await response.json()) as SupabaseUserResponse;
    if (
      typeof user.id !== 'string' ||
      typeof user.email !== 'string' ||
      typeof user.email_confirmed_at !== 'string'
    ) {
      throw new UnauthorizedException(
        'Google did not provide a verified email address.',
      );
    }

    const appMetadata = isRecord(user.app_metadata) ? user.app_metadata : {};
    const providers = Array.isArray(appMetadata.providers)
      ? appMetadata.providers
      : [];
    if (appMetadata.provider !== 'google' && !providers.includes('google')) {
      throw new UnauthorizedException(
        'This account was not verified through Google.',
      );
    }

    const metadata = isRecord(user.user_metadata) ? user.user_metadata : {};
    const metadataName = firstString(metadata.full_name, metadata.name);
    const emailName = user.email.split('@')[0] || 'Merkeb user';

    return {
      supabaseUserId: user.id,
      email: user.email.trim().toLowerCase(),
      displayName: (metadataName || emailName).trim().slice(0, 100),
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function firstString(...values: unknown[]): string | undefined {
  return values.find(
    (value): value is string =>
      typeof value === 'string' && value.trim().length > 0,
  );
}
