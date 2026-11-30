import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AppConfigService } from '../config/app-config.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JWT_ISSUER } from './security.constants.js';

/**
 * JWT-инфраструктура, доступная всем модулям: `JwtService` (глобальный JwtModule)
 * и `JwtAuthGuard`. Секрет и TTL берутся из проверенного окружения.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtSecret,
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.jwtAccessTtlSeconds,
          issuer: JWT_ISSUER,
        },
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: JWT_ISSUER,
        },
      }),
    }),
  ],
  providers: [JwtAuthGuard],
  exports: [JwtAuthGuard],
})
export class SecurityModule {}
