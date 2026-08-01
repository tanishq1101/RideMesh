import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  RefreshSessionResponse,
  RequestOtpResponse,
  VerifyOtpResponse,
  UserSessionView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from './access-token.guard';
import { AuthenticationService } from './authentication.service';
import { CurrentUser } from './current-user.decorator';
import {
  LogoutDto,
  RefreshSessionDto,
  RequestOtpDto,
  VerifyOtpDto,
} from './dto/auth.dto';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authentication: AuthenticationService) {}

  @Post('otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Request a RideMitra-only phone OTP' })
  requestOtp(@Body() input: RequestOtpDto): Promise<RequestOtpResponse> {
    return this.authentication.requestOtp(input);
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a RideMitra OTP and create a session' })
  verifyOtp(@Body() input: VerifyOtpDto): Promise<VerifyOtpResponse> {
    return this.authentication.verifyOtp(input);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate an opaque refresh token' })
  refresh(
    @Body() input: RefreshSessionDto,
  ): Promise<RefreshSessionResponse> {
    return this.authentication.refresh(input.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current session or device sessions' })
  logout(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() input: LogoutDto,
  ): Promise<void> {
    return this.authentication.logout(claims, input.revokeDevice ?? false);
  }

  @Get('sessions')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List current and previous user sessions' })
  listSessions(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<UserSessionView[]> {
    return this.authentication.listSessions(claims);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke one active session owned by the user' })
  revokeSession(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('sessionId') sessionId: string,
  ): Promise<void> {
    return this.authentication.revokeSession(claims, sessionId);
  }
}
