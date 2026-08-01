import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { AccessTokenGuard } from './access-token.guard';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthenticationService } from './authentication.service';
import { PrismaAuthRepository } from './prisma-auth.repository';
import { DevelopmentOtpDeliveryGateway } from './otp/development-otp-delivery.gateway';
import { InMemoryOtpChallengeStore } from './otp/in-memory-otp-challenge.store';
import { OtpChallengeStore } from './otp/otp-challenge.store';
import { OtpDeliveryGateway } from './otp/otp-delivery.gateway';
import { RedisOtpChallengeStore } from './otp/redis-otp-challenge.store';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthenticationService,
    AccessTokenGuard,
    { provide: AuthRepository, useClass: PrismaAuthRepository },
    {
      provide: OtpChallengeStore,
      inject: [ConfigService],
      useFactory: (config: ConfigService): OtpChallengeStore => {
        if (config.get<string>('OTP_STORE', 'redis') === 'memory') {
          if (config.get<string>('NODE_ENV') === 'production') {
            throw new Error('In-memory OTP storage is forbidden in production');
          }
          return new InMemoryOtpChallengeStore();
        }
        return new RedisOtpChallengeStore(
          config.getOrThrow<string>('REDIS_URL'),
        );
      },
    },
    {
      provide: OtpDeliveryGateway,
      inject: [ConfigService],
      useFactory: (config: ConfigService): OtpDeliveryGateway => {
        if (config.get<string>('NODE_ENV') === 'production') {
          throw new Error(
            'Production OTP delivery is BLOCKED_BY_MESSAGING_PROVIDER_APPROVAL',
          );
        }
        return new DevelopmentOtpDeliveryGateway();
      },
    },
  ],
  exports: [
    AccessTokenGuard,
    AuthRepository,
    AuthenticationService,
    JwtModule,
  ],
})
export class AuthModule {}
