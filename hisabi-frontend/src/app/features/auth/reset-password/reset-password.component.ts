import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl">
        <!-- Ink-Green Ledger Header -->
        <header class="ledger-pattern relative px-7 pb-10 pt-[calc(env(safe-area-inset-top)+18px)] text-[#F6F2EA]">
          <div class="flex items-center justify-end">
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
          @if (expired() || !token()) {
            <!-- State 3: Link Expired / Missing -->
            <div class="text-center space-y-5 pt-2">
              <div class="mx-auto h-14 w-14 rounded-full bg-[#F3E6C8] text-[#5E4310] flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
              </div>
              <div class="space-y-2">
                <h1 class="font-serif-display text-[24px] font-medium text-[#0F2A24]">
                  This link has expired
                </h1>
                <p class="text-sm text-[#5A6B65] leading-relaxed">
                  Reset links work for 30 minutes and can be used once. Please request a new one.
                </p>
              </div>
              <a
                routerLink="/forgot-password"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center"
              >
                Request a new link
              </a>
              <a routerLink="/login" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#9A7432] hover:underline">
                {{ 'auth.backToSignIn' | t }}
              </a>
            </div>
          } @else if (done()) {
            <!-- State 2: Password Updated -->
            <div class="text-center space-y-5 pt-2">
              <div class="mx-auto h-14 w-14 rounded-full bg-[#E1EBDD] text-[#1F5A41] flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="9 12 11 14 15 10"/>
                </svg>
              </div>
              <div class="space-y-2">
                <h1 class="font-serif-display text-[24px] font-medium text-[#0F2A24]">
                  Password updated
                </h1>
                <p class="text-sm text-[#5A6B65]">
                  {{ 'auth.passwordChangedSignIn' | t }}
                </p>
              </div>
              <div class="rounded-[14px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] px-4 py-3 text-xs text-[#5A6B65]">
                Your other devices were signed out for safety.
              </div>
              <a
                routerLink="/login"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] text-[#0F2A24] font-semibold text-[16px] flex items-center justify-center"
              >
                {{ 'auth.signIn' | t }}
              </a>
            </div>
          } @else {
            <!-- State 1: Set New Password Form -->
            <div class="mb-5">
              <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
                {{ 'auth.setNewPasswordTitle' | t }}
              </h1>
              <p class="mt-1 text-sm text-[#5A6B65]">
                Choose a strong password you haven't used before.
              </p>
            </div>

            @if (errorMessage()) {
              <div class="mb-4 rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]" role="alert">
                {{ errorMessage() }}
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              <div>
                <label for="new-password" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ 'auth.newPassword' | t }}
                </label>
                <div class="relative">
                  <input
                    id="new-password"
                    [type]="showNew() ? 'text' : 'password'"
                    formControlName="newPassword"
                    autocomplete="new-password"
                    class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-4 pr-12 text-[16px] focus:outline-none focus:border-[#B8924A]"
                  />
                  <button
                    type="button"
                    (click)="showNew.update(v => !v)"
                    aria-label="Toggle new password"
                    class="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5A6B65] cursor-pointer"
                  >
                    👁
                  </button>
                </div>

                <div class="mt-2.5 grid grid-cols-4 gap-1.5">
                  @for (bar of [1, 2, 3, 4]; track bar) {
                    <div
                      class="h-1 rounded-full transition-colors"
                      [class]="strength() >= bar ? 'bg-[#B8924A]' : 'bg-[rgba(15,42,36,0.12)]'"
                    ></div>
                  }
                </div>

                <div class="mt-2 space-y-1 text-xs">
                  <p [class]="hasMin8() ? 'text-[#1F5A41]' : 'text-[#5A6B65]'">
                    ✓ {{ 'auth.atLeast8' | t }}
                  </p>
                  <p [class]="hasNumber() ? 'text-[#1F5A41]' : 'text-[#5A6B65]'">
                    ✓ {{ 'auth.containsNumber' | t }}
                  </p>
                </div>
              </div>

              <div>
                <label for="confirm-password" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                  {{ 'auth.confirmNewPassword' | t }}
                </label>
                <div class="relative">
                  <input
                    id="confirm-password"
                    [type]="showConfirm() ? 'text' : 'password'"
                    formControlName="confirmPassword"
                    autocomplete="new-password"
                    class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-4 pr-12 text-[16px] focus:outline-none focus:border-[#B8924A]"
                  />
                  <button
                    type="button"
                    (click)="showConfirm.update(v => !v)"
                    aria-label="Toggle confirm password"
                    class="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5A6B65] cursor-pointer"
                  >
                    👁
                  </button>
                </div>
                @if (passwordsMatch()) {
                  <p class="mt-1.5 text-xs text-[#1F5A41]">✓ {{ 'auth.passwordsMatch' | t }}</p>
                }
              </div>

              <button
                type="submit"
                [disabled]="!canSubmit() || loading()"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] cursor-pointer"
              >
                {{ (loading() ? 'common.loading' : 'auth.updatePassword') | t }}
              </button>

              <div class="text-center">
                <a routerLink="/login" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#9A7432] hover:underline">
                  {{ 'auth.backToSignIn' | t }}
                </a>
              </div>
            </form>
          }
        </main>
      </div>
    </div>
  `,
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly token = signal<string | null>(null);
  readonly showNew = signal(false);
  readonly showConfirm = signal(false);
  readonly loading = signal(false);
  readonly done = signal(false);
  readonly expired = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  readonly newPwValue = signal('');
  readonly confirmPwValue = signal('');

  constructor() {
    this.form.controls.newPassword.valueChanges.subscribe((v) => this.newPwValue.set(v));
    this.form.controls.confirmPassword.valueChanges.subscribe((v) => this.confirmPwValue.set(v));
  }

  readonly hasMin8 = computed(() => this.newPwValue().length >= 8);
  readonly hasNumber = computed(() => /\d/.test(this.newPwValue()));
  readonly passwordsMatch = computed(
    () => this.newPwValue().length > 0 && this.newPwValue() === this.confirmPwValue(),
  );
  readonly strength = computed(() => {
    const pw = this.newPwValue();
    if (!pw) return 0;
    let s = 1;
    if (pw.length >= 8) s++;
    if (/\d/.test(pw)) s++;
    if (pw.length >= 12 || /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  });

  readonly canSubmit = computed(() => this.hasMin8() && this.passwordsMatch());

  ngOnInit(): void {
    this.token.set(this.route.snapshot.queryParamMap.get('token'));
  }

  onSubmit(): void {
    const tok = this.token();
    if (!tok || !this.canSubmit() || this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.auth.resetPassword(tok, this.newPwValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.done.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = extractApiErrorMessage(err, 'Could not reset password');
        if (msg.toLowerCase().includes('expired') || msg.toLowerCase().includes('invalid')) {
          this.expired.set(true);
        } else {
          this.errorMessage.set(msg);
        }
      },
    });
  }
}
