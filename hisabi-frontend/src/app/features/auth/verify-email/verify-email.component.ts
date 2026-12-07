import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-screen flex items-center justify-center px-4 py-8">
      <div class="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Email verification</h1>

        @if (status() === 'verifying') {
          <p class="text-sm text-slate-500 dark:text-slate-400">Verifying your email...</p>
        } @else if (status() === 'success') {
          <div class="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-3 text-sm text-emerald-700 dark:text-emerald-300">
            Your email has been verified. You can now sign in.
          </div>
          <a
            routerLink="/login"
            class="w-full min-h-[44px] flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            Go to Sign in
          </a>
        } @else {
          <div class="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-300">
            {{ errorMessage() }}
          </div>
          <a
            routerLink="/login"
            class="w-full min-h-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium"
          >
            Back to Sign in
          </a>
        }
      </div>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);

  readonly status = signal<'verifying' | 'success' | 'error'>('verifying');
  readonly errorMessage = signal<string>('Invalid or missing verification token.');

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.status.set('error');
      return;
    }

    this.auth.verifyEmail(token).subscribe({
      next: () => this.status.set('success'),
      error: (err) => {
        this.errorMessage.set(extractApiErrorMessage(err, 'Verification failed'));
        this.status.set('error');
      },
    });
  }
}
