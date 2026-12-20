import z from 'zod';

export const loginValidation = z.strictObject({
  email: z.email(),
  password: z.string().min(2).max(20),
  FCM: z.string().optional(),
});