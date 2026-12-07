import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authEmailRateLimiter, authIpRateLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as authController from './auth.controller.js';
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateTemplatesSchema,
  verifyEmailSchema,
} from './auth.schema.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  authIpRateLimiter,
  validate({ body: registerSchema }),
  authController.register,
);

authRouter.post(
  '/verify-email',
  authIpRateLimiter,
  validate({ body: verifyEmailSchema }),
  authController.verifyEmail,
);

authRouter.post(
  '/resend-verification',
  authEmailRateLimiter,
  validate({ body: emailOnlySchema }),
  authController.resendVerification,
);

authRouter.post(
  '/login',
  authEmailRateLimiter,
  validate({ body: loginSchema }),
  authController.login,
);

authRouter.post('/refresh', authIpRateLimiter, authController.refresh);
authRouter.post('/logout', authController.logout);

authRouter.post(
  '/forgot-password',
  authEmailRateLimiter,
  validate({ body: emailOnlySchema }),
  authController.forgotPassword,
);

authRouter.post(
  '/reset-password',
  authIpRateLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword,
);

authRouter.post(
  '/change-password',
  requireAuth,
  authIpRateLimiter,
  validate({ body: changePasswordSchema }),
  authController.changePassword,
);

authRouter.get('/me', requireAuth, authController.me);
authRouter.get('/templates', requireAuth, authController.getTemplates);
authRouter.put(
  '/templates',
  requireAuth,
  validate({ body: updateTemplatesSchema }),
  authController.updateTemplates,
);
