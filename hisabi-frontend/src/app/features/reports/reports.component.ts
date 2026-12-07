import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import type { Loan, LoanStatus, Person, Repayment } from '../../core/api/models';
import { LoansService } from '../../core/api/loans.service';
import { PeopleService } from '../../core/api/people.service';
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

interface PersonStatementEntry {
  loan: Loan;
  repayments: Repayment[];
}

interface PersonStatement {
  person: Person;
  entries: PersonStatementEntry[];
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
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24]">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-5">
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

          <section class="space-y-3">
            <h2 class="font-serif-display text-[18px] font-medium text-[#0F2A24]">
              {{ 'reports.personStatement' | t }}
            </h2>
            <select
              [value]="selectedPersonId()"
              (change)="onPersonSelected($any($event.target).value)"
              aria-label="Select a person"
              class="h-12 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-3 text-sm text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
            >
              <option value="">{{ 'reports.selectPerson' | t }}</option>
              @for (person of people(); track person.id) {
                <option [value]="person.id">{{ person.name }}{{ person.phone ? ' · ' + person.phone : '' }}</option>
              }
            </select>

            @if (personStatementError()) {
              <p class="rounded-[14px] bg-[#FDF2F2] px-4 py-3 text-xs text-[#B43C3C]" role="alert">
                {{ personStatementError() }}
              </p>
            }

            @if (personStatementLoading()) {
              <div class="h-24 rounded-[16px] bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
            } @else if (personStatement(); as statement) {
              <div id="person-statement-preview" class="rounded-[18px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4 space-y-4">
                <header class="border-b border-[rgba(15,42,36,0.12)] pb-3">
                  <h3 class="font-serif-display text-lg font-medium text-[#0F2A24]">{{ statement.person.name }}</h3>
                  @if (statement.person.phone) {
                    <p class="text-xs text-[#5A6B65]">{{ statement.person.phone }}</p>
                  }
                  <p class="mt-1 text-[10px] text-[#5A6B65]">
                    {{ 'reports.statementGenerated' | t }}: {{ statementGeneratedDate() }}
                  </p>
                </header>

                <div class="grid grid-cols-2 gap-2">
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementGivenTotal' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#0F2A24]">{{ formatMoney(statementTotals().given) }}</p>
                  </div>
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementTakenTotal' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#0F2A24]">{{ formatMoney(statementTotals().taken) }}</p>
                  </div>
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementReceived' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#135D43]">{{ formatMoney(statementTotals().received) }}</p>
                  </div>
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementRepaid' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#9B3B2E]">{{ formatMoney(statementTotals().repaid) }}</p>
                  </div>
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementReceivable' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#135D43]">{{ formatMoney(statementTotals().receivable) }}</p>
                  </div>
                  <div class="rounded-[12px] bg-[#F6F2EA] p-3">
                    <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementPayable' | t }}</p>
                    <p class="mt-1 text-sm font-semibold text-[#9B3B2E]">{{ formatMoney(statementTotals().payable) }}</p>
                  </div>
                </div>

                @if (statement.entries.length === 0) {
                  <p class="py-3 text-center text-xs text-[#5A6B65]">{{ 'reports.statementNoLoans' | t }}</p>
                } @else {
                  <div class="space-y-3">
                    @for (entry of statement.entries; track entry.loan.id) {
                      <article class="break-inside-avoid rounded-[14px] border border-[rgba(15,42,36,0.12)] bg-white p-3 space-y-3">
                        <div class="flex items-start justify-between gap-2">
                          <div class="min-w-0">
                            <p class="text-xs font-semibold text-[#0F2A24]">
                              {{ (entry.loan.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken') | t }}
                            </p>
                            @if (entry.loan.description) {
                              <p class="mt-0.5 truncate text-xs text-[#5A6B65]">{{ entry.loan.description }}</p>
                            }
                          </div>
                          <span class="shrink-0 rounded-full bg-[#E8E0D0] px-2 py-0.5 text-[10px] font-medium text-[#5A6B65]">
                            {{ loanStatusLabel(entry.loan.status) }}
                          </span>
                        </div>

                        <div class="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                          <div>
                            <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementLoanDate' | t }}</p>
                            <p class="font-medium text-[#0F2A24]">{{ formatShortDate(entry.loan.loanDate) }}</p>
                          </div>
                          <div>
                            <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementDueDate' | t }}</p>
                            <p class="font-medium text-[#0F2A24]">
                              {{ entry.loan.dueDate ? formatShortDate(entry.loan.dueDate) : ('loanForm.noDueDate' | t) }}
                            </p>
                          </div>
                          <div>
                            <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementAmount' | t }}</p>
                            <p class="font-medium text-[#0F2A24]">{{ formatMoney(entry.loan.amount) }}</p>
                          </div>
                          <div>
                            <p class="text-[10px] text-[#5A6B65]">{{ 'reports.statementOutstanding' | t }}</p>
                            <p class="font-semibold text-[#0F2A24]">{{ formatMoney(entry.loan.outstanding) }}</p>
                          </div>
                        </div>

                        <div class="border-t border-[rgba(15,42,36,0.1)] pt-2">
                          <p class="text-[10px] font-semibold text-[#5A6B65]">{{ 'reports.statementRepayments' | t }}</p>
                          @if (entry.repayments.length === 0) {
                            <p class="mt-1 text-[10px] text-[#5A6B65]">{{ 'reports.statementNoRepayments' | t }}</p>
                          } @else {
                            <div class="mt-1.5 space-y-1.5">
                              @for (repayment of entry.repayments; track repayment.id) {
                                <div class="flex items-start justify-between gap-2 text-[10px]">
                                  <div class="min-w-0">
                                    <p class="text-[#0F2A24]">{{ formatShortDate(repayment.paymentDate) }} · {{ paymentMethodLabel(repayment.paymentMethod) }}</p>
                                    @if (repayment.note) {
                                      <p class="truncate text-[#5A6B65]">{{ repayment.note }}</p>
                                    }
                                  </div>
                                  <span class="shrink-0 font-semibold text-[#135D43]">{{ formatMoney(repayment.amount) }}</span>
                                </div>
                              }
                            </div>
                          }
                        </div>
                      </article>
                    }
                  </div>
                }
              </div>

              <section id="person-statement-print" class="person-statement-document" aria-hidden="true">
                <header>
                  <h1>{{ 'reports.personStatement' | t }}</h1>
                  <h2>{{ statement.person.name }}</h2>
                  <p>
                    {{ 'reports.statementPhone' | t }}:
                    {{ statement.person.phone || '—' }}
                    <span class="statement-document-generated">
                      {{ 'reports.statementGenerated' | t }}: {{ statementGeneratedDate() }}
                    </span>
                  </p>
                </header>

                <table class="statement-document-summary">
                  <tbody>
                    <tr>
                      <th>{{ 'reports.statementGivenTotal' | t }}</th>
                      <td>{{ formatMoney(statementTotals().given) }}</td>
                      <th>{{ 'reports.statementTakenTotal' | t }}</th>
                      <td>{{ formatMoney(statementTotals().taken) }}</td>
                    </tr>
                    <tr>
                      <th>{{ 'reports.statementReceived' | t }}</th>
                      <td>{{ formatMoney(statementTotals().received) }}</td>
                      <th>{{ 'reports.statementRepaid' | t }}</th>
                      <td>{{ formatMoney(statementTotals().repaid) }}</td>
                    </tr>
                    <tr>
                      <th>{{ 'reports.statementReceivable' | t }}</th>
                      <td>{{ formatMoney(statementTotals().receivable) }}</td>
                      <th>{{ 'reports.statementPayable' | t }}</th>
                      <td>{{ formatMoney(statementTotals().payable) }}</td>
                    </tr>
                  </tbody>
                </table>

                <h3>{{ 'reports.statementLoanSummary' | t }}</h3>
                @if (statement.entries.length === 0) {
                  <p>{{ 'reports.statementNoLoans' | t }}</p>
                } @else {
                  <table>
                    <thead>
                      <tr>
                        <th>{{ 'reports.statementLoanDate' | t }}</th>
                        <th>{{ 'reports.statementType' | t }}</th>
                        <th>{{ 'reports.statementDueDate' | t }}</th>
                        <th>{{ 'reports.statementAmount' | t }}</th>
                        <th>{{ 'reports.statementRepaidAmount' | t }}</th>
                        <th>{{ 'reports.statementOutstanding' | t }}</th>
                        <th>{{ 'reports.statementStatus' | t }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (entry of statement.entries; track entry.loan.id) {
                        <tr>
                          <td>{{ formatShortDate(entry.loan.loanDate) }}</td>
                          <td>
                            {{ (entry.loan.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken') | t }}
                          </td>
                          <td>{{ entry.loan.dueDate ? formatShortDate(entry.loan.dueDate) : '—' }}</td>
                          <td>{{ formatMoney(entry.loan.amount) }}</td>
                          <td>{{ formatMoney(entry.loan.repaidAmount) }}</td>
                          <td>{{ formatMoney(entry.loan.outstanding) }}</td>
                          <td>{{ loanStatusLabel(entry.loan.status) }}</td>
                        </tr>
                        @if (entry.loan.description) {
                          <tr class="statement-document-note">
                            <td colspan="7">{{ entry.loan.description }}</td>
                          </tr>
                        }
                      }
                    </tbody>
                  </table>

                  <h3>{{ 'reports.statementRepayments' | t }}</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>{{ 'reports.statementLoanDate' | t }}</th>
                        <th>{{ 'reports.statementPaymentDate' | t }}</th>
                        <th>{{ 'reports.statementMethod' | t }}</th>
                        <th>{{ 'reports.statementNote' | t }}</th>
                        <th>{{ 'reports.statementPaymentAmount' | t }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (entry of statement.entries; track entry.loan.id) {
                        @for (repayment of entry.repayments; track repayment.id) {
                          <tr>
                            <td>
                              {{ formatShortDate(entry.loan.loanDate) }} ·
                              {{ (entry.loan.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken') | t }}
                            </td>
                            <td>{{ formatShortDate(repayment.paymentDate) }}</td>
                            <td>{{ paymentMethodLabel(repayment.paymentMethod) }}</td>
                            <td>{{ repayment.note || '—' }}</td>
                            <td>{{ formatMoney(repayment.amount) }}</td>
                          </tr>
                        }
                      }
                    </tbody>
                  </table>
                }
              </section>

              <div class="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  [disabled]="downloadingPersonPdf()"
                  (click)="downloadPersonStatementPdf()"
                  class="min-h-[46px] rounded-[14px] bg-[#0F2A24] text-xs font-semibold text-[#F6F2EA] disabled:opacity-55 cursor-pointer"
                >
                  {{ (downloadingPersonPdf() ? 'reports.downloadingPdf' : 'reports.savePdf') | t }}
                </button>
                <button
                  type="button"
                  (click)="printPersonStatement()"
                  class="min-h-[46px] rounded-[14px] border border-[rgba(15,42,36,0.24)] bg-[#FAF7F1] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                >
                  {{ 'reports.printPersonStatement' | t }}
                </button>
              </div>
            }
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
  private readonly peopleService = inject(PeopleService);
  private readonly loansService = inject(LoansService);

  private readonly now = new Date();
  readonly year = signal(this.now.getFullYear());
  readonly month = signal(this.now.getMonth() + 1);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<MonthlyReportResponse | null>(null);
  readonly people = signal<Person[]>([]);
  readonly selectedPersonId = signal('');
  readonly personStatement = signal<PersonStatement | null>(null);
  readonly personStatementLoading = signal(false);
  readonly personStatementError = signal<string | null>(null);
  readonly downloadingPersonPdf = signal(false);

  readonly statementTotals = computed(() => {
    const totals = { given: 0, taken: 0, received: 0, repaid: 0, receivable: 0, payable: 0 };
    for (const entry of this.personStatement()?.entries ?? []) {
      const { loan, repayments } = entry;
      if (loan.status === 'CANCELLED') continue;
      const paid = repayments.reduce((sum, repayment) => sum + repayment.amount, 0);
      if (loan.type === 'GIVEN') {
        totals.given += loan.amount;
        totals.received += paid;
        totals.receivable += loan.outstanding;
      } else {
        totals.taken += loan.amount;
        totals.repaid += paid;
        totals.payable += loan.outstanding;
      }
    }
    return totals;
  });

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
    this.loadPeople();
  }

  loadPeople(): void {
    forkJoin({
      active: this.peopleService.list('', false),
      archived: this.peopleService.list('', true),
    }).subscribe({
      next: ({ active, archived }) => {
        this.people.set(
          [...active, ...archived].sort((a, b) => a.name.localeCompare(b.name)),
        );
      },
      error: () => this.personStatementError.set(this.i18n.t('reports.personListFailed')),
    });
  }

  onPersonSelected(personId: string): void {
    this.selectedPersonId.set(personId);
    this.personStatement.set(null);
    this.personStatementError.set(null);
    if (personId) void this.loadPersonStatement(personId);
  }

  async loadPersonStatement(personId: string): Promise<void> {
    const person = this.people().find((item) => item.id === personId);
    if (!person) return;

    this.personStatementLoading.set(true);
    try {
      const loans: Loan[] = [];
      let total = 0;
      let page = 1;
      do {
        const result = await firstValueFrom(
          this.loansService.list({ personId, page, limit: 100 }),
        );
        loans.push(...result.items);
        total = result.total;
        page += 1;
        if (result.items.length === 0) break;
      } while (loans.length < total);

      const entries: PersonStatementEntry[] = [];
      for (let offset = 0; offset < loans.length; offset += 8) {
        const details = await Promise.all(
          loans.slice(offset, offset + 8).map((loan) =>
            firstValueFrom(this.loansService.getDetail(loan.id)),
          ),
        );
        entries.push(
          ...details.map(({ loan, repayments }) => ({
            loan,
            repayments: repayments.filter((repayment) => !repayment.voided),
          })),
        );
      }

      if (this.selectedPersonId() === personId) {
        entries.sort(
          (a, b) => new Date(b.loan.loanDate).getTime() - new Date(a.loan.loanDate).getTime(),
        );
        this.personStatement.set({ person, entries });
      }
    } catch {
      if (this.selectedPersonId() === personId) {
        this.personStatementError.set(this.i18n.t('reports.personStatementFailed'));
      }
    } finally {
      if (this.selectedPersonId() === personId) this.personStatementLoading.set(false);
    }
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

  statementGeneratedDate(): string {
    return this.i18n.formatDate(new Date());
  }

  loanStatusLabel(status: LoanStatus): string {
    return this.i18n.t(`loans.${status.toLowerCase()}`);
  }

  paymentMethodLabel(method: Repayment['paymentMethod']): string {
    const keys = {
      CASH: 'reports.methodCash',
      BANK: 'reports.methodBank',
      BKASH: 'reports.methodBkash',
      NAGAD: 'reports.methodNagad',
      OTHER: 'reports.methodOther',
    } as const;
    return this.i18n.t(keys[method]);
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

  printPersonStatement(): void {
    if (!this.personStatement()) return;
    const cleanup = () => document.body.classList.remove('print-person-statement-mode');
    document.body.classList.add('print-person-statement-mode');
    window.addEventListener('afterprint', cleanup, { once: true });
    requestAnimationFrame(() => window.print());
  }

  async downloadPersonStatementPdf(): Promise<void> {
    const statement = this.personStatement();
    if (!statement || this.downloadingPersonPdf()) return;

    this.downloadingPersonPdf.set(true);
    this.personStatementError.set(null);
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText =
      'position:fixed;left:-10000px;top:0;width:850px;height:1200px;border:0;';

    try {
      document.body.appendChild(frame);
      const frameDocument = frame.contentDocument;
      if (!frameDocument) throw new Error('Could not create a PDF document');

      frameDocument.open();
      frameDocument.write(
        '<!doctype html><html><head><meta charset="utf-8"><style>' +
          'html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Arial,"Noto Sans Bengali",sans-serif}' +
          'body{width:850px}#statement{box-sizing:border-box;width:850px;padding:40px;font-size:12px}' +
          'h1{font-size:22px;margin:0 0 12px}h2{font-size:16px;margin:0 0 6px}' +
          'h3{font-size:14px;margin:20px 0 8px}p{margin:5px 0}' +
          'table{width:100%;border-collapse:collapse;table-layout:fixed;margin:8px 0 16px}' +
          'th,td{border:1px solid #999;padding:6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}' +
          'th{background:#eee;font-weight:bold}.summary{font-size:11px}' +
          '</style></head><body></body></html>',
      );
      frameDocument.close();

      const root = frameDocument.createElement('main');
      root.id = 'statement';
      frameDocument.body.appendChild(root);

      const addText = (tag: 'h1' | 'h2' | 'h3' | 'p', text: string): HTMLElement => {
        const element = frameDocument.createElement(tag);
        element.textContent = text;
        root.appendChild(element);
        return element;
      };
      const addTable = (headers: string[], rows: string[][], summary = false): void => {
        const table = frameDocument.createElement('table');
        if (summary) table.className = 'summary';
        if (headers.length > 0) {
          const thead = table.createTHead();
          const headerRow = thead.insertRow();
          for (const label of headers) {
            const cell = frameDocument.createElement('th');
            cell.textContent = label;
            headerRow.appendChild(cell);
          }
        }
        const tbody = table.createTBody();
        for (const row of rows) {
          const tableRow = tbody.insertRow();
          for (const value of row) {
            const cell = tableRow.insertCell();
            cell.textContent = value;
          }
        }
        root.appendChild(table);
      };

      addText('h1', this.i18n.t('reports.personStatement'));
      addText('h2', statement.person.name);
      addText(
        'p',
        `${this.i18n.t('reports.statementPhone')}: ${statement.person.phone || '—'}  |  ` +
          `${this.i18n.t('reports.statementGenerated')}: ${this.statementGeneratedDate()}`,
      );
      const totals = this.statementTotals();
      addTable(
        [],
        [
          [
            this.i18n.t('reports.statementGivenTotal'),
            this.formatMoney(totals.given),
            this.i18n.t('reports.statementTakenTotal'),
            this.formatMoney(totals.taken),
          ],
          [
            this.i18n.t('reports.statementReceived'),
            this.formatMoney(totals.received),
            this.i18n.t('reports.statementRepaid'),
            this.formatMoney(totals.repaid),
          ],
          [
            this.i18n.t('reports.statementReceivable'),
            this.formatMoney(totals.receivable),
            this.i18n.t('reports.statementPayable'),
            this.formatMoney(totals.payable),
          ],
        ],
        true,
      );

      addText('h3', this.i18n.t('reports.statementLoanSummary'));
      if (statement.entries.length === 0) {
        addText('p', this.i18n.t('reports.statementNoLoans'));
      } else {
        addTable(
          [
            this.i18n.t('reports.statementLoanDate'),
            this.i18n.t('reports.statementType'),
            this.i18n.t('reports.statementDueDate'),
            this.i18n.t('reports.statementAmount'),
            this.i18n.t('reports.statementRepaidAmount'),
            this.i18n.t('reports.statementOutstanding'),
          ],
          statement.entries.map(({ loan }) => [
            this.formatShortDate(loan.loanDate),
            `${this.i18n.t(loan.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken')} · ${this.loanStatusLabel(loan.status)}${loan.description ? ` · ${loan.description}` : ''}`,
            loan.dueDate ? this.formatShortDate(loan.dueDate) : this.i18n.t('loanForm.noDueDate'),
            this.formatMoney(loan.amount),
            this.formatMoney(loan.repaidAmount),
            this.formatMoney(loan.outstanding),
          ]),
        );

        addText('h3', this.i18n.t('reports.statementRepayments'));
        const repayments = statement.entries.flatMap(({ loan, repayments: loanRepayments }) =>
          loanRepayments.map((repayment) => [
            `${this.formatShortDate(loan.loanDate)} · ${this.i18n.t(loan.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken')}`,
            this.formatShortDate(repayment.paymentDate),
            this.paymentMethodLabel(repayment.paymentMethod),
            repayment.note || '—',
            this.formatMoney(repayment.amount),
          ]),
        );
        if (repayments.length > 0) {
          addTable(
            [
              this.i18n.t('reports.statementLoanDate'),
              this.i18n.t('reports.statementPaymentDate'),
              this.i18n.t('reports.statementMethod'),
              this.i18n.t('reports.statementNote'),
              this.i18n.t('reports.statementPaymentAmount'),
            ],
            repayments,
          );
        } else {
          addText('p', this.i18n.t('reports.statementNoRepayments'));
        }
      }

      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const canvas = await html2canvas(root, {
        backgroundColor: '#ffffff',
        scale: 2,
        width: root.scrollWidth,
        height: root.scrollHeight,
      });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const margin = 12;
      const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
      const pageHeight = pdf.internal.pageSize.getHeight() - margin * 2;
      const pixelsPerMillimeter = canvas.width / pageWidth;
      const pageHeightPixels = Math.floor(pageHeight * pixelsPerMillimeter);
      const pageCanvas = frameDocument.createElement('canvas');
      const context = pageCanvas.getContext('2d');
      if (!context) throw new Error('Could not render a PDF page');
      pageCanvas.width = canvas.width;

      for (let sourceY = 0, page = 0; sourceY < canvas.height; page += 1) {
        const sliceHeight = Math.min(pageHeightPixels, canvas.height - sourceY);
        pageCanvas.height = sliceHeight;
        context.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
        context.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight,
        );
        if (page > 0) pdf.addPage();
        pdf.addImage(
          pageCanvas.toDataURL('image/png'),
          'PNG',
          margin,
          margin,
          pageWidth,
          sliceHeight / pixelsPerMillimeter,
        );
        sourceY += sliceHeight;
      }

      const filePerson = statement.person.name.trim().replace(/[^a-zA-Z0-9-]+/g, '-') || 'person';
      pdf.save(`hisab-${filePerson}-statement.pdf`);
    } catch (error) {
      console.error('Person statement PDF download failed', error);
      this.personStatementError.set(this.i18n.t('reports.pdfDownloadFailed'));
    } finally {
      frame.remove();
      this.downloadingPersonPdf.set(false);
    }
  }

}
