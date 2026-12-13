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
import { InstallPromptService } from '../../core/pwa/install-prompt.service';
import { NotificationService } from '../../core/ui/notification.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';

const INSTALL_DISMISSED_KEY = 'hisab.installDismissed';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, BottomNavComponent, TPipe],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
})
export class SettingsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly prefs = inject(PreferencesService);
  readonly installPrompt = inject(InstallPromptService);
  private readonly notify = inject(NotificationService);

  readonly showInstallHint = signal(false);
  readonly pushEnabled = signal(false);
  readonly pushSupported = signal(false);
  readonly pushBlocked = signal(false);
  readonly confirmSignOutOpen = signal(false);

  readonly templatesOpen = signal(false);
  readonly editingKey = signal<TemplateKey>('AFTER_SAVE');
  readonly draftBn = signal('');
  readonly draftEn = signal('');

  readonly templateOptions = (Object.keys(TEMPLATE_LABELS) as TemplateKey[]).map((key) => ({
    key,
    label: TEMPLATE_LABELS[key],
  }));

  readonly pushHelperText = computed(() => {
    if (this.pushBlocked()) return 'Notifications are blocked. Turn them on in iPhone Settings';
    if (!this.pushSupported()) return 'Install the app to turn this on';
    return 'Morning alert for due balances';
  });

  readonly previewText = computed(() =>
    this.draftBn()
      .replaceAll('{name}', 'Rahim Ahmed')
      .replaceAll('{amount}', '৳7,000')
      .replaceAll('{balance}', '৳7,000')
      .replaceAll('{date}', '20 Dec 2026')
      .replaceAll('{note}', 'Monthly payment'),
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
    this.auth.getTemplates().subscribe({
      next: () => {
        this.loadTemplateDraft(this.editingKey());
        this.templatesOpen.set(true);
      },
      error: () => {
        this.loadTemplateDraft(this.editingKey());
        this.templatesOpen.set(true);
      },
    });
  }

  onSelectTemplate(key: TemplateKey): void {
    this.editingKey.set(key);
    this.loadTemplateDraft(key);
  }

  private loadTemplateDraft(key: TemplateKey): void {
    const saved = this.auth.templates();
    this.draftBn.set(saved?.[key]?.bn ?? DEFAULT_TEMPLATES[key].bn);
    this.draftEn.set(saved?.[key]?.en ?? DEFAULT_TEMPLATES[key].en);
  }

  saveTemplate(): void {
    const key = this.editingKey();
    const next = {
      ...this.auth.templates(),
      [key]: { bn: this.draftBn(), en: this.draftEn() },
    };
    this.auth.updateTemplates(next).subscribe({
      next: () => {
        this.templatesOpen.set(false);
        this.notify.success('Template saved');
      },
      error: () => {
        this.templatesOpen.set(false);
        this.notify.error('Could not save template');
      },
    });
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
