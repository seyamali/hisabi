import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../core/i18n/t.pipe';

export type NavTab = 'home' | 'loans' | 'people' | 'reports' | 'settings';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, TPipe],
  template: `
    <nav
      aria-label="Primary navigation"
      class="sticky bottom-0 z-20 border-t border-[rgba(15,42,36,0.1)] bg-[#FAF7F1]/95 backdrop-blur-sm px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+10px)]"
    >
      <div class="grid grid-cols-5">
        <a
          routerLink="/"
          class="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors"
          [class]="active() === 'home' ? 'font-semibold text-[#0F2A24]' : 'font-medium text-[#5A6B65]'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 10.5L12 3l9 7.5"/>
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>
          </svg>
          <span>{{ 'nav.home' | t }}</span>
          <span
            class="h-1 w-1 rounded-full"
            [class]="active() === 'home' ? 'bg-[#B8924A]' : 'bg-transparent'"
          ></span>
        </a>

        <a
          routerLink="/loans"
          class="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors"
          [class]="active() === 'loans' ? 'font-semibold text-[#0F2A24]' : 'font-medium text-[#5A6B65]'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
          <span>{{ 'nav.loans' | t }}</span>
          <span
            class="h-1 w-1 rounded-full"
            [class]="active() === 'loans' ? 'bg-[#B8924A]' : 'bg-transparent'"
          ></span>
        </a>

        <a
          routerLink="/people"
          class="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors"
          [class]="active() === 'people' ? 'font-semibold text-[#0F2A24]' : 'font-medium text-[#5A6B65]'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          <span>{{ 'nav.people' | t }}</span>
          <span
            class="h-1 w-1 rounded-full"
            [class]="active() === 'people' ? 'bg-[#B8924A]' : 'bg-transparent'"
          ></span>
        </a>

        <a
          routerLink="/reports"
          class="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors"
          [class]="active() === 'reports' ? 'font-semibold text-[#0F2A24]' : 'font-medium text-[#5A6B65]'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="20" x2="18" y2="10"/>
            <line x1="12" y1="20" x2="12" y2="4"/>
            <line x1="6" y1="20" x2="6" y2="14"/>
          </svg>
          <span>{{ 'nav.reports' | t }}</span>
          <span
            class="h-1 w-1 rounded-full"
            [class]="active() === 'reports' ? 'bg-[#B8924A]' : 'bg-transparent'"
          ></span>
        </a>

        <a
          routerLink="/settings"
          class="min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors"
          [class]="active() === 'settings' ? 'font-semibold text-[#0F2A24]' : 'font-medium text-[#5A6B65]'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
          <span>{{ 'nav.settings' | t }}</span>
          <span
            class="h-1 w-1 rounded-full"
            [class]="active() === 'settings' ? 'bg-[#B8924A]' : 'bg-transparent'"
          ></span>
        </a>
      </div>
    </nav>
  `,
})
export class BottomNavComponent {
  readonly active = input<NavTab>('home');
}
