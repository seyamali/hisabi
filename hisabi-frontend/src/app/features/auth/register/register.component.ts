import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { bdPhoneValidator } from '../../../core/utils/phone';

type Lang = 'en' | 'bn';

const COPY = {
  en: {
    heading: 'Create your account',
    subtext: 'Takes less than a minute.',
    nameLabel: 'Full name',
    namePlaceholder: 'Rahim Ahmed',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'Phone',
    phoneOptional: '(optional)',
    phonePlaceholder: '1712345678',
    phoneError: 'Enter a valid Bangladeshi mobile number.',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 8 characters',
    strengthHints: [
      'Use 8 or more characters with a number.',
      'Weak. Add more characters or a number.',
      'Fair. Add a number or uppercase letter.',
      'Good. Strong enough for your ledger.',
      'Strong. Your account is well protected.',
    ],
    createAccount: 'Create account',
    termsPrefix: 'By continuing you agree to the',
    terms: 'Terms',
    and: 'and',
    privacyPolicy: 'Privacy policy',
    verifyNote: "We'll email you a link to verify your account.",
    alreadyHave: 'Already have an account?',
    signIn: 'Sign in',
    checkEmailTitle: 'Check your email to verify',
    checkEmailDesc: 'We sent a verification link to',
    backToSignIn: 'Back to Sign in',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  bn: {
    heading: 'অ্যাকাউন্ট তৈরি করুন',
    subtext: 'এক মিনিটেরও কম সময় লাগবে।',
    nameLabel: 'পূর্ণ নাম',
    namePlaceholder: 'রহিম আহমেদ',
    emailLabel: 'ইমেইল',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'ফোন',
    phoneOptional: '(ঐচ্ছিক)',
    phonePlaceholder: '1712345678',
    phoneError: 'সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'কমপক্ষে ৮ অক্ষর',
    strengthHints: [
      'কমপক্ষে ৮ অক্ষর ও একটি সংখ্যা ব্যবহার করুন।',
      'দুর্বল। আরও অক্ষর বা সংখ্যা যোগ করুন।',
      'মোটামুটি। একটি সংখ্যা বা বড় হাতের অক্ষর দিন।',
      'ভালো। আপনার হিসাবের জন্য নিরাপদ।',
      'শক্তিশালী পাসওয়ার্ড।',
    ],
    createAccount: 'অ্যাকাউন্ট তৈরি করুন',
    termsPrefix: 'চালিয়ে গেলে আপনি সম্মত হচ্ছেন',
    terms: 'শর্তাবলী',
    and: 'ও',
    privacyPolicy: 'গোপনীয়তা নীতিতে',
    verifyNote: 'অ্যাকাউন্ট যাচাই করতে আমরা আপনাকে একটি ইমেইল লিংক পাঠাব।',
    alreadyHave: 'আগে থেকেই অ্যাকাউন্ট আছে?',
    signIn: 'সাইন ইন',
    checkEmailTitle: 'আপনার ইমেইল চেক করুন',
    checkEmailDesc: 'আমরা ভেরিফিকেশন লিংক পাঠিয়েছি',
    backToSignIn: 'সাইন ইন-এ ফিরে যান',
    showPassword: 'পাসওয়ার্ড দেখুন',
    hidePassword: 'পাসওয়ার্ড লুকান',
  },
} as const;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl">
        <!-- Compact Ink-Green Ledger Header -->
        <header
          class="ledger-pattern relative px-7 pb-10 pt-[calc(env(safe-area-inset-top)+18px)] text-[#F6F2EA]"
        >
          <div class="flex items-center justify-between">
            <a
              routerLink="/login"
              aria-label="Back to sign in"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[#F6F2EA]/25 bg-[#091A16]/35 flex items-center justify-center text-[#F6F2EA] hover:bg-[#091A16]/60 transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>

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

          <!-- Inline H Monogram + Hisab -->
          <div class="mt-5 flex items-center gap-3">
            <svg
              width="36"
              height="36"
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
            <span class="font-serif-display text-[28px] font-medium tracking-[-0.03em] leading-none text-[#F6F2EA]">
              Hisab
            </span>
          </div>
        </header>

        <!-- Overlapping Cream Ledger Card -->
        <main
          class="app-screen-scroll animate-fade-rise relative -mt-6 flex-1 min-h-0 overflow-y-auto rounded-t-[28px] bg-[#F6F2EA] px-7 pt-7 pb-[calc(env(safe-area-inset-bottom)+24px)] text-[#0F2A24]"
        >
          @if (registered()) {
            <div class="space-y-5 py-4">
              <div class="rounded-[18px] border border-[rgba(184,146,74,0.45)] bg-[#FAF7F1] p-5 space-y-2" role="status">
                <h2 class="font-serif-display text-xl font-medium text-[#0F2A24]">
                  {{ t().checkEmailTitle }}
                </h2>
                <p class="text-sm text-[#5A6B65]">
                  {{ t().checkEmailDesc }}
                  <span class="font-medium text-[#0F2A24]">{{ form.controls.email.value }}</span>.
                </p>
              </div>
              <a
                routerLink="/login"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center transition-colors"
              >
                {{ t().backToSignIn }}
              </a>
            </div>
          } @else {
            <div class="mb-5">
              <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] leading-tight text-[#0F2A24]">
                {{ t().heading }}
              </h1>
              <p class="mt-1 text-sm text-[#5A6B65]">
                {{ t().subtext }}
              </p>
            </div>

            @if (errorMessage()) {
              <div
                class="mb-4 rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]"
                role="alert"
              >
                {{ errorMessage() }}
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-3.5" novalidate>
              <!-- Full name -->
              <div>
                <label for="reg-name" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ t().nameLabel }}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  formControlName="name"
                  autocomplete="name"
                  [placeholder]="t().namePlaceholder"
                  class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35 transition-colors"
                />
              </div>

              <!-- Email -->
              <div>
                <label for="reg-email" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ t().emailLabel }}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  formControlName="email"
                  autocomplete="email"
                  [placeholder]="t().emailPlaceholder"
                  class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35 transition-colors"
                />
              </div>

              <!-- Phone (optional) with +880 pill -->
              <div>
                <label for="reg-phone" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ t().phoneLabel }}
                  <span class="font-normal opacity-80">{{ t().phoneOptional }}</span>
                </label>
                <div class="flex items-center h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-3 focus-within:border-[#B8924A] focus-within:ring-2 focus-within:ring-[#B8924A]/35 transition-colors">
                  <span class="shrink-0 rounded-lg bg-[#E8E0D0] px-2.5 py-1 text-xs font-semibold text-[#5A6B65] mr-2.5">
                    +880
                  </span>
                  <input
                    id="reg-phone"
                    type="tel"
                    formControlName="phone"
                    autocomplete="tel"
                    [placeholder]="t().phonePlaceholder"
                    class="w-full bg-transparent text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none"
                  />
                </div>
                @if (form.controls.phone.touched && form.controls.phone.hasError('invalidBdPhone')) {
                  <p class="mt-1 text-xs text-[#B43C3C]">
                    {{ t().phoneError }}
                  </p>
                }
              </div>

              <!-- Password + 4-segment strength meter -->
              <div>
                <label for="reg-password" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ t().passwordLabel }}
                </label>
                <div class="relative">
                  <input
                    id="reg-password"
                    [type]="showPassword() ? 'text' : 'password'"
                    formControlName="password"
                    autocomplete="new-password"
                    [placeholder]="t().passwordPlaceholder"
                    class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-4 pr-12 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35 transition-colors"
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

                <!-- 4-bar strength indicator -->
                <div class="mt-2.5 grid grid-cols-4 gap-1.5">
                  @for (bar of [1, 2, 3, 4]; track bar) {
                    <div
                      class="h-1 rounded-full transition-colors"
                      [class]="passwordStrength() >= bar ? 'bg-[#B8924A]' : 'bg-[rgba(15,42,36,0.12)]'"
                    ></div>
                  }
                </div>
                <p class="mt-1.5 text-xs text-[#5A6B65]">
                  {{ t().strengthHints[passwordStrength()] }}
                </p>
              </div>

              <!-- Primary Brass CTA -->
              <div class="pt-1">
                <button
                  type="submit"
                  [disabled]="form.invalid || loading()"
                  class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center transition-all cursor-pointer"
                >
                  @if (loading()) {
                    <svg class="h-5 w-5 animate-spin text-[#0F2A24]" viewBox="0 0 24 24" fill="none" aria-label="Loading">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2.5"/>
                      <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"/>
                    </svg>
                  } @else {
                    <span>{{ t().createAccount }}</span>
                  }
                </button>
              </div>
            </form>

            <!-- Terms note -->
            <p class="mt-3.5 text-center text-[11px] leading-relaxed text-[#5A6B65]">
              {{ t().termsPrefix }}
              <span class="font-medium text-[#9A7432]">{{ t().terms }}</span>
              {{ t().and }}
              <span class="font-medium text-[#9A7432]">{{ t().privacyPolicy }}</span>.
            </p>

            <!-- Email verification info box -->
            <div class="mt-4 rounded-[14px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1]/70 px-4 py-3 flex items-center gap-3 text-xs text-[#5A6B65]">
              <svg class="shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2"/>
                <path d="M22 7l-10 6L2 7"/>
              </svg>
              <span>{{ t().verifyNote }}</span>
            </div>

            <!-- Footer -->
            <footer class="mt-4 text-center">
              <p class="text-[13px] text-[#5A6B65]">
                {{ t().alreadyHave }}
                <a
                  routerLink="/login"
                  class="ml-1 inline-flex min-h-[44px] items-center font-semibold text-[#9A7432] hover:text-[#B8924A] hover:underline underline-offset-2"
                >
                  {{ t().signIn }}
                </a>
              </p>
            </footer>
          }
        </main>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly lang = signal<Lang>('en');
  readonly t = computed(() => COPY[this.lang()]);
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly registered = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [bdPhoneValidator]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly passwordStrength = signal(0);

  constructor() {
    this.form.controls.password.valueChanges.subscribe((val) => {
      this.passwordStrength.set(this.computeStrength(val));
    });
  }

  private computeStrength(pw: string): number {
    if (!pw) return 0;
    let score = 1;
    if (pw.length >= 8) score++;
    if (/\d/.test(pw)) score++;
    if (pw.length >= 12 || /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
    return pw.length < 8 ? Math.min(score, 2) : score;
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

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name.trim(),
      email: raw.email.trim(),
      password: raw.password,
      ...(raw.phone.trim() ? { phone: raw.phone.trim() } : {}),
    };

    this.auth.register(payload).subscribe({
      next: () => {
        this.loading.set(false);
        this.registered.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Registration failed'));
      },
    });
  }
}
