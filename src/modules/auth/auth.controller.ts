import { AuthenticationService } from './auth.service.js';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UsePipes,
} from '@nestjs/common';
import { loginDto, signUpDto } from './dto/auth.dto.js';

@Controller('auth')
export class AuthenticationController {
  constructor(private readonly authenticationService: AuthenticationService) {}

  @HttpCode(HttpStatus.OK)
  @Post('/login')
  async login(@Body() body: loginDto) {
    const data = await this.authenticationService.login(body);
    console.log({ data });
    return { data };
  }

  @Post('/signup')
  async signup(
    @Body()
    body: signUpDto,
  ) {
    const data = await this.authenticationService.signup(body);
    console.log({ data });

    return { message: `signup successfully`, data };
  }
}