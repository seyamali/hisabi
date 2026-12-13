import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { User } from '../api/models';

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

interface LoginResponse {
  accessToken: string;
  user: User;
}

interface RefreshResponse {
  accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  // Access token kept in memory only (never localStorage/sessionStorage/IndexedDB).
  private readonly _accessToken = signal<string | null>(null);
  private readonly _user = signal<User | null>(null);
  private readonly _templates = signal<Record<string, { bn?: string; en?: string }>>({});

  readonly accessToken = this._accessToken.asReadonly();
  readonly user = this._user.asReadonly();
  readonly templates = this._templates.asReadonly();
  readonly isAuthenticated = computed(() => this._accessToken() !== null && this._user() !== null);

  register(payload: RegisterPayload): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>(`${this.baseUrl}/register`, payload, {
      withCredentials: true,
    });
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/verify-email`,
      { token },
      { withCredentials: true },
    );
  }

  resendVerification(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/resend-verification`,
      { email },
      { withCredentials: true },
    );
  }

  login(payload: LoginPayload): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/login`, payload, { withCredentials: true })
      .pipe(
        tap((res) => {
          this._accessToken.set(res.accessToken);
          this._user.set(res.user);
        }),
      );
  }

  refresh(): Observable<string> {
    return this.http
      .post<RefreshResponse>(`${this.baseUrl}/refresh`, {}, { withCredentials: true })
      .pipe(
        tap((res) => this._accessToken.set(res.accessToken)),
        map((res) => res.accessToken),
      );
  }

  fetchMe(): Observable<User> {
    return this.http.get<{ user: User }>(`${this.baseUrl}/me`, { withCredentials: true }).pipe(
      map((res) => res.user),
      tap((user) => this._user.set(user)),
    );
  }

  restoreSession(): Observable<boolean> {
    return this.refresh().pipe(
      switchMap(() => this.fetchMe()),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      }),
    );
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/forgot-password`,
      { email },
      { withCredentials: true },
    );
  }

  resetPassword(token: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/reset-password`,
      { token, newPassword },
      { withCredentials: true },
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/change-password`,
      { currentPassword, newPassword },
      { withCredentials: true },
    );
  }

  logout(): Observable<void> {
    return this.http
      .post<{ message: string }>(`${this.baseUrl}/logout`, {}, { withCredentials: true })
      .pipe(
        catchError(() => of(null)),
        tap(() => {
          this.clearSession();
          void this.router.navigate(['/login']);
        }),
        map(() => undefined),
      );
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._user.set(null);
    this._templates.set({});
  }

  getTemplates(): Observable<Record<string, { bn?: string; en?: string }>> {
    return this.http
      .get<{ templates: Record<string, { bn?: string; en?: string }> }>(
        `${this.baseUrl}/templates`,
        { withCredentials: true },
      )
      .pipe(
        map((res) => res.templates ?? {}),
        tap((t) => this._templates.set(t)),
      );
  }

  updateTemplates(
    templates: Record<string, { bn?: string; en?: string }>,
  ): Observable<Record<string, { bn?: string; en?: string }>> {
    return this.http
      .put<{ templates: Record<string, { bn?: string; en?: string }> }>(
        `${this.baseUrl}/templates`,
        { templates },
        { withCredentials: true },
      )
      .pipe(
        map((res) => res.templates ?? {}),
        tap((t) => this._templates.set(t)),
      );
  }
}
