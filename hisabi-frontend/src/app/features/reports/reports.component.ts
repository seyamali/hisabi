import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { toBanglaDigits } from '../../core/i18n/digits';
import { BN_MONTHS } from '../../core/i18n/format';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';

interface MonthlyActivityItem {
  id: string;
  kind: 'LOAN_GIVEN' | 'LOAN_TAKEN' | 'REPAYMENT_IN' | 'REPAYMENT_OUT';
  personName: string;
  amount: number;
  date: string;
  method?: string;
}

interface MonthBar {
  year: number;
  month: number;
  lent: number;
  collected: number;
}

interface MonthlyReportResponse {
  year: number;
  month: number;
  lentOut: number;
  collected: number;
  borrowed: number;
  repaid: number;
  last6Months: MonthBar[];
  activity: MonthlyActivityItem[];
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const EN_SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BN_SHORT_MONTHS = ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্ট', 'অক্টো', 'নভে', 'ডিসে'];

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [BottomNavComponent, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] sm:min-h-[820px] flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24]">
        <div class="flex-1 px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-5">
          <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
            {{ 'reports.title' | t }}
          </h1>

          <!-- Month Picker -->
          <div class="h-12 rounded-[16px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] px-2 flex items-center justify-between">
            <button
              type="button"
              (click)="prevMonth()"
              aria-label="Previous month"
              class="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0F2A24] hover:bg-black/5 cursor-pointer"
            >
              ‹
            </button>
            <span class="font-serif-display text-[17px] font-medium text-[#0F2A24]">
              {{ monthLabel() }}
            </span>
            <button
              type="button"
              [disabled]="isCurrentMonth()"
              (click)="nextMonth()"
              aria-label="Next month"
              class="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0F2A24] hover:bg-black/5 disabled:opacity-30 cursor-pointer"
            >
              ›
            </button>
          </div>

          @if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          }

          <!-- 4 Summary Tiles -->
          <section class="grid grid-cols-2 gap-3">
            <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
              <p class="text-xs text-[#5A6B65]">{{ 'reports.lentOut' | t }}</p>
              <p class="mt-1.5 text-lg font-semibold text-[#0F2A24]">
                {{ formatMoney(report()?.lentOut ?? 0) }}
              </p>
            </div>
            <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
              <p class="text-xs text-[#5A6B65]">{{ 'reports.collected' | t }}</p>
              <p class="mt-1.5 text-lg font-semibold text-[#135D43]">
                {{ formatMoney(report()?.collected ?? 0) }}
              </p>
            </div>
            <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
              <p class="text-xs text-[#5A6B65]">{{ 'reports.borrowed' | t }}</p>
              <p class="mt-1.5 text-lg font-semibold text-[#0F2A24]">
                {{ formatMoney(report()?.borrowed ?? 0) }}
              </p>
            </div>
            <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
              <p class="text-xs text-[#5A6B65]">{{ 'reports.repaid' | t }}</p>
              <p class="mt-1.5 text-lg font-semibold text-[#9B3B2E]">
                {{ formatMoney(report()?.repaid ?? 0) }}
              </p>
            </div>
          </section>

          <!-- Last 6 Months Inline SVG Chart -->
          @if (report()?.last6Months; as bars) {
            <section class="rounded-[18px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="font-serif-display text-[16px] font-medium text-[#0F2A24]">
                  {{ 'reports.last6Months' | t }}
                </h2>
                <div class="flex items-center gap-3 text-[11px] text-[#5A6B65]">
                  <span class="inline-flex items-center gap-1">
                    <span class="h-2 w-2 rounded-sm bg-[#B8924A]"></span>
                    <span>{{ 'reports.lent' | t }}</span>
                  </span>
                  <span class="inline-flex items-center gap-1">
                    <span class="h-2 w-2 rounded-sm bg-[#2F6F52]"></span>
                    <span>{{ 'reports.collected' | t }}</span>
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-6 gap-2 items-end h-24 pt-2">
                @for (b of bars; track b.year + '-' + b.month) {
                  <div class="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div class="flex items-end gap-1 h-16">
                      <div
                        class="w-2.5 rounded-t bg-[#B8924A]"
                        [style.height.%]="barHeight(b.lent)"
                      ></div>
                      <div
                        class="w-2.5 rounded-t bg-[#2F6F52]"
                        [style.height.%]="barHeight(b.collected)"
                      ></div>
                    </div>
                    <span class="text-[10px] text-[#5A6B65]">{{ shortMonth(b.month) }}</span>
                  </div>
                }
              </div>
            </section>
          }

          <!-- Activity -->
          <section class="space-y-3">
            <h2 class="font-serif-display text-[18px] font-medium text-[#0F2A24]">
              {{ 'reports.activity' | t }}
            </h2>

            @if (loading()) {
              <div class="h-24 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
            } @else if ((report()?.activity?.length ?? 0) === 0) {
              <p class="rounded-[16px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] p-5 text-center text-xs text-[#5A6B65]">
                {{ 'reports.noActivity' | t:{ month: monthLabel() } }}
              </p>
            } @else {
              <div class="divide-y divide-[rgba(15,42,36,0.1)]">
                @for (item of report()?.activity ?? []; track item.id) {
                  <div class="py-3 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-sm font-medium text-[#0F2A24]">
                        {{ activityTitle(item) }}
                      </p>
                      <p class="text-xs text-[#5A6B65]">
                        {{ formatShortDate(item.date) }}
                        @if (item.method) {
                          · {{ item.method }}
                        }
                      </p>
                    </div>
                    <span
                      class="shrink-0 text-sm font-semibold"
                      [class]="item.kind === 'REPAYMENT_IN' ? 'text-[#135D43]' : 'text-[#0F2A24]'"
                    >
                      {{ formatMoney(item.amount) }}
                    </span>
                  </div>
                }
              </div>
            }
          </section>

          <!-- Export -->
          <section class="space-y-2.5">
            <h2 class="font-serif-display text-[17px] font-medium text-[#0F2A24]">
              {{ 'reports.exportMonth' | t }}
            </h2>
            <div class="grid grid-cols-2 gap-3">
              <button
                type="button"
                [disabled]="(report()?.activity?.length ?? 0) === 0"
                (click)="exportCsv()"
                class="min-h-[46px] rounded-[14px] border border-[rgba(15,42,36,0.24)] bg-[#FAF7F1] text-xs font-semibold text-[#0F2A24] disabled:opacity-45 cursor-pointer"
              >
                {{ 'reports.excel' | t }}
              </button>
              <button
                type="button"
                [disabled]="(report()?.activity?.length ?? 0) === 0"
                (click)="printPdf()"
                class="min-h-[46px] rounded-[14px] border border-[rgba(15,42,36,0.24)] bg-[#FAF7F1] text-xs font-semibold text-[#0F2A24] disabled:opacity-45 cursor-pointer"
              >
                {{ 'reports.pdf' | t }}
              </button>
            </div>
          </section>
        </div>

        <app-bottom-nav active="reports" />
      </div>
    </div>
  `,
})
export class ReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);

  private readonly now = new Date();
  readonly year = signal(this.now.getFullYear());
  readonly month = signal(this.now.getMonth() + 1);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<MonthlyReportResponse | null>(null);

  readonly isCurrentMonth = computed(
    () => this.year() === this.now.getFullYear() && this.month() === this.now.getMonth() + 1,
  );

  readonly monthLabel = computed(() => {
    const m = this.month() - 1;
    const y = this.year();
    if (this.i18n.lang() === 'bn') {
      return `${BN_MONTHS[m] ?? ''} ${toBanglaDigits(y)}`;
    }
    return `${EN_MONTHS[m] ?? ''} ${y}`;
  });

  readonly maxBarValue = computed(() => {
    const bars = this.report()?.last6Months ?? [];
    return Math.max(1, ...bars.flatMap((b) => [b.lent, b.collected]));
  });

  ngOnInit(): void {
    this.loadReport();
  }

  loadReport(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.http
      .get<MonthlyReportResponse>(`${environment.apiUrl}/reports/monthly`, {
        params: { year: String(this.year()), month: String(this.month()) },
      })
      .subscribe({
        next: (res) => {
          this.report.set(res);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Could not load report'));
        },
      });
  }

  prevMonth(): void {
    if (this.month() === 1) {
      this.month.set(12);
      this.year.update((y) => y - 1);
    } else {
      this.month.update((m) => m - 1);
    }
    this.loadReport();
  }

  nextMonth(): void {
    if (this.isCurrentMonth()) return;
    if (this.month() === 12) {
      this.month.set(1);
      this.year.update((y) => y + 1);
    } else {
      this.month.update((m) => m + 1);
    }
    this.loadReport();
  }

  barHeight(val: number): number {
    if (val <= 0) return 4;
    return Math.max(8, Math.round((val / this.maxBarValue()) * 100));
  }

  shortMonth(m: number): string {
    return this.i18n.lang() === 'bn' ? (BN_SHORT_MONTHS[m - 1] ?? '') : (EN_SHORT_MONTHS[m - 1] ?? '');
  }

  activityTitle(item: MonthlyActivityItem): string {
    if (item.kind === 'REPAYMENT_IN') return this.i18n.t('reports.paidLabel', { name: item.personName });
    if (item.kind === 'REPAYMENT_OUT') return this.i18n.t('reports.repaidLabel', { name: item.personName });
    if (item.kind === 'LOAN_GIVEN') return this.i18n.t('reports.loanToLabel', { name: item.personName });
    return this.i18n.t('reports.loanFromLabel', { name: item.personName });
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  formatShortDate(iso: string): string {
    return this.i18n.formatDate(iso, 'short');
  }

  exportCsv(): void {
    const items = this.report()?.activity ?? [];
    const header = 'Person,Type,Amount (BDT),Date,Method\n';
    const rows = items
      .map((i) => `"${i.personName}",${i.kind},${(i.amount / 100).toFixed(2)},${i.date.slice(0, 10)},${i.method ?? ''}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hisab-${this.year()}-${this.month()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  printPdf(): void {
    window.print();
  }
}
