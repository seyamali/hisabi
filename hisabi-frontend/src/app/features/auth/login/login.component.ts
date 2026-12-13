import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

type Lang = 'en' | 'bn';

const COPY = {
  en: {
    tagline: 'Every taka, accounted for.',
    heading: 'Welcome back',
    subtext: 'Sign in to see your records.',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    emailRequired: 'Please enter your email address.',
    emailInvalid: 'Enter a valid email address.',
    passwordRequired: 'Please enter your password.',
    rememberMe: 'Remember me',
    forgot: 'Forgot password?',
    signIn: 'Sign in',
    or: 'or',
    phoneCta: 'Continue with phone',
    soon: 'Soon',
    newTo: 'New to Hisab?',
    createAccount: 'Create an account',
    privacy: 'Private and encrypted',
    resend: 'Resend verification email',
    resending: 'Sending...',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  bn: {
    tagline: 'প্রতিটি টাকার হিসাব, যত্নে রাখা।',
    heading: 'স্বাগতম',
    subtext: 'আপনার হিসাব দেখতে সাইন ইন করুন।',
    emailLabel: 'ইমেইল',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'আপনার পাসওয়ার্ড লিখুন',
    emailRequired: 'আপনার ইমেইল ঠিকানা লিখুন।',
    emailInvalid: 'সঠিক ইমেইল ঠিকানা লিখুন।',
    passwordRequired: 'আপনার পাসওয়ার্ড লিখুন।',
    rememberMe: 'আমাকে মনে রাখুন',
    forgot: 'পাসওয়ার্ড ভুলে গেছেন?',
    signIn: 'সাইন ইন',
    or: 'অথবা',
    phoneCta: 'ফোন নম্বর দিয়ে চালিয়ে যান',
    soon: 'শীঘ্রই',
    newTo: 'হিসাবে নতুন?',
    createAccount: 'অ্যাকাউন্ট তৈরি করুন',
    privacy: 'ব্যক্তিগত ও এনক্রিপ্টেড',
    resend: 'ভেরিফিকেশন ইমেইল আবার পাঠান',
    resending: 'পাঠানো হচ্ছে...',
    showPassword: 'পাসওয়ার্ড দেখুন',
    hidePassword: 'পাসওয়ার্ড লুকান',
  },
} as const;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly lang = signal<Lang>('en');
  readonly t = computed(() => COPY[this.lang()]);
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly resending = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly needsVerification = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['seyamali36@gmail.com', [Validators.required, Validators.email]],
    password: ['12345678', [Validators.required]],
    rememberMe: [false],
  });

  emailTouchedInvalid(): boolean {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || c.dirty);
  }

  passwordTouchedInvalid(): boolean {
    const c = this.form.controls.password;
    return c.invalid && (c.touched || c.dirty);
  }

  setLang(next: Lang): void {
    this.lang.set(next);
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.needsVerification.set(false);

    const { email, password, rememberMe } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password, rememberMe }).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = extractApiErrorMessage(err, 'Unable to sign in');
        this.errorMessage.set(msg);
        if (msg.toLowerCase().includes('verify your email')) {
          this.needsVerification.set(true);
        }
      },
    });
  }

  resendVerification(): void {
    const email = this.form.controls.email.value.trim();
    if (!email || this.resending()) return;
    this.resending.set(true);

    this.auth.resendVerification(email).subscribe({
      next: (res) => {
        this.resending.set(false);
        this.infoMessage.set(res.message);
      },
      error: (err) => {
        this.resending.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Could not resend email'));
      },
    });
  }
}
