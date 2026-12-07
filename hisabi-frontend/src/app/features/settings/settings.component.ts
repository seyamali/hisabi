import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_LABELS,
  type TemplateKey,
} from '../../core/utils/message-templates';
import { type AppTheme, PreferencesService } from '../../core/utils/preferences.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';

const INSTALL_DISMISSED_KEY = 'hisab.installDismissed';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, BottomNavComponent, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] sm:min-h-[820px] flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="flex-1 px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-5">
          <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
            {{ 'settings.title' | t }}
          </h1>

          <!-- Profile Card -->
          @if (auth.user(); as u) {
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="h-12 w-12 shrink-0 rounded-full bg-[#0F2A24] text-[#F6F2EA] text-sm font-semibold flex items-center justify-center">
                  {{ initials(u.name) }}
                </div>
                <div class="min-w-0">
                  <p class="text-[15px] font-semibold text-[#0F2A24] truncate">{{ u.name }}</p>
                  <p class="text-xs text-[#5A6B65] truncate">{{ u.email }}</p>
                  @if (u.emailVerified) {
                    <p class="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#135D43]">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="9 12 11 14 15 10"/>
                      </svg>
                      <span>{{ 'auth.emailVerified' | t }}</span>
                    </p>
                  } @else {
                    <button
                      type="button"
                      (click)="resendVerification(u.email)"
                      class="mt-1 text-[11px] font-semibold text-[#9A7432] underline cursor-pointer"
                    >
                      {{ 'auth.verifyNow' | t }}
                    </button>
                  }
                </div>
              </div>
            </div>
          }

          <!-- iOS Install Hint -->
          @if (showInstallHint()) {
            <div class="rounded-[18px] bg-[#EFE3C8] px-4 py-3.5 text-[#5B4318] relative">
              <button
                type="button"
                (click)="dismissInstallHint()"
                aria-label="Dismiss install hint"
                class="absolute right-2.5 top-2.5 min-w-[32px] min-h-[32px] flex items-center justify-center text-xs text-[#5B4318]/80 cursor-pointer"
              >
                ✕
              </button>
              <p class="text-xs font-semibold pr-6">{{ 'settings.installTitle' | t }}</p>
              <p class="mt-1 text-xs leading-relaxed opacity-90">
                {{ 'settings.installBody' | t }}
              </p>
            </div>
          }

          <!-- Preferences Group -->
          <section class="space-y-2">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-[#5A6B65] px-1">
              {{ 'settings.preferences' | t }}
            </p>
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] divide-y divide-[rgba(15,42,36,0.1)]">
              <!-- Language -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-3">
                <span class="text-sm font-medium text-[#0F2A24]">{{ 'settings.language' | t }}</span>
                <div class="inline-flex rounded-full border border-[rgba(15,42,36,0.16)] bg-[#F6F2EA] p-0.5">
                  <button
                    type="button"
                    (click)="prefs.setLang('en')"
                    [class]="
                      prefs.lang() === 'en'
                        ? 'min-h-[28px] px-3 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                        : 'min-h-[28px] px-3 rounded-full text-xs font-medium text-[#5A6B65] cursor-pointer'
                    "
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    (click)="prefs.setLang('bn')"
                    [class]="
                      prefs.lang() === 'bn'
                        ? 'min-h-[28px] px-3 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                        : 'min-h-[28px] px-3 rounded-full text-xs font-medium text-[#5A6B65] cursor-pointer'
                    "
                  >
                    বাং
                  </button>
                </div>
              </div>

              <!-- Message Templates -->
              <button
                type="button"
                (click)="openTemplatesEditor()"
                class="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-black/[0.02] cursor-pointer"
              >
                <div>
                  <p class="text-sm font-medium text-[#0F2A24]">{{ 'settings.templates' | t }}</p>
                  <p class="text-xs text-[#5A6B65]">{{ 'settings.templatesSub' | t }}</p>
                </div>
                <svg class="text-[#5A6B65]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>

              <!-- Due-date Reminders -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p class="text-sm font-medium text-[#0F2A24]">{{ 'settings.reminders' | t }}</p>
                  <p class="text-xs text-[#5A6B65]">{{ pushHelperText() }}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  [attr.aria-checked]="pushEnabled()"
                  [disabled]="!pushSupported()"
                  (click)="togglePushReminders()"
                  class="relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  [class]="pushEnabled() ? 'bg-[#135D43]' : 'bg-[rgba(15,42,36,0.2)]'"
                >
                  <span
                    class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-1"
                    [class]="pushEnabled() ? 'translate-x-6' : 'translate-x-1'"
                  ></span>
                </button>
              </div>

              <!-- Appearance -->
              <div class="px-4 py-3.5 flex items-center justify-between gap-3">
                <span class="text-sm font-medium text-[#0F2A24]">{{ 'settings.appearance' | t }}</span>
                <select
                  [ngModel]="prefs.theme()"
                  (ngModelChange)="setTheme($event)"
                  aria-label="Appearance"
                  class="rounded-lg bg-transparent text-xs font-medium text-[#5A6B65] focus:outline-none cursor-pointer"
                >
                  <option value="system">{{ 'settings.system' | t }}</option>
                  <option value="light">{{ 'settings.light' | t }}</option>
                  <option value="dark">{{ 'settings.dark' | t }}</option>
                </select>
              </div>
            </div>
          </section>

          <!-- Account Group -->
          <section class="space-y-2">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-[#5A6B65] px-1">
              {{ 'settings.account' | t }}
            </p>
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] divide-y divide-[rgba(15,42,36,0.1)]">
              <a
                routerLink="/settings/change-password"
                class="px-4 py-3.5 flex items-center justify-between hover:bg-black/[0.02]"
              >
                <span class="text-sm font-medium text-[#0F2A24]">{{ 'settings.changePassword' | t }}</span>
                <svg class="text-[#5A6B65]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </a>

              <a
                routerLink="/people"
                class="px-4 py-3.5 flex items-center justify-between hover:bg-black/[0.02]"
              >
                <span class="text-sm font-medium text-[#0F2A24]">{{ 'settings.archivedPeople' | t }}</span>
                <svg class="text-[#5A6B65]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </a>

              <button
                type="button"
                (click)="confirmSignOutOpen.set(true)"
                class="w-full px-4 py-3.5 flex items-center text-left text-sm font-medium text-[#9B3B2E] hover:bg-[#FDF2F2] cursor-pointer"
              >
                {{ 'settings.signOut' | t }}
              </button>
            </div>
          </section>

          <p class="text-center text-[11px] text-[#5A6B65] pt-2">
            Hisab 1.0 · Your records are private
          </p>
        </div>

        <!-- Sign Out Confirmation -->
        @if (confirmSignOutOpen()) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-center justify-center px-6">
            <div class="w-full max-w-[340px] rounded-[24px] bg-[#F6F2EA] p-6 space-y-4">
              <h2 class="font-serif-display text-lg font-medium text-[#0F2A24]">Sign out?</h2>
              <p class="text-xs text-[#5A6B65]">
                Your session token will be cleared from this device.
              </p>
              <div class="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  (click)="confirmSignOutOpen.set(false)"
                  class="h-11 rounded-xl border border-[rgba(15,42,36,0.2)] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  (click)="signOut()"
                  class="h-11 rounded-xl bg-[#9B3B2E] text-xs font-semibold text-white cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Message Templates Editor Sheet -->
        @if (templatesOpen()) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-end sm:items-center justify-center">
            <div class="animate-fade-rise w-full sm:max-w-[400px] max-h-[85dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[#F6F2EA] p-6 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-xl font-medium text-[#0F2A24]">Message templates</h2>
                <button
                  type="button"
                  (click)="templatesOpen.set(false)"
                  class="min-w-[38px] min-h-[38px] rounded-full border border-[rgba(15,42,36,0.14)] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <select
                [ngModel]="editingKey()"
                (ngModelChange)="onSelectTemplate($event)"
                class="h-11 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-3 text-sm text-[#0F2A24]"
              >
                @for (opt of templateOptions; track opt.key) {
                  <option [value]="opt.key">{{ opt.label }}</option>
                }
              </select>

              <p class="text-[11px] text-[#5A6B65]">
                Placeholders: &#123;name&#125;, &#123;amount&#125;, &#123;dueDate&#125;, &#123;loanAmount&#125;
              </p>

              <div>
                <label class="block text-xs font-medium text-[#5A6B65] mb-1">Bangla (Banglish)</label>
                <textarea
                  rows="3"
                  [ngModel]="draftBn()"
                  (ngModelChange)="draftBn.set($event)"
                  class="w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] p-3 text-sm"
                ></textarea>
              </div>

              <div>
                <label class="block text-xs font-medium text-[#5A6B65] mb-1">English</label>
                <textarea
                  rows="3"
                  [ngModel]="draftEn()"
                  (ngModelChange)="draftEn.set($event)"
                  class="w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] p-3 text-sm"
                ></textarea>
              </div>

              <div class="rounded-[14px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-3 text-xs text-[#5A6B65]">
                <p class="font-semibold text-[#0F2A24] mb-1">Preview</p>
                <p>{{ previewText() }}</p>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  (click)="resetTemplate()"
                  class="h-12 rounded-[14px] border border-[rgba(15,42,36,0.2)] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                >
                  Reset default
                </button>
                <button
                  type="button"
                  (click)="saveTemplate()"
                  class="h-12 rounded-[14px] bg-[#B8924A] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                >
                  Save template
                </button>
              </div>
            </div>
          </div>
        }

        <app-bottom-nav active="settings" />
      </div>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly prefs = inject(PreferencesService);

  readonly showInstallHint = signal(false);
  readonly pushEnabled = signal(false);
  readonly pushSupported = signal(false);
  readonly pushBlocked = signal(false);
  readonly confirmSignOutOpen = signal(false);

  readonly templatesOpen = signal(false);
  readonly editingKey = signal<TemplateKey>('GIVEN_REMINDER');
  readonly draftBn = signal('');
  readonly draftEn = signal('');

  readonly templateOptions = (Object.keys(TEMPLATE_LABELS) as TemplateKey[]).map((key) => ({
    key,
    label: TEMPLATE_LABELS[key],
  }));

  readonly pushHelperText = computed(() => {
    if (this.pushBlocked()) return 'Notifications are blocked. Turn them on in iPhone Settings';
    if (!this.pushSupported()) return 'Install the app to turn this on';
    return 'Morning alert for due loans';
  });

  readonly previewText = computed(() =>
    this.draftBn()
      .replaceAll('{name}', 'Rahim Ahmed')
      .replaceAll('{amount}', '৳7,000')
      .replaceAll('{loanAmount}', '৳10,000')
      .replaceAll('{dueDate}', '20 Dec 2026'),
  );

  ngOnInit(): void {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true;
    const dismissed = localStorage.getItem(INSTALL_DISMISSED_KEY) === 'true';
    this.showInstallHint.set(!isStandalone && !dismissed);

    const hasNotification = 'Notification' in window && 'serviceWorker' in navigator;
    this.pushSupported.set(hasNotification && isStandalone);
    if (hasNotification && Notification.permission === 'denied') {
      this.pushBlocked.set(true);
    }
  }

  dismissInstallHint(): void {
    this.showInstallHint.set(false);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  }

  async togglePushReminders(): Promise<void> {
    if (!this.pushSupported()) return;
    if (this.pushEnabled()) {
      this.pushEnabled.set(false);
      return;
    }

    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      this.pushEnabled.set(true);
      this.pushBlocked.set(false);
    } else if (perm === 'denied') {
      this.pushBlocked.set(true);
    }
  }

  setTheme(theme: AppTheme): void {
    this.prefs.setTheme(theme);
  }

  resendVerification(email: string): void {
    this.auth.resendVerification(email).subscribe();
  }

  signOut(): void {
    this.confirmSignOutOpen.set(false);
    this.auth.logout().subscribe();
  }

  openTemplatesEditor(): void {
    this.loadTemplateDraft(this.editingKey());
    this.templatesOpen.set(true);
  }

  onSelectTemplate(key: TemplateKey): void {
    this.editingKey.set(key);
    this.loadTemplateDraft(key);
  }

  private loadTemplateDraft(key: TemplateKey): void {
    try {
      const raw = localStorage.getItem('loan.templates');
      const parsed = raw ? JSON.parse(raw) : {};
      this.draftBn.set(parsed?.[key]?.bn ?? DEFAULT_TEMPLATES[key].bn);
      this.draftEn.set(parsed?.[key]?.en ?? DEFAULT_TEMPLATES[key].en);
    } catch {
      this.draftBn.set(DEFAULT_TEMPLATES[key].bn);
      this.draftEn.set(DEFAULT_TEMPLATES[key].en);
    }
  }

  saveTemplate(): void {
    const key = this.editingKey();
    try {
      const raw = localStorage.getItem('loan.templates');
      const parsed = raw ? JSON.parse(raw) : {};
      parsed[key] = { bn: this.draftBn(), en: this.draftEn() };
      localStorage.setItem('loan.templates', JSON.stringify(parsed));
    } catch {
      // Ignore storage errors
    }
    this.templatesOpen.set(false);
  }

  resetTemplate(): void {
    const key = this.editingKey();
    this.draftBn.set(DEFAULT_TEMPLATES[key].bn);
    this.draftEn.set(DEFAULT_TEMPLATES[key].en);
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'H';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
