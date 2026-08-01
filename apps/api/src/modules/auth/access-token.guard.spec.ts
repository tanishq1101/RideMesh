import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type { AuthRepository } from './auth.repository';
import {
  AccessTokenGuard,
  type AuthenticatedRequest,
} from './access-token.guard';

describe('AccessTokenGuard', () => {
  const jwt = new JwtService({
    secret: 'jwt-secret-with-at-least-32-characters',
  });

  function context(request: Partial<AuthenticatedRequest>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  }

  it('accepts a signed access token only while its session is active', async () => {
    const repository = {
      isSessionActive: jest.fn().mockResolvedValue(true),
    } as unknown as AuthRepository;
    const guard = new AccessTokenGuard(jwt, repository);
    const token = await jwt.signAsync({
      sub: 'user-id',
      sid: 'session-id',
      did: 'device-id',
      typ: 'access',
    });
    const request = {
      headers: { authorization: `Bearer ${token}` },
    } as Partial<AuthenticatedRequest>;

    await expect(guard.canActivate(context(request))).resolves.toBe(true);
    expect(request.auth?.sub).toBe('user-id');
  });

  it('rejects a cryptographically valid token after session revocation', async () => {
    const repository = {
      isSessionActive: jest.fn().mockResolvedValue(false),
    } as unknown as AuthRepository;
    const guard = new AccessTokenGuard(jwt, repository);
    const token = await jwt.signAsync({
      sub: 'user-id',
      sid: 'session-id',
      did: 'device-id',
      typ: 'access',
    });

    await expect(
      guard.canActivate(
        context({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

