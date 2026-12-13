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
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css',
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
