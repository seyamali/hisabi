import crypto from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { normalizeBdPhone } from '../../utils/phone.js';
import { generateOpaqueToken, hashToken, signAccessToken } from '../../utils/tokens.js';
import { UserModel, type IUser } from '../users/user.model.js';
import { emailService } from './email.service.js';
import { RefreshTokenModel } from './refreshToken.model.js';
import { VerificationTokenModel } from './verificationToken.model.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.schema.js';

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export function sanitizeUser(user: IUser): PublicUser {
  const result: PublicUser = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    createdAt: user.createdAt.toISOString(),
  };
  if (user.phone !== undefined) {
    result.phone = user.phone;
  }
  return result;
}

function getRefreshExpiresAt(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

async function sendVerificationEmail(user: IUser): Promise<void> {
  const rawToken = generateOpaqueToken();
  await VerificationTokenModel.create({
    userId: user._id,
    type: 'EMAIL_VERIFY',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
  });

  await emailService.sendVerificationEmail(user.email, user.name, rawToken);
}

export async function registerUser(input: RegisterInput): Promise<{ user: PublicUser }> {
  const normalizedPhone = input.phone ? normalizeBdPhone(input.phone) : undefined;
  const existingEmail = await UserModel.findOne({ email: input.email });

  if (normalizedPhone) {
    const existingPhone = await UserModel.findOne({ phone: normalizedPhone });
    if (existingPhone && String(existingPhone._id) !== String(existingEmail?._id)) {
      throw new AppError(409, 'CONFLICT', 'An account with this phone number already exists');
    }
  }

  if (existingEmail) {
    if (existingEmail.emailVerified) {
      throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
    }

    await sendVerificationEmail(existingEmail);
    return { user: sanitizeUser(existingEmail) };
  }

  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    ...(normalizedPhone ? { phone: normalizedPhone } : {}),
    passwordHash,
    emailVerified: false,
    phoneVerified: false,
  });

  await sendVerificationEmail(user);

  return { user: sanitizeUser(user) };
}

export async function verifyEmailToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const record = await VerificationTokenModel.findOne({
    tokenHash,
    type: 'EMAIL_VERIFY',
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired verification token');
  }

  record.usedAt = new Date();
  await record.save();

  await UserModel.updateOne({ _id: record.userId }, { $set: { emailVerified: true } });
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const user = await UserModel.findOne({ email });
  if (!user || user.emailVerified) {
    return;
  }

  const rawToken = generateOpaqueToken();
  await VerificationTokenModel.create({
    userId: user._id,
    type: 'EMAIL_VERIFY',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
  });

  await emailService.sendVerificationEmail(user.email, user.name, rawToken);
}

export async function loginUser(
  input: LoginInput,
  userAgent?: string,
): Promise<{ accessToken: string; refreshToken: string; user: PublicUser; rememberMe: boolean }> {
  const user = await UserModel.findOne({ email: input.email });
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  const valid = await argon2.verify(user.passwordHash, input.password);
  if (!valid) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  if (!user.emailVerified) {
    throw new AppError(401, 'UNAUTHORIZED', 'Please verify your email before logging in');
  }

  const accessToken = signAccessToken(String(user._id));
  const refreshToken = generateOpaqueToken();

  await RefreshTokenModel.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    familyId: crypto.randomUUID(),
    expiresAt: getRefreshExpiresAt(),
    rememberMe: input.rememberMe,
    ...(userAgent ? { userAgent } : {}),
  });

  return { accessToken, refreshToken, user: sanitizeUser(user), rememberMe: input.rememberMe };
}

export async function rotateRefreshToken(
  rawToken: string,
  userAgent?: string,
): Promise<{ accessToken: string; refreshToken: string; rememberMe: boolean }> {
  const tokenHash = hashToken(rawToken);
  const existing = await RefreshTokenModel.findOne({ tokenHash });

  if (!existing) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token');
  }

  if (existing.revokedAt) {
    // Reuse detected: revoke entire token family.
    await RefreshTokenModel.updateMany(
      { familyId: existing.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError(401, 'UNAUTHORIZED', 'Refresh token reuse detected');
  }

  if (existing.expiresAt <= new Date()) {
    throw new AppError(401, 'UNAUTHORIZED', 'Refresh token expired');
  }

  existing.revokedAt = new Date();
  await existing.save();

  const newRefreshToken = generateOpaqueToken();
  await RefreshTokenModel.create({
    userId: existing.userId,
    tokenHash: hashToken(newRefreshToken),
    familyId: existing.familyId,
    expiresAt: getRefreshExpiresAt(),
    rememberMe: existing.rememberMe,
    ...(userAgent ? { userAgent } : {}),
  });

  const accessToken = signAccessToken(String(existing.userId));
  return {
    accessToken,
    refreshToken: newRefreshToken,
    rememberMe: existing.rememberMe,
  };
}

export async function logoutUser(rawToken?: string): Promise<void> {
  if (!rawToken) {
    return;
  }

  await RefreshTokenModel.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await UserModel.findOne({ email });
  if (!user) {
    return;
  }

  const rawToken = generateOpaqueToken();
  await VerificationTokenModel.create({
    userId: user._id,
    type: 'PASSWORD_RESET',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  });

  await emailService.sendPasswordResetEmail(user.email, user.name, rawToken);
}

export async function resetUserPassword(input: ResetPasswordInput): Promise<void> {
  const tokenHash = hashToken(input.token);
  const record = await VerificationTokenModel.findOne({
    tokenHash,
    type: 'PASSWORD_RESET',
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired reset token');
  }

  record.usedAt = new Date();
  await record.save();

  const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  await UserModel.updateOne({ _id: record.userId }, { $set: { passwordHash } });

  await RefreshTokenModel.updateMany(
    { userId: record.userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User not found');
  }
  return sanitizeUser(user);
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput,
  currentRefreshToken?: string,
): Promise<void> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User not found');
  }

  const valid = await argon2.verify(user.passwordHash, input.currentPassword);
  if (!valid) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Current password is incorrect', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  user.passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  await user.save();

  const currentHash = currentRefreshToken ? hashToken(currentRefreshToken) : null;
  await RefreshTokenModel.updateMany(
    {
      userId: user._id,
      revokedAt: { $exists: false },
      ...(currentHash ? { tokenHash: { $ne: currentHash } } : {}),
    },
    { $set: { revokedAt: new Date() } },
  );
}

export async function getUserTemplates(
  userId: string,
): Promise<Record<string, { bn?: string; en?: string }>> {
  const user = await UserModel.findById(userId).select('messageTemplates').lean();
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User not found');
  return user.messageTemplates ?? {};
}

export async function updateUserTemplates(
  userId: string,
  templates: Record<string, { bn?: string; en?: string }>,
): Promise<Record<string, { bn?: string; en?: string }>> {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { messageTemplates: templates } },
    { new: true, select: 'messageTemplates' },
  ).lean();
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User not found');
  return user.messageTemplates ?? {};
}
