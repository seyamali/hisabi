import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LoansService } from '../../../core/api/loans.service';
import type { Loan, LoanStatus, LoanType } from '../../../core/api/models';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { BottomNavComponent } from '../../../shared/components/bottom-nav/bottom-nav.component';

@Component({
  selector: 'app-loan-list',
  standalone: true,
  imports: [RouterLink, BottomNavComponent, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-24 space-y-4">
          <!-- Header -->
          <header class="flex items-center justify-between">
            <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
              {{ 'loans.title' | t }}
            </h1>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="clearFilters()"
                class="min-h-[36px] px-3 rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] text-xs font-medium text-[#5A6B65] cursor-pointer"
              >
                Clear
              </button>
            }
          </header>

          <!-- Search -->
          <div class="relative">
            <svg
              class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A6B65]"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="search"
              [value]="search()"
              (input)="onSearch($any($event.target).value)"
              [placeholder]="'loans.searchPlaceholder' | t"
              class="h-12 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-10 pr-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/60 focus:outline-none focus:border-[#B8924A]"
            />
          </div>

          <!-- Segmented Type Tabs -->
          <div class="grid grid-cols-3 rounded-full bg-[#E8E0D0] p-1">
            <button
              type="button"
              (click)="setType(undefined)"
              [class]="tabClass(typeFilter() === undefined)"
            >
              {{ 'loans.all' | t }}
            </button>
            <button
              type="button"
              (click)="setType('GIVEN')"
              [class]="tabClass(typeFilter() === 'GIVEN')"
            >
              {{ 'loans.iGave' | t }}
            </button>
            <button
              type="button"
              (click)="setType('TAKEN')"
              [class]="tabClass(typeFilter() === 'TAKEN')"
            >
              {{ 'loans.iTook' | t }}
            </button>
          </div>

          <!-- Status & Overdue Chips -->
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              (click)="setStatus('ACTIVE')"
              [class]="chipClass(statusFilter() === 'ACTIVE')"
            >
              {{ 'loans.active' | t }}
            </button>
            <button
              type="button"
              (click)="setStatus('PARTIAL')"
              [class]="chipClass(statusFilter() === 'PARTIAL')"
            >
              {{ 'loans.partial' | t }}
            </button>
            <button
              type="button"
              (click)="setStatus('PAID')"
              [class]="chipClass(statusFilter() === 'PAID')"
            >
              {{ 'loans.paid' | t }}
            </button>
            <button
              type="button"
              (click)="toggleOverdue()"
              [class]="overdueChipClass(overdueOnly())"
            >
              <span>{{ 'loans.overdue' | t }}</span>
              @if (overdueCount() > 0) {
                <span class="ml-1 rounded-full bg-[#0F2A24]/10 px-1.5 py-0.5 text-[10px] font-bold">
                  {{ overdueCount() }}
                </span>
              }
            </button>
          </div>

          <!-- Summary Line -->
          @if (!loading() && loans().length > 0) {
            <p class="text-xs text-[#5A6B65] border-b border-[rgba(15,42,36,0.1)] pb-2.5">
              {{ summaryLine() }}
            </p>
          }

          @if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          }

          @if (loading()) {
            <div class="space-y-3">
              @for (item of [1, 2, 3, 4]; track item) {
                <div class="h-20 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
              }
            </div>
          } @else if (loans().length === 0) {
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] px-5 py-8 text-center space-y-3">
              @if (hasActiveFilters()) {
                <p class="text-sm font-medium text-[#0F2A24]">Nothing matches</p>
                <p class="text-xs text-[#5A6B65]">Try adjusting your search or filters.</p>
                <button
                  type="button"
                  (click)="clearFilters()"
                  class="text-xs font-semibold text-[#9A7432] underline cursor-pointer"
                >
                  Clear filters
                </button>
              } @else {
                <p class="text-sm font-medium text-[#0F2A24]">No loans yet</p>
                <p class="text-xs text-[#5A6B65]">Start tracking money you lent or borrowed.</p>
                <a
                  routerLink="/loans/new"
                  [queryParams]="{ type: 'GIVEN' }"
                  class="inline-flex h-11 px-5 items-center justify-center rounded-[14px] bg-[#B8924A] text-xs font-semibold text-[#0F2A24]"
                >
                  Give your first loan
                </a>
              }
            </div>
          } @else {
            <div class="divide-y divide-[rgba(15,42,36,0.1)]">
              @for (loan of loans(); track loan.id) {
                <a
                  [routerLink]="['/loans', loan.id]"
                  class="block py-3.5 space-y-2.5 hover:bg-black/[0.02] transition-colors"
                  [class.opacity-60]="loan.status === 'PAID'"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold"
                        [class]="avatarClass(loan)"
                      >
                        {{ initials(loan.person.name) }}
                      </div>
                      <div class="min-w-0">
                        <p class="text-[15px] font-medium text-[#0F2A24] truncate">
                          {{ loan.person.name }}
                        </p>
                        <p
                          class="text-xs"
                          [class]="loan.isOverdue ? 'text-[#9B3B2E] font-medium' : 'text-[#5A6B65]'"
                        >
                          {{ loan.type === 'GIVEN' ? 'I gave' : 'I took' }} · {{ subtitleDate(loan) }}
                        </p>
                      </div>
                    </div>

                    <div class="text-right shrink-0 space-y-1">
                      <p
                        class="text-[15px] font-semibold"
                        [class]="
                          loan.status === 'PAID'
                            ? 'text-[#5A6B65]'
                            : loan.type === 'GIVEN'
                              ? 'text-[#135D43]'
                              : 'text-[#9B3B2E]'
                        "
                      >
                        {{ formatMoney(loan.status === 'PAID' ? loan.amount : loan.outstanding) }}
                      </p>
                      <span
                        class="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                        [class]="statusBadgeClass(loan)"
                      >
                        {{ loan.isOverdue ? 'Overdue' : statusLabel(loan.status) }}
                      </span>
                    </div>
                  </div>

                  <!-- Thin brass progress bar -->
                  <div class="h-1 w-full rounded-full bg-[rgba(15,42,36,0.1)] overflow-hidden">
                    <div
                      class="h-full rounded-full bg-[#B8924A]"
                      [style.width.%]="progressPercent(loan)"
                    ></div>
                  </div>
                </a>
              }
            </div>

            @if (loans().length < total()) {
              <div class="pt-2 text-center">
                <button
                  type="button"
                  (click)="loadMore()"
                  [disabled]="loadingMore()"
                  class="min-h-[44px] px-6 rounded-full border border-[rgba(15,42,36,0.2)] bg-[#FAF7F1] text-xs font-semibold text-[#0F2A24] cursor-pointer disabled:opacity-50"
                >
                  {{ loadingMore() ? 'Loading...' : 'Load more' }}
                </button>
              </div>
            }
          }
        </div>

        <!-- Floating + Action Button -->
        <button
          type="button"
          (click)="addSheetOpen.set(true)"
          aria-label="New loan"
          class="fixed sm:absolute right-6 bottom-24 z-30 h-14 w-14 rounded-full bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.96] text-[#0F2A24] shadow-lg flex items-center justify-center cursor-pointer transition-all"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>

        <!-- Give / Take Loan Sheet -->
        @if (addSheetOpen()) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-end sm:items-center justify-center" (click)="addSheetOpen.set(false)">
            <div
              class="animate-fade-rise w-full sm:max-w-[400px] rounded-t-[28px] sm:rounded-[28px] bg-[#F6F2EA] p-6 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-3"
              (click)="$event.stopPropagation()"
            >
              <div class="flex justify-center pb-1">
                <span class="h-1 w-10 rounded-full bg-[#D6CEBE]"></span>
              </div>
              <h2 class="font-serif-display text-xl font-medium text-[#0F2A24]">Record a loan</h2>
              <div class="grid grid-cols-2 gap-3 pt-1">
                <a
                  routerLink="/loans/new"
                  [queryParams]="{ type: 'GIVEN' }"
                  class="h-14 rounded-[16px] bg-[#B8924A] text-[#0F2A24] font-semibold text-sm flex items-center justify-center"
                >
                  Give loan
                </a>
                <a
                  routerLink="/loans/new"
                  [queryParams]="{ type: 'TAKEN' }"
                  class="h-14 rounded-[16px] border border-[rgba(15,42,36,0.28)] bg-[#FAF7F1] text-[#0F2A24] font-semibold text-sm flex items-center justify-center"
                >
                  Take loan
                </a>
              </div>
            </div>
          </div>
        }

        <app-bottom-nav active="loans" />
      </div>
    </div>
  `,
})
export class LoanListComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly loansService = inject(LoansService);
  private readonly i18n = inject(I18nService);

  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly loans = signal<Loan[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly typeFilter = signal<LoanType | undefined>(undefined);
  readonly statusFilter = signal<LoanStatus | undefined>(undefined);
  readonly overdueOnly = signal(false);
  readonly search = signal('');
  readonly addSheetOpen = signal(false);

  readonly overdueCount = computed(() => this.loans().filter((l) => l.isOverdue).length);

  readonly hasActiveFilters = computed(
    () =>
      this.typeFilter() !== undefined ||
      this.statusFilter() !== undefined ||
      this.overdueOnly() ||
      this.search().trim().length > 0,
  );

  readonly summaryLine = computed(() => {
    const items = this.loans();
    const count = this.total();
    const label = `${count} ${count === 1 ? 'loan' : 'loans'}`;
    const type = this.typeFilter();

    if (type === 'GIVEN') {
      const toReceive = items.reduce((s, l) => s + l.outstanding, 0);
      return `${label} · ${this.i18n.formatTaka(toReceive)}`;
    }
    if (type === 'TAKEN') {
      const toPay = items.reduce((s, l) => s + l.outstanding, 0);
      return `${label} · ${this.i18n.formatTaka(toPay)}`;
    }
    const receivable = items
      .filter((l) => l.type === 'GIVEN')
      .reduce((s, l) => s + l.outstanding, 0);
    const payable = items
      .filter((l) => l.type === 'TAKEN')
      .reduce((s, l) => s + l.outstanding, 0);
    return `${label} · ${this.i18n.formatTaka(receivable - payable)}`;
  });

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('overdue') === 'true') {
      this.overdueOnly.set(true);
    }
    this.loadLoans(true);
  }

  loadLoans(reset = true): void {
    if (reset) {
      this.page.set(1);
      this.loading.set(true);
    } else {
      this.loadingMore.set(true);
    }
    this.errorMessage.set(null);

    this.loansService
      .list({
        ...(this.typeFilter() ? { type: this.typeFilter() } : {}),
        ...(this.statusFilter() ? { status: this.statusFilter() } : {}),
        ...(this.overdueOnly() ? { overdue: true } : {}),
        ...(this.search().trim() ? { search: this.search().trim() } : {}),
        page: this.page(),
        limit: 20,
      })
      .subscribe({
        next: (res) => {
          this.total.set(res.total);
          if (reset) {
            this.loans.set(res.items);
            this.loading.set(false);
          } else {
            this.loans.update((prev) => [...prev, ...res.items]);
            this.loadingMore.set(false);
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.loadingMore.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Could not load loans'));
        },
      });
  }

  loadMore(): void {
    this.page.update((p) => p + 1);
    this.loadLoans(false);
  }

  setType(type: LoanType | undefined): void {
    this.typeFilter.set(type);
    this.loadLoans(true);
  }

  setStatus(status: LoanStatus): void {
    this.statusFilter.set(this.statusFilter() === status ? undefined : status);
    this.loadLoans(true);
  }

  toggleOverdue(): void {
    this.overdueOnly.update((v) => !v);
    this.loadLoans(true);
  }

  onSearch(val: string): void {
    this.search.set(val);
    this.loadLoans(true);
  }

  clearFilters(): void {
    this.typeFilter.set(undefined);
    this.statusFilter.set(undefined);
    this.overdueOnly.set(false);
    this.search.set('');
    this.loadLoans(true);
  }

  tabClass(active: boolean): string {
    return active
      ? 'min-h-[36px] rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer transition-colors'
      : 'min-h-[36px] rounded-full text-xs font-medium text-[#5A6B65] cursor-pointer transition-colors';
  }

  chipClass(active: boolean): string {
    return active
      ? 'shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
      : 'shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-medium border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] text-[#5A6B65] cursor-pointer';
  }

  overdueChipClass(active: boolean): string {
    return active
      ? 'shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-semibold bg-[#9B3B2E] text-white flex items-center cursor-pointer'
      : 'shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-semibold bg-[#EFE3C8] text-[#5B4318] flex items-center cursor-pointer';
  }

  avatarClass(loan: Loan): string {
    if (loan.status === 'PAID') return 'bg-[#E8E0D0] text-[#5A6B65]';
    return loan.type === 'GIVEN' ? 'bg-[#E2EFE8] text-[#135D43]' : 'bg-[#F5E4E1] text-[#9B3B2E]';
  }

  statusLabel(status: LoanStatus): string {
    return status.charAt(0) + status.slice(1).toLowerCase();
  }

  statusBadgeClass(loan: Loan): string {
    if (loan.isOverdue) return 'bg-[#F5E4E1] text-[#9B3B2E]';
    if (loan.status === 'PAID') return 'bg-[#E2EFE8] text-[#135D43]';
    if (loan.status === 'PARTIAL') return 'bg-[#EFE3C8] text-[#6E4F1A]';
    if (loan.status === 'CANCELLED') return 'bg-slate-200 text-slate-600';
    return 'bg-[#E2EFE8] text-[#135D43]';
  }

  subtitleDate(loan: Loan): string {
    if (loan.status === 'PAID') return `Paid`;
    if (loan.isOverdue && loan.dueDate) {
      const days = Math.max(
        1,
        Math.floor((Date.now() - new Date(loan.dueDate).getTime()) / (1000 * 60 * 60 * 24)),
      );
      return `Overdue ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (loan.dueDate) return `Due ${this.formatShortDate(loan.dueDate)}`;
    return this.formatShortDate(loan.loanDate);
  }

  progressPercent(loan: Loan): number {
    if (loan.amount <= 0) return 0;
    return Math.min(100, Math.round((loan.repaidAmount / loan.amount) * 100));
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  formatShortDate(iso: string): string {
    return this.i18n.formatDate(iso, 'short');
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'H';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
