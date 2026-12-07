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
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl">
        <!-- Top Dark Ink-Green Ledger Panel -->
        <header
          class="ledger-pattern relative flex flex-col justify-between px-7 pb-12 pt-[calc(env(safe-area-inset-top)+20px)] text-[#F6F2EA]"
        >
          <!-- Language Pill (top right) -->
          <div class="flex items-center justify-end">
            <div
              class="inline-flex items-center rounded-full border border-[#F6F2EA]/25 bg-[#091A16]/40 p-0.5"
              role="group"
              aria-label="Language"
            >
              <button
                type="button"
                (click)="setLang('en')"
                [class]="
                  lang() === 'en'
                    ? 'min-h-[32px] px-3.5 rounded-full text-xs font-semibold bg-[#F6F2EA] text-[#0F2A24] transition-colors cursor-pointer'
                    : 'min-h-[32px] px-3.5 rounded-full text-xs font-medium text-[#F6F2EA]/80 hover:text-[#F6F2EA] transition-colors cursor-pointer'
                "
              >
                EN
              </button>
              <button
                type="button"
                (click)="setLang('bn')"
                [class]="
                  lang() === 'bn'
                    ? 'min-h-[32px] px-3.5 rounded-full text-xs font-semibold bg-[#F6F2EA] text-[#0F2A24] transition-colors cursor-pointer'
                    : 'min-h-[32px] px-3.5 rounded-full text-xs font-medium text-[#F6F2EA]/80 hover:text-[#F6F2EA] transition-colors cursor-pointer'
                "
              >
                বাং
              </button>
            </div>
          </div>

          <!-- Stacked Brand Block -->
          <div class="pt-4 pb-1">
            <!-- Custom Ledger "H" Monogram -->
            <div class="mb-4">
              <svg
                width="44"
                height="44"
                viewBox="0 0 44 44"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect
                  x="1"
                  y="1"
                  width="42"
                  height="42"
                  rx="12"
                  stroke="#B8924A"
                  stroke-opacity="0.75"
                  stroke-width="1.25"
                />
                <path
                  d="M15 13V31M29 13V31M15 22H29"
                  stroke="#B8924A"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
            </div>

            <h1 class="font-serif-display text-[38px] font-medium tracking-[-0.03em] leading-none text-[#F6F2EA]">
              Hisab
            </h1>
            <p class="mt-2 font-serif-display italic text-[16px] leading-snug text-[#F6F2EA]/80">
              {{ t().tagline }}
            </p>
          </div>
        </header>

        <!-- Overlapping Cream Ledger Card -->
        <main
          class="app-screen-scroll animate-fade-rise relative -mt-6 flex-1 min-h-0 overflow-y-auto rounded-t-[28px] bg-[#F6F2EA] px-7 pt-7 pb-[calc(env(safe-area-inset-bottom)+24px)] text-[#0F2A24]"
        >
          <div class="mb-5">
            <h2 class="font-serif-display text-[28px] font-medium tracking-[-0.02em] leading-tight text-[#0F2A24]">
              {{ t().heading }}
            </h2>
            <p class="mt-1 text-sm text-[#5A6B65]">
              {{ t().subtext }}
            </p>
          </div>

          <!-- Email Not Verified / Error Banner -->
          @if (errorMessage()) {
            <div
              class="mb-4 rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]"
              role="alert"
            >
              <p>{{ errorMessage() }}</p>
              @if (needsVerification()) {
                <button
                  type="button"
                  (click)="resendVerification()"
                  [disabled]="resending()"
                  class="mt-1.5 min-h-[44px] inline-flex items-center font-semibold underline underline-offset-2 text-[#0F2A24] cursor-pointer disabled:opacity-60"
                >
                  {{ resending() ? t().resending : t().resend }}
                </button>
              }
            </div>
          }

          @if (infoMessage()) {
            <div
              class="mb-4 rounded-[14px] border border-[rgba(184,146,74,0.45)] bg-[#B8924A]/10 px-4 py-3 text-sm text-[#0F2A24]"
              role="status"
            >
              {{ infoMessage() }}
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <!-- Email -->
            <div>
              <label for="login-email" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ t().emailLabel }}
              </label>
              <input
                id="login-email"
                type="email"
                formControlName="email"
                autocomplete="username"
                [placeholder]="t().emailPlaceholder"
                [attr.aria-invalid]="emailTouchedInvalid()"
                class="h-[54px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35 transition-colors"
              />
              @if (emailTouchedInvalid()) {
                <p class="mt-1.5 text-xs text-[#B43C3C]">
                  {{ form.controls.email.hasError('required') ? t().emailRequired : t().emailInvalid }}
                </p>
              }
            </div>

            <!-- Password -->
            <div>
              <label for="login-password" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ t().passwordLabel }}
              </label>
              <div class="relative">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  [placeholder]="t().passwordPlaceholder"
                  [attr.aria-invalid]="passwordTouchedInvalid()"
                  class="h-[54px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-4 pr-12 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35 transition-colors"
                />
                <button
                  type="button"
                  (click)="togglePassword()"
                  [attr.aria-label]="showPassword() ? t().hidePassword : t().showPassword"
                  class="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5A6B65] hover:text-[#0F2A24] cursor-pointer"
                >
                  @if (showPassword()) {
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  } @else {
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  }
                </button>
              </div>
              @if (passwordTouchedInvalid()) {
                <p class="mt-1.5 text-xs text-[#B43C3C]">
                  {{ t().passwordRequired }}
                </p>
              }
            </div>

            <!-- Forgot Password -->
            <div class="flex justify-end -mt-1">
              <a
                routerLink="/forgot-password"
                class="min-h-[44px] inline-flex items-center text-[13px] font-medium text-[#9A7432] hover:text-[#B8924A] transition-colors"
              >
                {{ t().forgot }}
              </a>
            </div>

            <!-- Primary Brass CTA -->
            <button
              type="submit"
              [disabled]="loading()"
              class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-60 text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center transition-all cursor-pointer"
            >
              @if (loading()) {
                <svg
                  class="h-5 w-5 animate-spin text-[#0F2A24]"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-label="Loading"
                >
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2.5"/>
                  <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"/>
                </svg>
              } @else {
                <span>{{ t().signIn }}</span>
              }
            </button>
          </form>

          <!-- Divider -->
          <div class="my-5 flex items-center gap-3">
            <div class="h-px flex-1 bg-[rgba(15,42,36,0.12)]"></div>
            <span class="text-xs text-[#5A6B65]">{{ t().or }}</span>
            <div class="h-px flex-1 bg-[rgba(15,42,36,0.12)]"></div>
          </div>

          <!-- Secondary Outlined Button -->
          <button
            type="button"
            disabled
            class="h-[52px] w-full rounded-[16px] border border-[rgba(15,42,36,0.28)] px-4 flex items-center justify-center gap-2.5 text-[15px] font-medium text-[#0F2A24]/80 opacity-85 cursor-not-allowed"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="6" y="2" width="12" height="20" rx="2"/>
              <line x1="12" y1="18" x2="12.01" y2="18"/>
            </svg>
            <span>{{ t().phoneCta }}</span>
            <span class="rounded-full bg-[#E8E0D0] px-2.5 py-0.5 text-[11px] font-medium text-[#5A6B65]">
              {{ t().soon }}
            </span>
          </button>

          <!-- Footer -->
          <footer class="mt-6 space-y-2 text-center">
            <p class="text-[13px] text-[#5A6B65]">
              {{ t().newTo }}
              <a
                routerLink="/register"
                class="ml-1 inline-flex min-h-[44px] items-center font-semibold text-[#9A7432] hover:text-[#B8924A] hover:underline underline-offset-2"
              >
                {{ t().createAccount }}
              </a>
            </p>

            <div class="inline-flex items-center justify-center gap-1.5 text-xs text-[#5A6B65]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <span>{{ t().privacy }}</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  `,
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
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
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

    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password }).subscribe({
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
