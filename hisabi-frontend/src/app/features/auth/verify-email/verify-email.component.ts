import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css',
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
