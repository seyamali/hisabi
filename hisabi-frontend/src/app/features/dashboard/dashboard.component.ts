import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { DashboardService } from '../../core/api/dashboard.service';
import type { DashboardSummary, UpcomingItem } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, BottomNavComponent, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24]">
        <!-- Scrollable Content -->
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-6 space-y-5">
          <!-- Header -->
          <header class="flex items-start justify-between relative">
            <div>
              <p class="text-xs text-[#5A6B65]">{{ todayLabel() }}</p>
              <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] leading-tight text-[#0F2A24] mt-0.5">
                {{ 'dashboard.hello' | t:{ name: firstName() } }}
              </h1>
            </div>

            <div class="flex items-center gap-2.5">
              <button
                type="button"
                (click)="loadDashboard()"
                aria-label="Refresh dashboard"
                class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24] hover:border-[#B8924A] transition-colors cursor-pointer"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
              </button>

              <button
                type="button"
                (click)="toggleProfileMenu()"
                aria-label="Account menu"
                class="min-w-[40px] min-h-[40px] rounded-full bg-[#0F2A24] text-[#F6F2EA] text-xs font-semibold flex items-center justify-center cursor-pointer"
              >
                {{ initials() }}
              </button>
            </div>

            @if (profileMenuOpen()) {
              <div class="absolute right-0 top-12 z-30 w-52 rounded-[16px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] p-3 shadow-lg">
                <p class="text-xs font-semibold text-[#0F2A24] truncate">{{ auth.user()?.name }}</p>
                <p class="text-[11px] text-[#5A6B65] truncate mb-2.5">{{ auth.user()?.email }}</p>
                <button
                  type="button"
                  (click)="logout()"
                  class="w-full min-h-[40px] rounded-xl border border-[rgba(15,42,36,0.14)] text-xs font-semibold text-[#9B3B2E] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                >
                  Log out
                </button>
              </div>
            }
          </header>

          @if (errorMessage()) {
            <div class="rounded-[16px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] p-4 text-sm text-[#B43C3C] flex items-center justify-between gap-3">
              <span>{{ errorMessage() }}</span>
              <button
                type="button"
                (click)="loadDashboard()"
                class="shrink-0 min-h-[36px] px-3 rounded-xl bg-[#B43C3C] text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          }

          <!-- Net Position Ledger Card -->
          <section class="ledger-pattern rounded-[20px] px-5 py-5 text-[#F6F2EA] shadow-sm">
            <p class="text-xs text-[#F6F2EA]/75">{{ 'dashboard.netPosition' | t }}</p>
            @if (loading()) {
              <div class="mt-2 h-10 w-40 rounded-lg bg-[#F6F2EA]/15 animate-pulse"></div>
              <div class="mt-2 h-4 w-48 rounded bg-[#F6F2EA]/10 animate-pulse"></div>
            } @else {
              <p
                class="font-serif-display text-[36px] font-medium tracking-[-0.02em] leading-tight mt-1"
                [class]="(summary()?.netPosition ?? 0) < 0 ? 'text-[#E89B90]' : 'text-[#F6F2EA]'"
              >
                {{ formatMoney(summary()?.netPosition ?? 0) }}
              </p>
              <p class="mt-1 text-xs text-[#F6F2EA]/80">
                {{ netPositionSubtitle() }}
              </p>
            }
          </section>

          <!-- Receivable & Payable Cards -->
          <section class="grid grid-cols-2 gap-3">
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] p-4">
              <div class="flex items-start gap-2 text-xs text-[#5A6B65]">
                <svg class="shrink-0 mt-0.5 text-[#135D43]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="7" y1="17" x2="17" y2="7"/>
                  <polyline points="7 7 17 7 17 17"/>
                </svg>
                <span class="leading-tight">{{ 'dashboard.peopleOweMe' | t }}</span>
              </div>
              @if (loading()) {
                <div class="mt-3 h-7 w-24 rounded bg-[rgba(15,42,36,0.08)] animate-pulse"></div>
              } @else {
                <p class="mt-2.5 text-[22px] font-semibold tracking-tight text-[#135D43]">
                  {{ formatMoney(summary()?.receivable ?? 0) }}
                </p>
              }
            </div>

            <div class="rounded-[18px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] p-4">
              <div class="flex items-start gap-2 text-xs text-[#5A6B65]">
                <svg class="shrink-0 mt-0.5 text-[#9B3B2E]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="17" y1="7" x2="7" y2="17"/>
                  <polyline points="17 17 7 17 7 7"/>
                </svg>
                <span class="leading-tight">{{ 'dashboard.iOweOthers' | t }}</span>
              </div>
              @if (loading()) {
                <div class="mt-3 h-7 w-24 rounded bg-[rgba(15,42,36,0.08)] animate-pulse"></div>
              } @else {
                <p class="mt-2.5 text-[22px] font-semibold tracking-tight text-[#9B3B2E]">
                  {{ formatMoney(summary()?.payable ?? 0) }}
                </p>
              }
            </div>
          </section>

          <!-- Give Loan / Take Loan Action Buttons -->
          <section class="grid grid-cols-2 gap-3">
            <a
              routerLink="/loans/new"
              [queryParams]="{ type: 'GIVEN' }"
              class="h-[52px] rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] text-[#0F2A24] font-semibold text-[15px] flex items-center justify-center gap-2 transition-all"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              <span>{{ 'dashboard.giveLoan' | t }}</span>
            </a>

            <a
              routerLink="/loans/new"
              [queryParams]="{ type: 'TAKEN' }"
              class="h-[52px] rounded-[16px] border border-[rgba(15,42,36,0.3)] bg-[#FAF7F1] hover:bg-white active:scale-[0.98] text-[#0F2A24] font-semibold text-[15px] flex items-center justify-center gap-2 transition-all"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              <span>{{ 'dashboard.takeLoan' | t }}</span>
            </a>
          </section>

          <!-- Overdue Alert Strip -->
          @if (!loading() && (summary()?.overdueCount ?? 0) > 0) {
            <a
              routerLink="/loans"
              [queryParams]="{ overdue: 'true' }"
              class="min-h-[46px] rounded-[14px] bg-[#EFE3C8] px-4 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#5B4318] hover:bg-[#E8D8B5] transition-colors"
            >
              <span class="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>
                  {{ summary()?.overdueCount }}
                  {{ summary()?.overdueCount === 1 ? 'payment' : 'payments' }} overdue
                </span>
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </a>
          }

          <!-- Upcoming Section -->
          <section class="pt-1">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-serif-display text-[20px] font-medium text-[#0F2A24]">{{ 'dashboard.upcoming' | t }}</h2>
              <a routerLink="/loans" class="text-xs font-semibold text-[#9A7432] hover:text-[#B8924A]">
                {{ 'common.seeAll' | t }}
              </a>
            </div>

            @if (loading()) {
              <div class="space-y-3">
                @for (item of [1, 2]; track item) {
                  <div class="h-16 rounded-2xl bg-[rgba(15,42,36,0.05)] animate-pulse"></div>
                }
              </div>
            } @else if (upcoming().length === 0) {
              <div class="rounded-[18px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] px-5 py-6 text-center space-y-2">
                <p class="text-sm font-medium text-[#0F2A24]">{{ 'dashboard.noUpcoming' | t }}</p>
                <p class="text-xs text-[#5A6B65]">
                  {{ 'dashboard.noUpcomingHint' | t }}
                </p>
              </div>
            } @else {
              <div class="divide-y divide-[rgba(15,42,36,0.1)]">
                @for (item of upcoming(); track item.loanId) {
                  <a
                    [routerLink]="['/loans', item.loanId]"
                    class="py-3.5 flex items-center justify-between gap-3 hover:bg-black/[0.02] transition-colors"
                  >
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold"
                        [class]="
                          item.type === 'GIVEN'
                            ? 'bg-[#E2EFE8] text-[#135D43]'
                            : 'bg-[#F5E4E1] text-[#9B3B2E]'
                        "
                      >
                        {{ personInitials(item.person.name) }}
                      </div>
                      <div class="min-w-0">
                        <p class="text-[15px] font-medium text-[#0F2A24] truncate">
                          {{ item.person.name }}
                        </p>
                        <p class="text-xs text-[#5A6B65]">
                          Due {{ formatShortDate(item.dueDate) }} ·
                          {{ item.type === 'GIVEN' ? 'owes you' : 'you owe' }}
                        </p>
                      </div>
                    </div>

                    <div class="text-right shrink-0">
                      <p
                        class="text-[15px] font-semibold"
                        [class]="item.type === 'GIVEN' ? 'text-[#135D43]' : 'text-[#9B3B2E]'"
                      >
                        {{ formatMoney(item.outstanding) }}
                      </p>
                      @if (item.isOverdue) {
                        <span class="text-[11px] font-medium text-[#9B3B2E]">Overdue</span>
                      } @else if (item.type === 'GIVEN') {
                        <span class="text-[11px] font-medium text-[#9A7432]">Remind</span>
                      } @else {
                        <span class="text-[11px] text-[#5A6B65]">{{ daysLeftLabel(item.dueDate) }}</span>
                      }
                    </div>
                  </a>
                }
              </div>
            }
          </section>
        </div>

        <!-- Bottom Tab Bar -->
        <app-bottom-nav active="home" />
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly dashboardService = inject(DashboardService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly upcoming = signal<UpcomingItem[]>([]);
  readonly profileMenuOpen = signal(false);

  readonly todayLabel = computed(() => this.i18n.formatDate(new Date(), 'long'));

  readonly firstName = computed(() => {
    const full = this.auth.user()?.name ?? '';
    return full.trim().split(/\s+/)[0] || 'there';
  });

  readonly initials = computed(() => this.personInitials(this.auth.user()?.name ?? 'H'));

  readonly netPositionSubtitle = computed(() => {
    const net = this.summary()?.netPosition ?? 0;
    if (net > 0) return this.i18n.t('dashboard.owedMore');
    if (net < 0) return this.i18n.t('dashboard.oweMore');
    return this.i18n.t('dashboard.even');
  });

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      summary: this.dashboardService.getSummary(),
      upcoming: this.dashboardService.getUpcoming(14),
    }).subscribe({
      next: ({ summary, upcoming }) => {
        this.summary.set(summary);
        this.upcoming.set(upcoming);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Could not load dashboard'));
      },
    });
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen.update((v) => !v);
  }

  logout(): void {
    this.profileMenuOpen.set(false);
    this.auth.logout().subscribe();
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  personInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'H';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  formatShortDate(iso: string): string {
    return this.i18n.formatDate(iso, 'short');
  }

  daysLeftLabel(iso: string): string {
    const diffMs = new Date(iso).getTime() - Date.now();
    const days = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    if (days === 0) return 'Due today';
    if (days === 1) return '1 day left';
    return `${days} days left`;
  }
}
