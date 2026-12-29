import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { OtpService } from './otp/otp.service.js';
import { JwtTokenService, AuthTokens } from './jwt/jwt-token.service.js';
import { UserModel } from '../generated/prisma/models/User.js';
import { UserStatus } from '../generated/prisma/enums.js';
import {
  BANNED_ACCOUNT_MESSAGE,
  isBannedStatus,
} from './common/account-status.js';
import type { GoogleIdentity } from './supabase-auth.service.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';

/** Tokens returned after a successful login or registration */
export interface AuthResult {
  userId: string;
  tokens: AuthTokens;
}

export interface CurrentUserProfile {
  id: string;
  phone: string | null;
  email: string | null;
  displayName: string;
  avatarKey: string | null;
  bio: string | null;
  cityId: string | null;
  subcityId: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  pickupPhone: string | null;
  sharePickupPhone: boolean;
  hasGoogleIdentity: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
  role: string;
  status: string;
}

/** Owns the authentication business flow: verify OTP → user lookup/create → session → tokens */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otpService: OtpService,
    private readonly jwtTokenService: JwtTokenService,
  ) {}

  async getCurrentUser(userId: string): Promise<CurrentUserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        email: true,
        displayName: true,
        avatarKey: true,
        bio: true,
        cityId: true,
        subcityId: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        pickupPhone: true,
        sharePickupPhone: true,
        supabaseUserId: true,
        ratingAvg: true,
        ratingCount: true,
        createdAt: true,
        role: true,
        status: true,
      },
    });
    if (!user) throw new NotFoundException('User not found.');
    const { supabaseUserId, ratingAvg, ...profile } = user;
    return {
      ...profile,
      hasGoogleIdentity: Boolean(supabaseUserId),
      ratingAvg: Number(ratingAvg),
    };
  }

  async updateCurrentUser(userId: string, dto: UpdateProfileDto): Promise<CurrentUserProfile> {
    const data: { displayName?: string; bio?: string | null; sharePickupPhone?: boolean; cityId?: string; subcityId?: string } = {};
    if (dto.displayName !== undefined) data.displayName = dto.displayName.trim();
    if (dto.bio !== undefined) data.bio = dto.bio.trim() || null;
    if (dto.sharePickupPhone !== undefined) data.sharePickupPhone = dto.sharePickupPhone;

    if (dto.cityId !== undefined) {
      const city = await this.prisma.location.findUnique({ where: { id: dto.cityId } });
      if (!city || !/addis\s*ababa/i.test(city.nameEn)) {
        throw new BadRequestException('Only Addis Ababa is available as a city.');
      }
      data.cityId = dto.cityId;
    }

    if (dto.subcityId !== undefined) {
      const current = await this.prisma.user.findUnique({ where: { id: userId }, select: { cityId: true } });
      const cityId = dto.cityId ?? current?.cityId;
      const subcity = await this.prisma.location.findUnique({ where: { id: dto.subcityId } });
      if (!cityId || !subcity || subcity.parentId !== cityId) {
        throw new BadRequestException('Select a valid Addis Ababa sub-city.');
      }
      data.subcityId = dto.subcityId;
    }

    if (Object.keys(data).length > 0) {
      await this.prisma.user.update({ where: { id: userId }, data });
    }
    return this.getCurrentUser(userId);
  }

  async confirmPickupPhone(userId: string, pickupPhone: string) {
    const updated = await this.prisma.user.updateMany({
      where: { id: userId, status: UserStatus.ACTIVE },
      data: { pickupPhone },
    });
    if (!updated.count) throw new ForbiddenException('Your account is not active.');
    return this.getCurrentUser(userId);
  }

  /** Find or create the marketplace account for a verified Google identity. */
  async loginWithGoogle(
    identity: GoogleIdentity,
    userAgent?: string,
    ipHash?: string,
  ): Promise<AuthResult> {
    this.logger.log(
      `[START] Google login for supabaseUserId=${identity.supabaseUserId}`,
    );

    try {
      let user = await this.prisma.user.findUnique({
        where: { supabaseUserId: identity.supabaseUserId },
      });

      if (!user) {
        const accountWithEmail = await this.prisma.user.findUnique({
          where: { email: identity.email },
        });

        if (
          accountWithEmail?.supabaseUserId &&
          accountWithEmail.supabaseUserId !== identity.supabaseUserId
        ) {
          throw new UnauthorizedException(
            'This email is already connected to another identity.',
          );
        }

        user = accountWithEmail
          ? await this.prisma.user.update({
              where: { id: accountWithEmail.id },
              data: {
                supabaseUserId: identity.supabaseUserId,
                emailVerifiedAt: accountWithEmail.emailVerifiedAt ?? new Date(),
              },
            })
          : await this.prisma.user.create({
              data: {
                email: identity.email,
                emailVerifiedAt: new Date(),
                supabaseUserId: identity.supabaseUserId,
                displayName: identity.displayName,
              },
            });
      }

      if (isBannedStatus(user.status)) {
        await this.revokeAllUserSessions(user.id);
        throw new ForbiddenException(BANNED_ACCOUNT_MESSAGE);
      }

      const { session, refreshToken } = await this.createSession(
        user.id,
        userAgent,
        ipHash,
      );
      const accessToken = await this.jwtTokenService.generateAccessToken(
        user.id,
        { phone: user.phone, email: user.email },
        session.id,
      );

      this.logger.log(
        `[SUCCESS] Google login: userId=${user.id}, sessionId=${session.id}`,
      );
      return { userId: user.id, tokens: { accessToken, refreshToken } };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException
      )
        throw error;
      this.logger.error(
        `[ERROR] Google login failed for supabaseUserId=${identity.supabaseUserId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to complete Google sign-in. Please try again later.',
      );
    }
  }

  /**
   * Logs in an existing user.
   * Verifies OTP, looks up the user by phone, creates a session, and returns tokens.
   * Throws NotFoundException if no account exists for the phone — caller should register first.
   */
  async login(
    phone: string,
    code: string,
    userAgent?: string,
    ipHash?: string,
  ): Promise<AuthResult> {
    this.logger.log(`[START] Login attempt for phone=${phone}`);

    try {
      this.logger.debug(`[QUERY] Fetching user by phone=${phone}`);
      const user = await this.prisma.user.findUnique({ where: { phone } });
      if (!user) {
        this.logger.warn(`[AUTH] User not found for phone=${phone}`);
        throw new NotFoundException(
          'No account found for this number. Please register first.',
        );
      }

      if (isBannedStatus(user.status)) {
        this.logger.warn(
          `[AUTH] Banned user attempted login: userId=${user.id}, status=${user.status}`,
        );
        await this.revokeAllUserSessions(user.id);
        throw new ForbiddenException(BANNED_ACCOUNT_MESSAGE);
      }

      // Only consume the code after confirming this is an existing, permitted
      // account. A new user can then reuse the same valid code on registration.
      this.logger.debug(`[VALIDATION] Verifying OTP for phone=${phone}`);
      await this.otpService.verifyAndConsumeOtp(phone, code);

      this.logger.debug(`[SESSION] Creating session for userId=${user.id}`);
      const { session, refreshToken } = await this.createSession(
        user.id,
        userAgent,
        ipHash,
      );

      this.logger.debug(
        `[TOKEN] Generating access token for userId=${user.id}, sessionId=${session.id}`,
      );
      const accessToken = await this.jwtTokenService.generateAccessToken(
        user.id,
        { phone: user.phone, email: user.email },
        session.id,
      );

      this.logger.log(
        `[SUCCESS] Login successful: userId=${user.id}, phone=${phone}, sessionId=${session.id}`,
      );
      return { userId: user.id, tokens: { accessToken, refreshToken } };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.error(
        `[ERROR] Login failed for phone=${phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to complete login at this time. Please try again later.',
      );
    }
  }

  /**
   * Registers a new user with a full profile.
   * Verifies OTP, creates the user, creates a session, and returns tokens.
   * Throws ConflictException if the phone is already registered.
   */
  async register(
    phone: string,
    code: string,
    displayName: string,
    bio?: string,
    cityId?: string,
    subcityId?: string,
    userAgent?: string,
    ipHash?: string,
  ): Promise<AuthResult> {
    this.logger.log(
      `[START] Registration attempt for phone=${phone}, displayName="${displayName}"`,
    );

    try {
      this.logger.debug(
        `[VALIDATION] Checking if user already exists for phone=${phone}`,
      );
      const existing = await this.prisma.user.findUnique({ where: { phone } });
      if (existing) {
        if (isBannedStatus(existing.status)) {
          this.logger.warn(
            `[AUTH] Banned user attempted re-registration: userId=${existing.id}, status=${existing.status}`,
          );
          await this.revokeAllUserSessions(existing.id);
          throw new ForbiddenException(BANNED_ACCOUNT_MESSAGE);
        }
        this.logger.warn(
          `[AUTH] User already exists for phone=${phone}, userId=${existing.id}`,
        );
        throw new ConflictException(
          'An account with this phone number already exists. Please log in instead.',
        );
      }

      this.logger.debug(`[VALIDATION] Verifying OTP for phone=${phone}`);
      await this.otpService.verifyAndConsumeOtp(phone, code);

      this.logger.debug(`[QUERY] Creating new user in database`);
      let user: UserModel;
      try {
        user = await this.prisma.user.create({
          data: {
            phone,
            displayName,
            bio,
            cityId,
            subcityId,
            phoneVerifiedAt: new Date(),
          },
        });
      } catch (error: any) {
        // P2002 = Prisma unique constraint violation
        if (error?.code === 'P2002') {
          this.logger.warn(
            `[AUTH] Duplicate phone constraint violation: phone=${phone}`,
          );
          throw new ConflictException(
            'An account with this phone number already exists. Please log in instead.',
          );
        }
        this.logger.error(
          `[ERROR] Failed to create user for phone=${phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
          error instanceof Error ? error.stack : String(error),
        );
        throw new InternalServerErrorException(
          'Unable to create your account at this time. Please try again later.',
        );
      }

      this.logger.log(
        `[USER] User created successfully: userId=${user.id}, phone=${phone}`,
      );

      this.logger.debug(`[SESSION] Creating session for userId=${user.id}`);
      const { session, refreshToken } = await this.createSession(
        user.id,
        userAgent,
        ipHash,
      );

      this.logger.debug(
        `[TOKEN] Generating access token for userId=${user.id}, sessionId=${session.id}`,
      );
      const accessToken = await this.jwtTokenService.generateAccessToken(
        user.id,
        { phone: user.phone, email: user.email },
        session.id,
      );

      this.logger.log(
        `[SUCCESS] Registration successful: userId=${user.id}, phone=${phone}, sessionId=${session.id}`,
      );
      return { userId: user.id, tokens: { accessToken, refreshToken } };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.error(
        `[ERROR] Registration failed for phone=${phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to complete registration at this time. Please try again later.',
      );
    }
  }

  /**
   * Revokes a session by sessionId.
   * Once the JWT guard is in place, sessionId will come from the verified token payload,
   * not from the request body.
   */
  async logout(sessionId: string): Promise<void> {
    this.logger.log(`[START] Logout attempt for sessionId=${sessionId}`);

    try {
      this.logger.debug(
        `[QUERY] Revoking session in database: sessionId=${sessionId}`,
      );
      await this.prisma.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      this.logger.log(`[SUCCESS] Session revoked: sessionId=${sessionId}`);
    } catch (error: any) {
      // P2025 = Prisma record not found error
      if (error?.code === 'P2025') {
        this.logger.warn(
          `[NOT_FOUND] Session not found for logout: sessionId=${sessionId}`,
        );
        return;
      }
      this.logger.error(
        `[ERROR] Failed to revoke session=${sessionId} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to complete logout at this time. Please try again later.',
      );
    }
  }

  /**
   * Refreshes an access token using a valid refresh token.
   * Extracts sessionId from the token, finds the session by ID, validates it's not revoked/expired,
   * verifies the token hash, and issues new tokens with rotation.
   */
  async refreshTokens(refreshToken: string): Promise<AuthResult> {
    this.logger.log(`[START] Token refresh attempt`);

    try {
      this.logger.debug(`[TOKEN] Extracting sessionId from refresh token`);
      const sessionId =
        this.jwtTokenService.extractSessionIdFromRefreshToken(refreshToken);
      if (!sessionId) {
        this.logger.warn(
          `[VALIDATION] Refresh token does not contain sessionId`,
        );
        throw new UnauthorizedException('Invalid refresh token format');
      }

      this.logger.debug(`[QUERY] Fetching session: sessionId=${sessionId}`);
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        this.logger.warn(`[AUTH] Session not found: sessionId=${sessionId}`);
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (session.revokedAt) {
        this.logger.warn(
          `[AUTH] Attempted to use revoked session: sessionId=${sessionId}, revokedAt=${session.revokedAt.toISOString()}`,
        );
        throw new UnauthorizedException('Session has been revoked');
      }

      if (session.expiresAt < new Date()) {
        this.logger.warn(
          `[AUTH] Attempted to use expired session: sessionId=${sessionId}, expiresAt=${session.expiresAt.toISOString()}`,
        );
        throw new UnauthorizedException('Refresh token has expired');
      }

      this.logger.debug(`[VALIDATION] Verifying refresh token hash`);
      const randomPart =
        this.jwtTokenService.getRefreshTokenRandomPart(refreshToken);
      const isValid = this.jwtTokenService.verifyRefreshTokenHash(
        randomPart,
        session.refreshTokenHash,
      );
      if (!isValid) {
        this.logger.warn(
          `[AUTH] Invalid refresh token hash: sessionId=${sessionId}`,
        );
        throw new UnauthorizedException('Invalid refresh token');
      }

      this.logger.debug(
        `[QUERY] Fetching user for session: userId=${session.userId}`,
      );
      const user = await this.prisma.user.findUnique({
        where: { id: session.userId },
      });
      if (!user) {
        this.logger.error(
          `[ERROR] User not found for session: sessionId=${sessionId}, userId=${session.userId}`,
        );
        throw new InternalServerErrorException('User not found');
      }

      if (isBannedStatus(user.status)) {
        this.logger.warn(
          `[AUTH] Banned user attempted token refresh: userId=${user.id}, sessionId=${sessionId}`,
        );
        await this.prisma.session.update({
          where: { id: session.id },
          data: { revokedAt: new Date() },
        });
        throw new UnauthorizedException(BANNED_ACCOUNT_MESSAGE);
      }

      this.logger.debug(
        `[TOKEN] Generating new refresh token with rotation: sessionId=${sessionId}`,
      );
      const newRefreshToken = this.jwtTokenService.generateRefreshToken(
        session.id,
      );
      const newRefreshTokenHash =
        this.jwtTokenService.hashRefreshTokenRandomPart(newRefreshToken);
      const newExpiresAt = this.jwtTokenService.getRefreshTokenExpiry();

      this.logger.debug(
        `[QUERY] Updating session with new refresh token: sessionId=${sessionId}`,
      );
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          refreshTokenHash: newRefreshTokenHash,
          expiresAt: newExpiresAt,
        },
      });

      this.logger.debug(
        `[TOKEN] Generating new access token: userId=${user.id}, sessionId=${sessionId}`,
      );
      const accessToken = await this.jwtTokenService.generateAccessToken(
        user.id,
        { phone: user.phone, email: user.email },
        session.id,
      );

      this.logger.log(
        `[SUCCESS] Tokens refreshed: userId=${user.id}, sessionId=${sessionId}, newExpiresAt=${newExpiresAt.toISOString()}`,
      );
      return {
        userId: user.id,
        tokens: { accessToken, refreshToken: newRefreshToken },
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      this.logger.error(
        `[ERROR] Token refresh failed - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to refresh your tokens at this time. Please try again later.',
      );
    }
  }

  /** Revokes every active session for a user — forces banned accounts offline immediately. */
  private async revokeAllUserSessions(userId: string): Promise<void> {
    this.logger.debug(`[SESSION] Revoking all sessions for userId=${userId}`);
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Creates a session row with a hashed refresh token and returns both the session and raw token */
  private async createSession(
    userId: string,
    userAgent?: string,
    ipHash?: string,
  ) {
    this.logger.debug(`[SESSION] Creating session for userId=${userId}`);

    try {
      this.logger.debug(`[TOKEN] Generating sessionId and refresh token`);
      const sessionId = randomUUID();
      const refreshToken = this.jwtTokenService.generateRefreshToken(sessionId);
      const refreshTokenHash =
        this.jwtTokenService.hashRefreshTokenRandomPart(refreshToken);

      this.logger.debug(
        `[QUERY] Creating session in database: sessionId=${sessionId}, userId=${userId}`,
      );
      const session = await this.prisma.session.create({
        data: {
          id: sessionId,
          userId,
          userAgent,
          ipHash,
          refreshTokenHash,
          expiresAt: this.jwtTokenService.getRefreshTokenExpiry(),
        },
      });

      this.logger.log(
        `[SUCCESS] Session created: sessionId=${session.id}, userId=${userId}, expiresAt=${session.expiresAt.toISOString()}`,
      );
      return { session, refreshToken };
    } catch (error) {
      this.logger.error(
        `[ERROR] Failed to create session for userId=${userId} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to create session at this time. Please try again later.',
      );
    }
  }
}
