import { Module } from '@nestjs/common';
import { AuthenticationController } from './auth.controller.js';
import { AuthenticationService } from './auth.service.js';
import { UserModel } from '../../model/user.model.js';
import { UserRepository } from '../../common/repository/user.repository.js';
import { securityModule } from '../../common/module/security.module.js';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { CacheService } from '../../common/service/cache.service.js';
import { EmailService } from '../../common/service/email.service.js';

@Module({
  imports: [UserModel, securityModule],
  controllers: [AuthenticationController],
  providers: [
    {
      provide: 'REDIS_CLIENT',
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const client = createClient({
          url: configService.get<string>('REDIS_URI'),
        });
        client.on('error', (err) => {
          console.log('REDIS CLIENT ERROR', err);
        });
        await client.connect();
        console.log('REDIS CONNECTED ✌️');
        return client;
      },
    },
    CacheService,
    AuthenticationService,
    UserRepository,
    EmailService,
  ],
  exports: ['REDIS_CLIENT'],
})
export class AuthenticationModule {}