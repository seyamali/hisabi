import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/hisabi-test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-16-chars';
process.env.CLIENT_ORIGIN = 'http://localhost:4200';
process.env.APP_URL = 'http://localhost:4200';

const { app } = await import('../src/app.js');
const { setEmailService } = await import('../src/modules/auth/email.service.js');
const { UserModel } = await import('../src/modules/users/user.model.js');
const { RefreshTokenModel } = await import('../src/modules/auth/refreshToken.model.js');
const { VerificationTokenModel } = await import(
  '../src/modules/auth/verificationToken.model.js'
);

let mongod: MongoMemoryServer;
let lastVerifyToken: string | null = null;
let lastResetToken: string | null = null;
let failVerificationEmail = false;
let verificationEmailCalls = 0;

describe('Auth API', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    setEmailService({
      async sendVerificationEmail(_to, _name, token) {
        verificationEmailCalls += 1;
        if (failVerificationEmail) throw new Error('Email delivery failed');
        lastVerifyToken = token;
      },
      async sendPasswordResetEmail(_to, _name, token) {
        lastResetToken = token;
      },
    });
  });

  beforeEach(async () => {
    lastVerifyToken = null;
    lastResetToken = null;
    failVerificationEmail = false;
    verificationEmailCalls = 0;
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      VerificationTokenModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('returns ok on GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('registers a user, requires email verification, verifies, and logs in', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Seyam Ali',
      email: 'seyam@example.com',
      password: 'Password123!',
      phone: '01712345678',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.user.email).toBe('seyam@example.com');
    expect(registerRes.body.user.phone).toBe('+8801712345678');
    expect(registerRes.body.user.emailVerified).toBe(false);
    expect(registerRes.body.user.passwordHash).toBeUndefined();
    expect(lastVerifyToken).toBeTruthy();

    // Cannot login before verifying email
    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'seyam@example.com',
      password: 'Password123!',
    });
    expect(unverifiedLogin.status).toBe(401);

    // Verify email
    const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({
      token: lastVerifyToken,
    });
    expect(verifyRes.status).toBe(200);

    // Single-use token cannot be reused
    const reuseVerify = await request(app).post('/api/v1/auth/verify-email').send({
      token: lastVerifyToken,
    });
    expect(reuseVerify.status).toBe(400);

    // Login succeeds
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'seyam@example.com',
      password: 'Password123!',
      rememberMe: true,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeTypeOf('string');
    expect(loginRes.body.user.emailVerified).toBe(true);
    expect(loginRes.headers['set-cookie']).toBeDefined();
    expect((loginRes.headers['set-cookie'] as string[]).join(';')).toContain('Max-Age=');

    // GET /auth/me works with accessToken
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('seyam@example.com');
  });

  it('rejects unknown fields and duplicate emails', async () => {
    const unknownRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test',
      email: 'test@example.com',
      password: 'Password123!',
      extraField: 'not-allowed',
    });
    expect(unknownRes.status).toBe(400);
    expect(unknownRes.body.error.code).toBe('VALIDATION_ERROR');

    await request(app).post('/api/v1/auth/register').send({
      name: 'Test',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test 2',
      email: 'dup@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('resends verification when signup is retried for an unverified email', async () => {
    failVerificationEmail = true;
    const failedRegistration = await request(app).post('/api/v1/auth/register').send({
      name: 'Retry User',
      email: 'retry@example.com',
      password: 'Password123!',
      phone: '01712345678',
    });
    expect(failedRegistration.status).toBe(500);
    expect(await UserModel.exists({ email: 'retry@example.com' })).toBeTruthy();

    failVerificationEmail = false;
    const retryRegistration = await request(app).post('/api/v1/auth/register').send({
      name: 'Retry User',
      email: 'retry@example.com',
      password: 'Password123!',
      phone: '01712345678',
    });

    expect(retryRegistration.status).toBe(201);
    expect(retryRegistration.body.user.email).toBe('retry@example.com');
    expect(retryRegistration.body.user.emailVerified).toBe(false);
    expect(lastVerifyToken).toBeTruthy();
    expect(verificationEmailCalls).toBe(2);

    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: lastVerifyToken });
    expect(verifyRes.status).toBe(200);
  });

  it('rotates refresh tokens and revokes the family on reuse detection', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Rotate User',
      email: 'rotate@example.com',
      password: 'Password123!',
    });
    await request(app).post('/api/v1/auth/verify-email').send({ token: lastVerifyToken });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'rotate@example.com',
      password: 'Password123!',
    });
    const cookie1 = loginRes.headers['set-cookie'] as string[];
    expect(cookie1.join(';')).not.toContain('Max-Age=');

    // First refresh rotates token -> cookie2
    const refresh1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.accessToken).toBeTypeOf('string');
    const cookie2 = refresh1.headers['set-cookie'] as string[];
    expect(cookie2).toBeDefined();
    expect(cookie2.join(';')).not.toContain('Max-Age=');

    // Reusing cookie1 triggers reuse detection and revokes the family
    const reuseRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    expect(reuseRes.status).toBe(401);

    // Even cookie2 (latest in that family) is now revoked
    const afterReuseRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie2);
    expect(afterReuseRes.status).toBe(401);
  });

  it('logs out and revokes refresh token', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123!',
    });
    await request(app).post('/api/v1/auth/verify-email').send({ token: lastVerifyToken });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'logout@example.com',
      password: 'Password123!',
    });
    const cookie = loginRes.headers['set-cookie'] as string[];

    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('handles forgot-password and reset-password and revokes refresh tokens', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Reset User',
      email: 'reset@example.com',
      password: 'OldPassword123!',
    });
    await request(app).post('/api/v1/auth/verify-email').send({ token: lastVerifyToken });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.com',
      password: 'OldPassword123!',
    });
    const cookie = loginRes.headers['set-cookie'] as string[];

    // Non-existent email still returns 200
    const unknownForgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(unknownForgot.status).toBe(200);

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(lastResetToken).toBeTruthy();

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: lastResetToken,
      newPassword: 'NewPassword123!',
    });
    expect(resetRes.status).toBe(200);

    // Refresh token from before password reset is revoked
    const refreshAfterReset = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(refreshAfterReset.status).toBe(401);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.com',
      password: 'OldPassword123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.com',
      password: 'NewPassword123!',
    });
    expect(newLogin.status).toBe(200);
  });
});
