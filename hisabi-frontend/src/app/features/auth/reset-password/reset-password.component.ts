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
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.css',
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
