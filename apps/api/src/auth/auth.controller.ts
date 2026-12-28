import {
  Body,
  Controller,
  Get,
  Headers,
  Logger,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { OtpService } from './otp/otp.service.js';
import { RequestOtpDto } from './otp/dto/request-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RefreshDto } from './dto/refresh.dto.js';
import { hashIp } from './common/ip-hash.util.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import type { TokenPayload } from './jwt/jwt-token.service.js';
import { GoogleLoginDto } from './dto/google-login.dto.js';
import { SupabaseAuthService } from './supabase-auth.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

/** Handles HTTP routes for authentication: OTP request, register, login, and logout */
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
    private readonly supabaseAuthService: SupabaseAuthService,
  ) {}

  /** Returns the public account details for the authenticated user. */
  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  async me(@CurrentUser() user: TokenPayload) {
    const data = await this.authService.getCurrentUser(user.sub);
    return { success: true, data };
  }

  /** Updates the authenticated user's public marketplace profile. */
  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  async updateMe(
    @CurrentUser() user: TokenPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    const data = await this.authService.updateCurrentUser(user.sub, dto);
    return { success: true, data };
  }

  @Post('me/pickup-phone')
  @UseGuards(AuthGuard('jwt'))
  async confirmPickupPhone(@CurrentUser() user: TokenPayload, @Body() dto: RequestOtpDto) {
    const data = await this.authService.confirmPickupPhone(user.sub, dto.phone);
    return { success: true, data };
  }

  /** Exchange a verified Supabase Google session for the app's existing JWT session. */
  @Post('google')
  async googleLogin(
    @Body() dto: GoogleLoginDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('cf-connecting-ip') cfIp?: string,
    @Headers('x-forwarded-for') xff?: string,
  ) {
    const identity = await this.supabaseAuthService.verifyGoogleAccessToken(
      dto.accessToken,
    );
    const result = await this.authService.loginWithGoogle(
      identity,
      userAgent,
      hashIp(cfIp, xff),
    );

    return {
      success: true,
      message: 'Signed in with Google successfully',
      userId: result.userId,
      tokens: result.tokens,
    };
  }

  /** Sends an OTP to the provided phone number */
  @Post('otp/request')
  async requestOtp(
    @Body() dto: RequestOtpDto,
    @Headers('cf-connecting-ip') cfIp?: string,
    @Headers('x-forwarded-for') xff?: string,
  ) {
    this.logger.log(
      `[REQUEST] POST /auth/otp/request - OTP request for phone=${dto.phone}`,
    );

    try {
      await this.otpService.requestOtp(dto.phone, hashIp(cfIp, xff));

      this.logger.log(
        `[RESPONSE] POST /auth/otp/request - OTP sent successfully for phone=${dto.phone}`,
      );
      return { success: true, message: 'OTP sent successfully' };
    } catch (error) {
      this.logger.error(
        `[ERROR] POST /auth/otp/request - Request failed for phone=${dto.phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  /** Registers a new user with a full profile; requires a valid OTP */
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('cf-connecting-ip') cfIp?: string,
    @Headers('x-forwarded-for') xff?: string,
  ) {
    this.logger.log(
      `[REQUEST] POST /auth/register - Registration attempt for phone=${dto.phone}, displayName="${dto.displayName}"`,
    );

    try {
      const result = await this.authService.register(
        dto.phone,
        dto.code,
        dto.displayName,
        dto.bio,
        dto.cityId,
        dto.subcityId,
        userAgent,
        hashIp(cfIp, xff),
      );

      this.logger.log(
        `[RESPONSE] POST /auth/register - Registration successful: userId=${result.userId}, phone=${dto.phone}`,
      );
      return {
        success: true,
        message: 'Account created successfully',
        userId: result.userId,
        tokens: result.tokens,
      };
    } catch (error) {
      this.logger.error(
        `[ERROR] POST /auth/register - Request failed for phone=${dto.phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  /** Verifies OTP and returns tokens for an existing user */
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('cf-connecting-ip') cfIp?: string,
    @Headers('x-forwarded-for') xff?: string,
  ) {
    this.logger.log(
      `[REQUEST] POST /auth/login - Login attempt for phone=${dto.phone}`,
    );

    try {
      const result = await this.authService.login(
        dto.phone,
        dto.code,
        userAgent,
        hashIp(cfIp, xff),
      );

      this.logger.log(
        `[RESPONSE] POST /auth/login - Login successful: userId=${result.userId}, phone=${dto.phone}`,
      );
      return {
        success: true,
        message: 'Logged in successfully',
        userId: result.userId,
        tokens: result.tokens,
      };
    } catch (error) {
      this.logger.error(
        `[ERROR] POST /auth/login - Request failed for phone=${dto.phone} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  /**
   * Logs out the current session.
   * Requires a valid JWT. SessionId is extracted from the verified JWT payload.
   */
  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  async logout(@CurrentUser() user: TokenPayload) {
    this.logger.log(
      `[REQUEST] POST /auth/logout - Logout attempt for userId=${user.sub}, sessionId=${user.sessionId}`,
    );

    try {
      await this.authService.logout(user.sessionId);

      this.logger.log(
        `[RESPONSE] POST /auth/logout - Logout successful: userId=${user.sub}, sessionId=${user.sessionId}`,
      );
      return { success: true, message: 'Logged out successfully' };
    } catch (error) {
      this.logger.error(
        `[ERROR] POST /auth/logout - Request failed for userId=${user.sub}, sessionId=${user.sessionId} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  /** Refreshes access token using a valid refresh token */
  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    this.logger.log(`[REQUEST] POST /auth/refresh - Token refresh attempt`);

    try {
      const result = await this.authService.refreshTokens(dto.refreshToken);

      this.logger.log(
        `[RESPONSE] POST /auth/refresh - Token refresh successful: userId=${result.userId}`,
      );
      return {
        success: true,
        message: 'Tokens refreshed successfully',
        userId: result.userId,
        tokens: result.tokens,
      };
    } catch (error) {
      this.logger.error(
        `[ERROR] POST /auth/refresh - Request failed - ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }
}
