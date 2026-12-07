import { Injectable, computed, signal } from '@angular/core';
import { bn } from './bn';
import { en } from './en';
import { type AppLang, formatDateI18n, formatTakaI18n } from './format';

function lookupKey(obj: Record<string, unknown>, path: string): string | undefined {
  let current: unknown = obj;
  for (const part of path.split('.')) {
    if (typeof current !== 'object' || current === null || !(part in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<AppLang>(this.initialLang());
  private readonly dict = computed(() => (this.lang() === 'bn' ? bn : en));

  constructor() {
    document.documentElement.lang = this.lang();
  }

  setLang(next: AppLang): void {
    this.lang.set(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem('loan.lang', next);
    } catch {
      // Ignore storage errors
    }
  }

  t(key: string, params?: Record<string, string | number>): string {
    let text =
      lookupKey(this.dict() as unknown as Record<string, unknown>, key) ??
      lookupKey(en as unknown as Record<string, unknown>, key) ??
      key;

    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  }

  formatTaka(paisa: number): string {
    return formatTakaI18n(paisa, this.lang());
  }

  formatDate(iso: string | Date, style: 'short' | 'long' = 'long'): string {
    return formatDateI18n(iso, this.lang(), style);
  }

  private initialLang(): AppLang {
    try {
      const saved = localStorage.getItem('loan.lang');
      if (saved === 'bn' || saved === 'en') return saved;
    } catch {
      // Ignore storage errors
    }
    return navigator.language?.toLowerCase().startsWith('bn') ? 'bn' : 'en';
  }
}
