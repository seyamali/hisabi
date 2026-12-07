import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const rateLimitMessage = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many requests, please try again later',
    details: [],
  },
};

export const authEmailRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  keyGenerator: (req) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'unknown';
    const ip = ipKeyGenerator(req.ip ?? '');
    return `${ip}:${email}`;
  },
  message: rateLimitMessage,
});

export const authIpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: rateLimitMessage,
});
