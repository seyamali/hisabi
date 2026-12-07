import { Injectable, inject, signal } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import type { AppLang } from '../i18n/format';

export type { AppLang };
export type AppTheme = 'system' | 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly i18n = inject(I18nService);
  readonly lang = this.i18n.lang;
  readonly theme = signal<AppTheme>(this.readTheme());

  constructor() {
    this.applyTheme(this.theme());
  }

  setLang(next: AppLang): void {
    this.i18n.setLang(next);
  }

  setTheme(next: AppTheme): void {
    this.theme.set(next);
    try {
      localStorage.setItem('loan.theme', next);
    } catch {
      // Ignore storage errors
    }
    this.applyTheme(next);
  }

  private applyTheme(theme: AppTheme): void {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
      root.classList.add('dark');
    } else if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
      root.classList.remove('dark');
    } else {
      root.removeAttribute('data-theme');
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', !!prefersDark);
    }
  }

  private readLang(): AppLang {
    try {
      return localStorage.getItem('loan.lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  }

  private readTheme(): AppTheme {
    try {
      const val = localStorage.getItem('loan.theme');
      if (val === 'light' || val === 'dark') return val;
      return 'system';
    } catch {
      return 'system';
    }
  }
}
