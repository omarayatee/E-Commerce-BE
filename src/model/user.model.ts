import {
  MongooseModule,
  Prop,
  Schema,
  SchemaFactory,
  Virtual,
} from '@nestjs/mongoose';
import { IUser } from '../common/interface/user.interface.js';
import {
  GenderEnum,
  ProviderEnum,
  RoleEnum,
  UserStatusEnum,
} from '../common/enum/user.enum.js';
import { HydratedDocument } from 'mongoose';
import { securityModule } from '../common/module/security.module.js';
import { SecurityService } from '../common/module/security.service.js';
import { BadRequestException } from '@nestjs/common';

@Schema({
  timestamps: true,
  autoIndex: true,
  strictQuery: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
})
export class User implements IUser {
  @Prop({
    type: String,
    required: true,
    minLength: 2,
    maxLength: 25,
  })
  firstName: string;

  @Prop({
    type: String,
    required: true,
    minLength: 2,
    maxLength: 25,
  })
  lastName: string;

  @Virtual({
    set: function (this: IUser, value: string) {
      const [firstName, lastName] = value?.split(' ') || [];
      this.firstName = firstName;
      this.lastName = lastName;
    },
    get: function (this: IUser) {
      return `${this.firstName} ${this.lastName}`;
    },
  })
  username?: string | undefined;

  @Prop({
    type: String,
    required: true,
    unique: true,
  })
  email: string;

  @Prop({
    type: String,
    required: function (this: IUser) {
      return this.provider === ProviderEnum.SYSTEM;
    },
  })
  password: string;

  @Prop({
    type: String,
    enum: GenderEnum,
    default: GenderEnum.MALE,
    required: true,
  })
  gender: GenderEnum;

  @Prop({
    type: String,
    enum: RoleEnum,
    default: RoleEnum.USER,
  })
  role: RoleEnum;

  @Prop({
    type: String,
    required: true,
  })
  phone: string;

  @Prop({
    type: String,
    enum: ProviderEnum,
    default: ProviderEnum.SYSTEM,
  })
  provider: ProviderEnum;

  @Prop({
    type: String,
    enum: UserStatusEnum,
    default: UserStatusEnum.ACTIVE,
  })
  status: UserStatusEnum;

  @Prop({ type: Date })
  DOB: Date;

  @Prop({ type: String })
  image?: string | undefined;

  @Prop({ type: String })
  confirmEmail?: string | undefined;

  @Prop({ type: Date })
  changeCredentialsTime?: Date | undefined;

  @Prop({ type: Date })
  changeStatusAt?: Date | undefined;
}

const userSchema = SchemaFactory.createForClass(User);
export type HUser = HydratedDocument<IUser>;
// export const UserModel = MongooseModule.forFeature([
//   { name: User.name, schema: userSchema },

export const UserModel = MongooseModule.forFeatureAsync([
  {
    name: User.name,
    imports: [securityModule],
    inject: [SecurityService],
    useFactory: (securityService: SecurityService) => {
      const schema = SchemaFactory.createForClass(User);

      // Helper: exclude archived users without overwriting the original filter
      const excludeArchived = (filter: any) => ({
        $and: [filter, { status: { $ne: UserStatusEnum.ARCHIVE } }],
      });

      // FIND / COUNT
      schema.pre(['findOne', 'find', 'countDocuments'], function () {
        const { paranoid, ...filter } = this.getFilter();

        this.setQuery(paranoid === false ? filter : excludeArchived(filter));
      });

      // DELETE
      schema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], function () {
        const { force, ...filter } = this.getFilter();

        this.setQuery(force === true ? filter : excludeArchived(filter));
      });

      // UPDATE
      schema.pre(
        ['updateOne', 'updateMany', 'findOneAndUpdate'],
        async function () {
          const { paranoid, ...filter } = this.getFilter();

          const update: any = this.getUpdate() ?? {};

          // Aggregation pipeline updates are not supported
          if (Array.isArray(update)) {
            throw new BadRequestException(
              'Aggregation pipeline updates are not supported',
            );
          }

          const hasOperators = Object.keys(update).some((key) =>
            key.startsWith('$'),
          );

          // Prevent sensitive fields from being modified
          // through operators other than $set
          if (hasOperators) {
            for (const [operator, value] of Object.entries(update)) {
              if (operator === '$set') continue;

              if (
                value &&
                typeof value === 'object' &&
                Object.keys(value).some((key) =>
                  ['password', 'phone'].includes(key),
                )
              ) {
                throw new BadRequestException(
                  'Password and phone can only be updated using $set',
                );
              }
            }
          }

          // Normalize direct sensitive fields into $set
          if (hasOperators) {
            update.$set ??= {};

            for (const field of ['password', 'phone', 'status']) {
              if (update[field] !== undefined) {
                if (update.$set[field] !== undefined) {
                  throw new BadRequestException(
                    `Duplicate update for ${field}`,
                  );
                }

                update.$set[field] = update[field];
                delete update[field];
              }
            }
          }

          const updateData = hasOperators ? (update.$set ?? {}) : update;

          // Status
          const newStatus = updateData.status;

          if (newStatus === UserStatusEnum.ACTIVE) {
            this.setQuery({
              $and: [filter, { status: UserStatusEnum.ARCHIVE }],
            });
          } else if (newStatus === UserStatusEnum.ARCHIVE) {
            this.setQuery(excludeArchived(filter));
          } else {
            this.setQuery(
              paranoid === false ? filter : excludeArchived(filter),
            );
          }

          // Hash password
          if (updateData.password !== undefined) {
            if (typeof updateData.password !== 'string') {
              throw new BadRequestException('Password must be a string');
            }
            updateData.password = await securityService.hash(
              updateData.password,
            );
          }

          // Encrypt phone
          if (updateData.phone !== undefined) {
            if (typeof updateData.phone !== 'string') {
              throw new BadRequestException('phone must be a string');
            }
            updateData.phone = await securityService.encryption(
              updateData.phone,
            );
          }

          // Update changeStatusAt
          if (newStatus !== undefined) {
            if (hasOperators) {
              update.$set = {
                ...update.$set,
                changeStatusAt: new Date(),
              };
            } else {
              update.changeStatusAt = new Date();
            }
          }

          this.setUpdate(update);
        },
      );

      // SAVE
      schema.pre('save', async function (this: HUser) {
        if (this.isModified('password')) {
          this.password = await securityService.hash(this.password);
        }

        if (this.isModified('phone')) {
          this.phone = await securityService.encryption(this.phone);
        }
      });

      // INSERT MANY
      schema.pre('insertMany', async function (docs: any[]) {
        for (const doc of docs) {
          if (doc.password !== undefined) {
            if (typeof doc.password !== 'string') {
              throw new BadRequestException('Password must be a string');
            }

            doc.password = await securityService.hash(doc.password);
          }
          if (doc.phone !== undefined) {
            if (typeof doc.phone !== 'string') {
              throw new BadRequestException('phone must be a string');
            }

            doc.phone = await securityService.encryption(doc.phone);
          }
        }
      });

      return schema;
    },
  },
]);