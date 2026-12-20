import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { User } from '../../model/user.model.js';
import { Model } from 'mongoose';
import { IUser } from '../../common/interface/user.interface.js';
import { loginDto, signUpDto } from './dto/auth.dto.js';
import { UserRepository } from '../../common/repository/user.repository.js';
import { ProviderEnum } from '../../common/enum/user.enum.js';
import { SecurityService } from '../../common/module/security.service.js';
import { CacheService } from '../../common/service/cache.service.js';
import { EmailService } from '../../common/service/email.service.js';

@Injectable()
export class AuthenticationService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly securityService: SecurityService,
    private readonly cacheService: CacheService,
    private readonly emailService: EmailService,
  ) {}

  async signup({
    email,
    password,
    phone,
    username,
    DOB,
    gender,
  }: signUpDto): Promise<IUser> {
    const exist = await this.userRepository.findOne({ filter: { email } });
    if (exist) {
      throw new ConflictException('Email already exists');
    }
    const user = await this.userRepository.createOne({
      data: {
        email,
        password,
        phone,
        username,
        DOB,
        gender,
      },
    });

    return user.toJSON();
  }

  async login(
    { email, password, FCM }: loginDto,
    issuer?: string,
  ): Promise<IUser> {
    const account = await this.userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        // confirmEmail: { $exists: true },
      },
    });
    if (!account) {
      throw new NotFoundException('Invalid login data');
    }
    const match = await this.securityService.compare(
      password,
      account.password,
    );
    if (!match) throw new NotFoundException('Invalid login data');

    return account.toJSON();
  }
}