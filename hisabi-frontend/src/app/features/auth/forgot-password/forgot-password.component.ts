import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { toBanglaDigits } from '../../../core/i18n/digits';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl">
        <!-- Ink-Green Ledger Header -->
        <header class="ledger-pattern relative px-7 pb-10 pt-[calc(env(safe-area-inset-top)+18px)] text-[#F6F2EA]">
          <div class="flex items-center justify-between">
            <a
              routerLink="/login"
              aria-label="Back to sign in"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[#F6F2EA]/25 bg-[#091A16]/35 flex items-center justify-center text-[#F6F2EA] hover:bg-[#091A16]/60 transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>

            <div class="inline-flex items-center rounded-full border border-[#F6F2EA]/25 bg-[#091A16]/40 p-0.5" role="group" aria-label="Language">
              <button
                type="button"
                (click)="i18n.setLang('en')"
                [class]="
                  i18n.lang() === 'en'
                    ? 'min-h-[32px] px-3.5 rounded-full text-xs font-semibold bg-[#F6F2EA] text-[#0F2A24] cursor-pointer'
                    : 'min-h-[32px] px-3.5 rounded-full text-xs font-medium text-[#F6F2EA]/80 cursor-pointer'
                "
              >
                EN
              </button>
              <button
                type="button"
                (click)="i18n.setLang('bn')"
                [class]="
                  i18n.lang() === 'bn'
                    ? 'min-h-[32px] px-3.5 rounded-full text-xs font-semibold bg-[#F6F2EA] text-[#0F2A24] cursor-pointer'
                    : 'min-h-[32px] px-3.5 rounded-full text-xs font-medium text-[#F6F2EA]/80 cursor-pointer'
                "
              >
                বাং
              </button>
            </div>
          </div>

          <div class="mt-5 flex items-center gap-3">
            <svg width="36" height="36" viewBox="0 0 44 44" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="42" height="42" rx="12" stroke="#B8924A" stroke-opacity="0.75" stroke-width="1.25"/>
              <path d="M15 13V31M29 13V31M15 22H29" stroke="#B8924A" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span class="font-serif-display text-[28px] font-medium tracking-[-0.03em] leading-none text-[#F6F2EA]">
              Hisab
            </span>
          </div>
        </header>

        <!-- Overlapping Cream Card -->
        <main class="app-screen-scroll animate-fade-rise relative -mt-6 flex-1 min-h-0 overflow-y-auto rounded-t-[28px] bg-[#F6F2EA] px-7 pt-7 pb-[calc(env(safe-area-inset-bottom)+24px)] text-[#0F2A24]">
          @if (submitted()) {
            <div class="text-center space-y-5 pt-2">
              <div class="mx-auto h-14 w-14 rounded-full bg-[#E1EBDD] text-[#1F5A41] flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2"/>
                  <path d="M22 7l-10 6L2 7"/>
                </svg>
              </div>

              <div class="space-y-2">
                <h1 class="font-serif-display text-[26px] font-medium text-[#0F2A24]">
                  {{ 'auth.checkEmailTitle' | t }}
                </h1>
                <p class="text-sm text-[#5A6B65] leading-relaxed">
                  {{ 'auth.checkEmailResetBody' | t:{ email: form.controls.email.value.trim() } }}
                </p>
              </div>

              <div class="rounded-[14px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] px-4 py-3 flex items-center gap-2.5 text-xs text-[#5A6B65] text-left">
                <svg class="shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>{{ 'auth.spamTip' | t }}</span>
              </div>

              <a
                routerLink="/login"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center transition-colors"
              >
                {{ 'auth.backToSignIn' | t }}
              </a>

              <div>
                @if (countdown() > 0) {
                  <p class="text-xs text-[#5A6B65]">
                    {{ 'auth.resendIn' | t:{ time: formattedCountdown() } }}
                  </p>
                } @else {
                  <button
                    type="button"
                    (click)="onSubmit()"
                    class="text-xs font-semibold text-[#9A7432] hover:underline cursor-pointer"
                  >
                    {{ 'auth.resendNow' | t }}
                  </button>
                }
              </div>
            </div>
          } @else {
            <div class="mb-5">
              <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
                {{ 'auth.forgotTitle' | t }}
              </h1>
              <p class="mt-1 text-sm text-[#5A6B65]">
                {{ 'auth.forgotBody' | t }}
              </p>
            </div>

            @if (errorMessage()) {
              <div class="mb-4 rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]" role="alert">
                {{ errorMessage() }}
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              <div>
                <label for="forgot-email" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ 'auth.email' | t }}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  formControlName="email"
                  autocomplete="email"
                  placeholder="you@example.com"
                  class="h-[54px] w-full rounded-[14px] border border-[rgba(15,42,36,0.18)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A] focus:ring-2 focus:ring-[#B8924A]/35"
                />
                <p class="mt-2 flex items-center gap-1.5 text-xs text-[#5A6B65]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10"/>
                    <polyline points="12 6 12 12 16 14"/>
                  </svg>
                  <span>{{ 'auth.linkWorks30' | t }}</span>
                </p>
              </div>

              <button
                type="submit"
                [disabled]="form.invalid || loading()"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] cursor-pointer transition-all"
              >
                {{ (loading() ? 'common.loading' : 'auth.sendResetLink') | t }}
              </button>
            </form>

            <div class="mt-5 text-center">
              <a routerLink="/login" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#9A7432] hover:underline">
                {{ 'auth.backToSignIn' | t }}
              </a>
            </div>
          }
        </main>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly loading = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly countdown = signal(0);
  private timerId: ReturnType<typeof setInterval> | null = null;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  readonly formattedCountdown = computed(() => {
    const secs = this.countdown();
    const text = `0:${String(secs).padStart(2, '0')}`;
    return this.i18n.lang() === 'bn' ? toBanglaDigits(text) : text;
  });

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  onSubmit(): void {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.auth.forgotPassword(this.form.controls.email.value.trim()).subscribe({
      next: () => {
        this.loading.set(false);
        this.submitted.set(true);
        this.startTimer();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Request failed'));
      },
    });
  }

  private startTimer(): void {
    if (this.timerId) clearInterval(this.timerId);
    this.countdown.set(45);
    this.timerId = setInterval(() => {
      this.countdown.update((c) => {
        if (c <= 1) {
          if (this.timerId) clearInterval(this.timerId);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }
}
