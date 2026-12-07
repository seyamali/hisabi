import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24]">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-5">
          <header class="flex items-center justify-between">
            <a
              routerLink="/settings"
              aria-label="Back to settings"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>
            <h1 class="font-serif-display text-[19px] font-medium text-[#0F2A24]">
              {{ 'auth.changePasswordTitle' | t }}
            </h1>
            <div class="w-10"></div>
          </header>

          @if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]" role="alert">
              {{ errorMessage() }}
            </div>
          }

          @if (successMessage()) {
            <div class="rounded-[14px] border border-[rgba(31,90,65,0.3)] bg-[#E1EBDD] px-4 py-3 text-sm text-[#1F5A41]" role="status">
              {{ successMessage() }}
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <!-- Current Password -->
            <div>
              <label for="cur-pw" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ 'auth.currentPassword' | t }}
              </label>
              <div class="relative">
                <input
                  id="cur-pw"
                  [type]="showCurrent() ? 'text' : 'password'"
                  formControlName="currentPassword"
                  class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-4 pr-12 text-[16px] focus:outline-none focus:border-[#B8924A]"
                />
                <button
                  type="button"
                  (click)="showCurrent.update(v => !v)"
                  aria-label="Toggle current password"
                  class="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5A6B65] cursor-pointer"
                >
                  👁
                </button>
              </div>
              <button
                type="button"
                (click)="sendForgotForCurrent()"
                class="mt-1.5 text-xs font-medium text-[#9A7432] hover:underline cursor-pointer"
              >
                {{ 'auth.forgotCurrentPassword' | t }}
              </button>
            </div>

            <!-- New Password + Strength + Checklist -->
            <div>
              <label for="new-pw" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ 'auth.newPassword' | t }}
              </label>
              <div class="relative">
                <input
                  id="new-pw"
                  [type]="showNew() ? 'text' : 'password'"
                  formControlName="newPassword"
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

            <!-- Confirm New Password -->
            <div>
              <label for="confirm-pw" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ 'auth.confirmNewPassword' | t }}
              </label>
              <div class="relative">
                <input
                  id="confirm-pw"
                  [type]="showConfirm() ? 'text' : 'password'"
                  formControlName="confirmPassword"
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

            <p class="text-center text-xs text-[#5A6B65] leading-relaxed">
              {{ 'auth.staySignedInNote' | t }}
            </p>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly showCurrent = signal(false);
  readonly showNew = signal(false);
  readonly showConfirm = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  readonly currentPwValue = signal('');
  readonly newPwValue = signal('');
  readonly confirmPwValue = signal('');

  constructor() {
    this.form.controls.currentPassword.valueChanges.subscribe((v) => this.currentPwValue.set(v));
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

  readonly canSubmit = computed(
    () => this.currentPwValue().length > 0 && this.hasMin8() && this.passwordsMatch(),
  );

  onSubmit(): void {
    if (!this.canSubmit() || this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.successMessage.set(res.message);
        this.form.reset();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Could not update password'));
      },
    });
  }

  sendForgotForCurrent(): void {
    const email = this.auth.user()?.email;
    if (!email) return;
    this.auth.forgotPassword(email).subscribe({
      next: (res) => this.successMessage.set(res.message),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err, 'Request failed')),
    });
  }
}
