import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as authService from './auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions(rememberMe = false): CookieOptions {
  const options: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
  if (rememberMe) options.maxAge = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }
  return options;
}

function clearRefreshCookie(res: Response): void {
  const options: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }
  res.clearCookie(REFRESH_COOKIE_NAME, options);
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registerUser(req.body);
    res.status(201).json({
      message: 'Registration successful. Please check your email to verify your account.',
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.verifyEmailToken(req.body.token);
    res.status(200).json({ message: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resendVerificationEmail(req.body.email);
    res.status(200).json({
      message: 'If an unverified account exists, a verification email has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userAgent = req.get('user-agent');
    const result = await authService.loginUser(req.body, userAgent);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(result.rememberMe));
    res.status(200).json({
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token missing');
    }

    const userAgent = req.get('user-agent');
    const result = await authService.rotateRefreshToken(rawToken, userAgent);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(result.rememberMe));
    res.status(200).json({ accessToken: result.accessToken });
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logoutUser(rawToken);
    clearRefreshCookie(res);
    res.status(200).json({ message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.requestPasswordReset(req.body.email);
    res.status(200).json({
      message: 'If an account exists, a password reset email has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resetUserPassword(req.body);
    res.status(200).json({ message: 'Password reset successful' });
  } catch (err) {
    next(err);
  }
}

export async function me(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const user = await authService.getCurrentUser(req.userId);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.changeUserPassword(req.userId, req.body, rawRefresh);
    res.status(200).json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
}

export async function getTemplates(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const templates = await authService.getUserTemplates(req.userId);
    res.status(200).json({ templates });
  } catch (err) {
    next(err);
  }
}

export async function updateTemplates(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const templates = await authService.updateUserTemplates(req.userId, req.body.templates);
    res.status(200).json({ templates });
  } catch (err) {
    next(err);
  }
}
