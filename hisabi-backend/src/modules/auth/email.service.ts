import { Resend } from 'resend';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

export interface EmailService {
  sendVerificationEmail(to: string, name: string, token: string): Promise<void>;
  sendPasswordResetEmail(to: string, name: string, token: string): Promise<void>;
}

class ResendEmailService implements EmailService {
  private readonly resend: Resend | null;

  constructor() {
    this.resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
  }

  async sendVerificationEmail(to: string, name: string, token: string): Promise<void> {
    const verifyUrl = `${env.APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
    await this.sendEmail(
      to,
      'Verify your Hisabi email',
      `<p>Hi ${name},</p><p>Please verify your email by clicking <a href="${verifyUrl}">here</a>.</p><p>This link expires in 24 hours.</p>`,
      'Email verification link',
      verifyUrl,
    );
  }

  async sendPasswordResetEmail(to: string, name: string, token: string): Promise<void> {
    const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
    await this.sendEmail(
      to,
      'Reset your Hisabi password',
      `<p>Hi ${name},</p><p>Reset your password by clicking <a href="${resetUrl}">here</a>.</p><p>This link expires in 30 minutes.</p>`,
      'Password reset link',
      resetUrl,
    );
  }

  private async sendEmail(
    to: string,
    subject: string,
    html: string,
    fallbackLabel: string,
    fallbackUrl: string,
  ): Promise<void> {
    if (!this.resend) {
      logger.info({ to, url: fallbackUrl }, `${fallbackLabel} (RESEND_API_KEY not set)`);
      return;
    }

    const { error } = await this.resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
    });

    if (error) {
      logger.error({ err: error, to, subject }, 'Resend failed to send email');
      throw new Error(`Failed to send email: ${error.message}`);
    }
  }
}

export let emailService: EmailService = new ResendEmailService();

export function setEmailService(customService: EmailService): void {
  emailService = customService;
}
