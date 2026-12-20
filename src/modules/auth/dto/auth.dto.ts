import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsStrongPassword,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsMatch } from '../../../common/decorator/match.decorator.js';
import { GenderEnum } from '../../../common/enum/user.enum.js';

export class loginDto {
  @IsEmail()
  email: string;

  @IsStrongPassword(
    { minLength: 2, minUppercase: 1 },
    { message: 'Password is not strong' },
  )
  password: string;

  @IsOptional()
  FCM?: string;
}

export class signUpDto extends loginDto {
  @Length(5, 32, {
    message: 'username length must be greater then  5 and less than 53',
  })
  @IsNotEmpty()
  username: string;

  @ValidateIf((value) => {
    return value.password;
  })
  @IsMatch('password')
  confirmPassword: string;

  @IsString()
  @IsOptional()
  DOB?: string;

  @IsOptional()
  @IsEnum(GenderEnum)
  gender?: GenderEnum;

  @IsPhoneNumber()
  phone: string;
}