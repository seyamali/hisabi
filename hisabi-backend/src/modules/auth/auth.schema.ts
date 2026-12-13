import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    phone: z.string().trim().min(1).optional(),
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: z.string().min(1, 'Token is required'),
  })
  .strict();

export const emailOnlySchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().default(false),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, 'Token is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

export const updateTemplatesSchema = z
  .object({
    templates: z.record(
      z.string(),
      z.object({
        bn: z.string().max(1000).optional(),
        en: z.string().max(1000).optional(),
      }),
    ),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
