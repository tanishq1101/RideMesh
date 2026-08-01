import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AccessTokenClaims } from '@ridemitra/contracts';

import { AuthRepository } from './auth.repository';

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  auth: AccessTokenClaims;
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly repository: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (authorization === undefined || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException('Access token is required');
    }
    try {
      const claims = await this.jwt.verifyAsync<AccessTokenClaims>(
        authorization.slice('Bearer '.length),
      );
      if (claims.typ !== 'access') throw new Error('Invalid token type');
      const isActive = await this.repository.isSessionActive(
        claims.sub,
        claims.sid,
        claims.did,
      );
      if (!isActive) throw new Error('Session is revoked');
      request.auth = claims;
      return true;
    } catch {
      throw new UnauthorizedException('Access token is invalid or expired');
    }
  }
}
