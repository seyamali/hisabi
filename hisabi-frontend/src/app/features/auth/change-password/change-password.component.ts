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
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.css',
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
