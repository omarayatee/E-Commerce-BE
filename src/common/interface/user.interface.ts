import { GenderEnum, ProviderEnum, RoleEnum, UserStatusEnum } from '../enum/user.enum.js';

export interface IUser {
  firstName: string;
  lastName: string;
  username?: string;
  email: string;
  confirmEmail?: string;
  password: string;
  gender: GenderEnum;
  phone: string;
  role: RoleEnum;
  provider: ProviderEnum;
  DOB: Date;
  image?: string;
  status: UserStatusEnum;
  changeStatusAt?: Date;
  changeCredentialsTime?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}