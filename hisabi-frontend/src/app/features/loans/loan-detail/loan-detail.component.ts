import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoansService } from '../../../core/api/loans.service';
import type { Loan, PaymentMethod, Repayment } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { buildSmsUrl, buildWhatsAppUrl } from '../../../core/utils/contact-links';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { type TemplateKey, type TemplateLang, renderTemplate } from '../../../core/utils/message-templates';
import { paisaToTaka, takaToPaisa } from '../../../core/utils/money';
import { isValidBdPhone } from '../../../core/utils/phone';

@Component({
  selector: 'app-loan-detail',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-10 space-y-5">
          <!-- Header -->
          <header class="flex items-center justify-between relative">
            <a
              routerLink="/loans"
              [attr.aria-label]="'loanDetail.backToLoans' | t"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>

            <h1 class="font-serif-display text-[19px] font-medium text-[#0F2A24]">
              {{ 'loanDetail.title' | t }}
            </h1>

            <button
              type="button"
              (click)="toggleMenu()"
              [attr.aria-label]="'loanDetail.actions' | t"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24] cursor-pointer"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <circle cx="12" cy="12" r="1"/>
                <circle cx="19" cy="12" r="1"/>
                <circle cx="5" cy="12" r="1"/>
              </svg>
            </button>

            @if (menuOpen()) {
              <div class="absolute right-0 top-12 z-30 w-44 rounded-[16px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] p-1.5 shadow-lg space-y-1">
                <a
                  [routerLink]="['/loans', loan()?.id, 'edit']"
                  class="block w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[#0F2A24] hover:bg-black/5"
                >
                  {{ 'loans.editLoan' | t }}
                </a>
                @if (canCancel()) {
                  <button
                    type="button"
                    (click)="cancelLoan()"
                    class="w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium text-[#9B3B2E] hover:bg-[#FDF2F2] cursor-pointer"
                  >
                    {{ 'loanDetail.cancelLoan' | t }}
                  </button>
                }
                <button
                  type="button"
                  (click)="deleteLoan()"
                  [disabled]="deletingLoan()"
                  class="w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium text-[#9B3B2E] hover:bg-[#FDF2F2] disabled:opacity-55 cursor-pointer"
                >
                  {{ deletingLoan() ? ('loanDetail.deleting' | t) : ('loanDetail.deleteLoan' | t) }}
                </button>
              </div>
            }
          </header>

          @if (loading()) {
            <div class="space-y-4">
              <div class="h-12 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
              <div class="h-36 rounded-2xl bg-[rgba(15,42,36,0.08)] animate-pulse"></div>
              <div class="h-48 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
            </div>
          } @else if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] p-4 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          } @else if (loan(); as l) {
            <!-- Person Row -->
            <div class="flex items-center justify-between gap-3">
              <a [routerLink]="['/people', l.person.id]" class="flex items-center gap-3 min-w-0">
                <div class="h-11 w-11 shrink-0 rounded-full bg-[#E2EFE8] text-[#135D43] text-xs font-semibold flex items-center justify-center">
                  {{ initials(l.person.name) }}
                </div>
                <div class="min-w-0">
                  <p class="text-[16px] font-semibold text-[#0F2A24] truncate">{{ l.person.name }}</p>
                  <p class="text-xs text-[#5A6B65]">
                    {{ l.person.phone }} · {{ (l.type === 'GIVEN' ? 'loans.iGave' : 'loans.iTook') | t }}
                  </p>
                </div>
              </a>

              <span
                class="shrink-0 rounded-full px-3 py-1 text-xs font-semibold"
                [class]="statusPillClass(l)"
              >
                {{ statusLabel(l) }}
              </span>
            </div>

            <!-- Remaining Ledger Card -->
            <section class="ledger-pattern rounded-[20px] px-5 py-5 text-[#F6F2EA] space-y-3">
              <p class="text-xs text-[#F6F2EA]/75">{{ 'loanDetail.remaining' | t }}</p>
              <p class="font-serif-display text-[36px] font-medium tracking-[-0.02em] leading-none">
                {{ formatMoney(l.outstanding) }}
              </p>

              <!-- Brass Progress Bar -->
              <div class="h-1.5 w-full rounded-full bg-[#F6F2EA]/15 overflow-hidden">
                <div
                  class="h-full rounded-full bg-[#B8924A] transition-all"
                  [style.width.%]="progressPercent(l)"
                ></div>
              </div>

              <div class="flex items-center justify-between text-xs text-[#F6F2EA]/80">
                <span>{{ 'loanDetail.repaid' | t }} {{ formatMoney(l.repaidAmount) }}</span>
                <span>{{ 'loanDetail.of' | t }} {{ formatMoney(l.amount) }}</span>
              </div>
            </section>

            <!-- Dates Grid -->
            <section class="grid grid-cols-2 gap-3">
              <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] px-4 py-3">
                <p class="text-[11px] text-[#5A6B65]">{{ (l.type === 'GIVEN' ? 'reports.statementGiven' : 'reports.statementTaken') | t }}</p>
                <p class="text-sm font-medium text-[#0F2A24] mt-0.5">{{ formatDate(l.loanDate) }}</p>
              </div>
              <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] px-4 py-3">
                <p class="text-[11px] text-[#5A6B65]">{{ 'loanDetail.due' | t }}</p>
                <p
                  class="text-sm font-medium mt-0.5"
                  [class]="l.isOverdue ? 'text-[#9B3B2E]' : 'text-[#0F2A24]'"
                >
                  {{ l.dueDate ? formatDate(l.dueDate) : ('loans.noDueDate' | t) }}
                </p>
              </div>
            </section>

            <!-- Send Reminder Card -->
            <section class="rounded-[20px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-[17px] font-medium text-[#0F2A24]">
                  {{ 'loanDetail.sendReminder' | t }}
                </h2>

                <!-- EN | বাং Pill -->
                <div class="inline-flex items-center rounded-full border border-[rgba(15,42,36,0.18)] bg-[#F6F2EA] p-0.5">
                  <button
                    type="button"
                    (click)="setTemplateLang('en')"
                    [class]="
                      templateLang() === 'en'
                        ? 'min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                        : 'min-h-[28px] px-2.5 rounded-full text-[11px] font-medium text-[#5A6B65] cursor-pointer'
                    "
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    (click)="setTemplateLang('bn')"
                    [class]="
                      templateLang() === 'bn'
                        ? 'min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                        : 'min-h-[28px] px-2.5 rounded-full text-[11px] font-medium text-[#5A6B65] cursor-pointer'
                    "
                  >
                    বাং
                  </button>
                </div>
              </div>

              <!-- Template Picker -->
              <div>
                <select
                  [ngModel]="selectedTemplate()"
                  (ngModelChange)="onTemplateChange($event)"
                  [attr.aria-label]="'loanDetail.reminderTemplate' | t"
                  class="h-8 rounded-full bg-[#EFE3C8] px-3 text-xs font-medium text-[#5B4318] focus:outline-none cursor-pointer"
                >
                  @for (opt of templateOptions(); track opt.key) {
                    <option [value]="opt.key">{{ opt.label }}</option>
                  }
                </select>
              </div>

              <textarea
                rows="4"
                [ngModel]="reminderMessage()"
                (ngModelChange)="reminderMessage.set($event)"
                [attr.aria-label]="'loanDetail.reminderMessage' | t"
                class="w-full rounded-[14px] border border-[rgba(15,42,36,0.14)] bg-[#F6F2EA] p-3.5 text-[14px] leading-relaxed text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
              ></textarea>

              @if (toastMessage()) {
                <p class="text-xs font-medium text-[#135D43]" aria-live="polite">
                  {{ toastMessage() }}
                </p>
              }

              <div class="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  [disabled]="!hasValidPhone()"
                  (click)="openSms()"
                  class="h-12 rounded-[14px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-50 text-[#0F2A24] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                  <span>{{ 'loanDetail.sms' | t }}</span>
                </button>

                <button
                  type="button"
                  [disabled]="!hasValidPhone()"
                  (click)="openWhatsApp()"
                  class="h-12 rounded-[14px] border border-[rgba(15,42,36,0.28)] bg-transparent hover:bg-black/[0.03] active:scale-[0.98] disabled:opacity-50 text-[#0F2A24] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  <span>{{ 'loanDetail.whatsApp' | t }}</span>
                </button>
              </div>

              <p class="text-[11px] text-[#5A6B65] leading-snug">
                {{ 'loanDetail.reminderHelp' | t }}
              </p>
            </section>

            <!-- Repayments Section -->
            <section class="space-y-3 pt-1">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-[18px] font-medium text-[#0F2A24]">
                  {{ 'loanDetail.repayments' | t }}
                </h2>
                @if (l.status !== 'PAID' && l.status !== 'CANCELLED') {
                  <button
                    type="button"
                    (click)="openRepaymentSheet()"
                    class="min-h-[36px] px-2 text-xs font-semibold text-[#9A7432] hover:text-[#B8924A] flex items-center gap-1 cursor-pointer"
                  >
                    <span>+ {{ 'common.add' | t }}</span>
                  </button>
                }
              </div>

              @if (repayments().length === 0) {
                <p class="rounded-[16px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] p-4 text-center text-xs text-[#5A6B65]">
                  {{ 'loanDetail.noRepayments' | t }}
                </p>
              } @else {
                <div class="divide-y divide-[rgba(15,42,36,0.1)]">
                  @for (rep of repayments(); track rep.id) {
                    <div class="py-3 flex items-center justify-between gap-3" [class.opacity-50]="rep.voided">
                      <div class="flex items-center gap-3 min-w-0">
                        <div class="h-9 w-9 shrink-0 rounded-full bg-[#E2EFE8] text-[#135D43] flex items-center justify-center">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        </div>
                        <div class="min-w-0">
                          <p class="text-sm font-medium text-[#0F2A24]" [class.line-through]="rep.voided">
                            {{ formatDate(rep.paymentDate) }}
                          </p>
                          <p class="text-xs text-[#5A6B65]">
                            {{ methodLabel(rep.paymentMethod) }}
                            @if (rep.note) {
                              · {{ rep.note }}
                            }
                            @if (rep.voided) {
                              · {{ 'loanDetail.voided' | t }}
                            }
                          </p>
                        </div>
                      </div>

                      <div class="text-right shrink-0 flex items-center gap-2">
                        <span
                          class="text-sm font-semibold"
                          [class]="rep.voided ? 'text-[#5A6B65] line-through' : 'text-[#135D43]'"
                        >
                          {{ formatMoney(rep.amount) }}
                        </span>
                        @if (!rep.voided && l.status !== 'CANCELLED') {
                          <button
                            type="button"
                            (click)="voidOne(rep.id)"
                            class="text-[11px] text-[#9B3B2E] underline cursor-pointer"
                          >
                            {{ 'loanDetail.void' | t }}
                          </button>
                        }
                        <button
                          type="button"
                          (click)="deleteRepayment(rep.id)"
                          [disabled]="deletingRepaymentId() === rep.id"
                          class="text-[11px] text-[#9B3B2E] underline disabled:opacity-55 cursor-pointer"
                        >
                          {{ deletingRepaymentId() === rep.id ? ('loanDetail.deleting' | t) : ('loanDetail.deleteRepayment' | t) }}
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>
          }
        </div>

        <!-- Add Repayment Bottom Sheet -->
        @if (repaymentSheetOpen() && loan(); as l) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-end sm:items-center justify-center">
            <div class="animate-fade-rise w-full sm:max-w-[400px] rounded-t-[28px] sm:rounded-[28px] bg-[#F6F2EA] px-6 pt-3 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-4">
              <!-- Drag Handle -->
              <div class="flex justify-center">
                <span class="h-1 w-10 rounded-full bg-[#D6CEBE]"></span>
              </div>

              <!-- Sheet Header -->
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h2 class="font-serif-display text-[22px] font-medium text-[#0F2A24] leading-tight">
                    {{ 'loanDetail.addRepayment' | t }}
                  </h2>
                  <p class="text-xs text-[#5A6B65] mt-0.5">
                    {{ l.person.name }} · {{ formatMoney(l.outstanding) }} {{ 'loanDetail.remaining' | t }}
                  </p>
                </div>
                <button
                  type="button"
                  (click)="repaymentSheetOpen.set(false)"
                  [attr.aria-label]="'common.close' | t"
                  class="min-w-[38px] min-h-[38px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              @if (repaymentError()) {
                <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#B43C3C]">
                  {{ repaymentError() }}
                </div>
              }

              <form [formGroup]="repaymentForm" (ngSubmit)="submitRepayment()" class="space-y-4" novalidate>
                <!-- Amount + Pay full pill -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <label class="text-xs font-medium text-[#5A6B65]">
                      {{ (l.type === 'GIVEN' ? 'loanDetail.amountReceived' : 'loanDetail.amountRepaid') | t }}
                    </label>
                    <button
                      type="button"
                      (click)="fillFullAmount(l.outstanding)"
                      class="rounded-full border border-[rgba(184,146,74,0.55)] bg-[#FAF7F1] px-3 py-1 text-[11px] font-semibold text-[#9A7432] hover:bg-[#EFE3C8]/50 cursor-pointer"
                    >
                      {{ 'loanDetail.payFull' | t }} {{ formatMoney(l.outstanding) }}
                    </button>
                  </div>

                  <div class="flex items-center h-[62px] w-full rounded-[16px] border border-[#B8924A] bg-[#FAF7F1] px-4 focus-within:ring-2 focus-within:ring-[#B8924A]/35 transition-colors">
                    <span class="font-serif-display text-[26px] font-medium text-[#9A7432] mr-2.5 select-none">৳</span>
                    <input
                      type="number"
                      inputmode="decimal"
                      step="0.01"
                      formControlName="amountTaka"
                      class="w-full bg-transparent font-serif-display text-[28px] font-medium text-[#0F2A24] focus:outline-none"
                    />
                  </div>

                  @if (remainingAfterRepayment() < 0) {
                    <p class="mt-1.5 text-xs text-[#B43C3C]">
                      {{ 'loanDetail.moreThanRemaining' | t }} {{ formatMoney(l.outstanding) }}
                    </p>
                  } @else if (isFullRepayment()) {
                    <p class="mt-1.5 flex items-center gap-1.5 text-xs text-[#135D43] font-medium">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="4"/>
                        <polyline points="8 12 11 15 16 9"/>
                      </svg>
                      <span>{{ 'loanDetail.fullRepaymentNotice' | t }}</span>
                    </p>
                  } @else {
                    <p class="mt-1.5 flex items-center gap-1.5 text-xs text-[#135D43]">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="4"/>
                        <polyline points="8 12 11 15 16 9"/>
                      </svg>
                      <span>{{ 'loanDetail.remainingAfterThis' | t }}: {{ formatMoney(remainingAfterRepayment()) }}</span>
                    </p>
                  }
                </div>

                <!-- Date received -->
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                    {{ (l.type === 'GIVEN' ? 'loanDetail.dateReceived' : 'loanDetail.datePaid') | t }}
                  </label>
                  <input
                    type="date"
                    formControlName="paymentDate"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[15px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>

                <!-- How was it paid (Method Pills) -->
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-2">{{ 'loanDetail.howPaid' | t }}</label>
                  <div class="flex flex-wrap gap-2">
                    @for (m of paymentMethods(); track m.value) {
                      <button
                        type="button"
                        (click)="repaymentForm.controls.paymentMethod.setValue(m.value)"
                        [class]="
                          repaymentForm.controls.paymentMethod.value === m.value
                            ? 'min-h-[36px] px-4 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer transition-colors'
                            : 'min-h-[36px] px-4 rounded-full text-xs font-medium border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] text-[#5A6B65] cursor-pointer transition-colors'
                        "
                      >
                        {{ m.label }}
                      </button>
                    }
                  </div>
                </div>

                <!-- Note (optional) -->
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                    {{ 'loanForm.note' | t }} <span class="font-normal opacity-75">({{ 'common.optional' | t }})</span>
                  </label>
                  <input
                    type="text"
                    formControlName="note"
                    [placeholder]="'loanDetail.firstInstalment' | t"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>

                <!-- Receipt Placeholder -->
                <div class="h-[50px] rounded-[14px] border border-dashed border-[rgba(15,42,36,0.24)] bg-[#FAF7F1]/60 px-4 flex items-center justify-between text-xs text-[#5A6B65]">
                  <span class="flex items-center gap-2.5">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                      <circle cx="8.5" cy="8.5" r="1.5"/>
                      <polyline points="21 15 16 10 5 21"/>
                    </svg>
                    <span>{{ 'loanDetail.attachReceipt' | t }}</span>
                  </span>
                  <span class="rounded-full bg-[#E8E0D0] px-2 py-0.5 text-[10px] font-medium">{{ 'common.soon' | t }}</span>
                </div>

                <button
                  type="submit"
                  [disabled]="repaymentForm.invalid || savingRepayment() || remainingAfterRepayment() < 0"
                  class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] cursor-pointer transition-all"
                >
                  {{ (savingRepayment() ? 'loanDetail.saving' : 'loanDetail.saveRepayment') | t }}
                </button>
              </form>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class LoanDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly loansService = inject(LoansService);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly loan = signal<Loan | null>(null);
  readonly repayments = signal<Repayment[]>([]);
  readonly menuOpen = signal(false);

  readonly templateLang = signal<TemplateLang>('bn');
  readonly selectedTemplate = signal<TemplateKey>('GIVEN_REMINDER');
  readonly reminderMessage = signal('');
  readonly toastMessage = signal<string | null>(null);

  readonly repaymentSheetOpen = signal(false);
  readonly savingRepayment = signal(false);
  readonly repaymentError = signal<string | null>(null);
  readonly deletingLoan = signal(false);
  readonly deletingRepaymentId = signal<string | null>(null);

  readonly templateOptions = computed(() =>
    ([
      'GIVEN_REMINDER',
      'GIVEN_OVERDUE',
      'GIVEN_PARTIAL',
      'GIVEN_RECEIVED',
      'TAKEN_REMINDER',
      'TAKEN_REMINDER_NO_DUE',
      'TAKEN_PARTIAL',
      'TAKEN_PAID',
    ] as TemplateKey[]).map((key) => ({
      key,
      label: this.i18n.t(`reminderTemplateLabels.${key}`),
    })),
  );

  readonly paymentMethods = computed<{ value: PaymentMethod; label: string }[]>(() => [
    { value: 'CASH', label: this.i18n.t('reports.methodCash') },
    { value: 'BANK', label: this.i18n.t('reports.methodBank') },
    { value: 'BKASH', label: this.i18n.t('reports.methodBkash') },
    { value: 'NAGAD', label: this.i18n.t('reports.methodNagad') },
    { value: 'OTHER', label: this.i18n.t('reports.methodOther') },
  ]);

  readonly canCancel = computed(() => {
    const l = this.loan();
    if (!l || l.status === 'CANCELLED') return false;
    return !this.repayments().some((r) => !r.voided);
  });

  readonly repaymentForm = this.fb.nonNullable.group({
    amountTaka: ['', [Validators.required, Validators.min(1)]],
    paymentDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    paymentMethod: ['CASH' as PaymentMethod, [Validators.required]],
    note: [''],
  });

  ngOnInit(): void {
    this.auth.getTemplates().subscribe({
      next: () => this.refreshTemplateMessage(),
      error: () => { },
    });
    this.loadDetail();
  }

  loadDetail(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigate(['/loans']);
      return;
    }

    this.loading.set(true);
    this.loansService.getDetail(id).subscribe({
      next: ({ loan, repayments }) => {
        this.loan.set(loan);
        this.repayments.set(repayments);
        this.loading.set(false);
        this.pickDefaultTemplate(loan);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('loanDetail.loadFailed')));
      },
    });
  }

  private pickDefaultTemplate(loan: Loan): void {
    let key: TemplateKey = 'GIVEN_REMINDER';
    if (loan.type === 'GIVEN') {
      if (loan.status === 'PAID') key = 'GIVEN_RECEIVED';
      else if (loan.isOverdue) key = 'GIVEN_OVERDUE';
      else if (loan.status === 'PARTIAL') key = 'GIVEN_PARTIAL';
      else key = 'GIVEN_REMINDER';
    } else {
      if (loan.status === 'PAID') key = 'TAKEN_PAID';
      else if (loan.status === 'PARTIAL') key = 'TAKEN_PARTIAL';
      else key = loan.dueDate ? 'TAKEN_REMINDER' : 'TAKEN_REMINDER_NO_DUE';
    }
    this.selectedTemplate.set(key);
    this.refreshTemplateMessage();
  }

  setTemplateLang(lang: TemplateLang): void {
    this.templateLang.set(lang);
    this.refreshTemplateMessage();
  }

  onTemplateChange(key: TemplateKey): void {
    this.selectedTemplate.set(key);
    this.refreshTemplateMessage();
  }

  private refreshTemplateMessage(): void {
    const l = this.loan();
    if (!l) return;
    const latestRepayment = this.repayments().find((r) => !r.voided);
    this.reminderMessage.set(
      renderTemplate(
        this.selectedTemplate(),
        this.templateLang(),
        {
          name: l.person.name,
          outstandingPaisa: l.outstanding,
          loanAmountPaisa: l.amount,
          repaidAmountPaisa: l.repaidAmount,
          ...(latestRepayment ? { lastPaymentPaisa: latestRepayment.amount } : {}),
          ...(l.dueDate ? { dueDate: l.dueDate } : {}),
        },
        this.auth.templates(),
      ),
    );
  }

  hasValidPhone(): boolean {
    const phone = this.loan()?.person.phone;
    return !!phone && isValidBdPhone(phone);
  }

  async openSms(): Promise<void> {
    const l = this.loan();
    if (!l || !this.hasValidPhone()) return;
    try {
      await navigator.clipboard.writeText(this.reminderMessage());
      this.toastMessage.set(this.i18n.t('loanDetail.messageCopied'));
    } catch {
      // Clipboard may be unavailable; continue opening SMS app.
    }
    window.location.href = buildSmsUrl(l.person.phone, this.reminderMessage());
  }

  openWhatsApp(): void {
    const l = this.loan();
    if (!l || !this.hasValidPhone()) return;
    window.open(buildWhatsAppUrl(l.person.phone, this.reminderMessage()), '_blank');
  }

  openRepaymentSheet(): void {
    const l = this.loan();
    if (!l) return;
    this.repaymentError.set(null);
    this.repaymentForm.reset({
      amountTaka: String(paisaToTaka(l.outstanding)),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'CASH',
      note: '',
    });
    this.repaymentSheetOpen.set(true);
  }

  fillFullAmount(outstandingPaisa: number): void {
    this.repaymentForm.controls.amountTaka.setValue(String(paisaToTaka(outstandingPaisa)));
  }

  remainingAfterRepayment(): number {
    const l = this.loan();
    if (!l) return 0;
    const entered = Number(this.repaymentForm.controls.amountTaka.value) || 0;
    return l.outstanding - takaToPaisa(entered);
  }

  isFullRepayment(): boolean {
    const entered = Number(this.repaymentForm.controls.amountTaka.value) || 0;
    return entered > 0 && this.remainingAfterRepayment() === 0;
  }

  submitRepayment(): void {
    const l = this.loan();
    if (!l || this.repaymentForm.invalid || this.savingRepayment()) return;

    if (!navigator.onLine) {
      this.repaymentError.set(this.i18n.t('loanDetail.offline'));
      return;
    }

    this.savingRepayment.set(true);
    this.repaymentError.set(null);
    const raw = this.repaymentForm.getRawValue();

    this.loansService
      .addRepayment(l.id, {
        amount: takaToPaisa(Number(raw.amountTaka)),
        paymentDate: raw.paymentDate,
        paymentMethod: raw.paymentMethod,
        ...(raw.note.trim() ? { note: raw.note.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.savingRepayment.set(false);
          this.repaymentSheetOpen.set(false);
          this.toastMessage.set(this.i18n.t('loanDetail.repaymentSaved'));
          setTimeout(() => this.toastMessage.set(null), 3000);
          this.loadDetail();
        },
        error: (err) => {
          this.savingRepayment.set(false);
          this.repaymentError.set(
            extractApiErrorMessage(err, this.i18n.t('loanDetail.addRepaymentFailed')),
          );
        },
      });
  }

  voidOne(repaymentId: string): void {
    this.loansService.voidRepayment(repaymentId).subscribe({
      next: () => this.loadDetail(),
      error: (err) =>
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('loanDetail.voidFailed'))),
    });
  }

  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  cancelLoan(): void {
    const l = this.loan();
    if (!l) return;
    this.menuOpen.set(false);
    this.loansService.cancel(l.id).subscribe({
      next: () => this.loadDetail(),
      error: (err) =>
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('loanDetail.cancelFailed'))),
    });
  }

  deleteLoan(): void {
    const loan = this.loan();
    if (!loan || this.deletingLoan()) return;
    if (!window.confirm(this.i18n.t('loanDetail.deleteLoanConfirm'))) return;

    this.deletingLoan.set(true);
    this.errorMessage.set(null);
    this.loansService.deleteLoan(loan.id).subscribe({
      next: () => void this.router.navigate(['/loans']),
      error: (err) => {
        this.deletingLoan.set(false);
        this.errorMessage.set(
          extractApiErrorMessage(err, this.i18n.t('loanDetail.deleteLoanFailed')),
        );
      },
    });
  }

  deleteRepayment(repaymentId: string): void {
    if (this.deletingRepaymentId()) return;
    if (!window.confirm(this.i18n.t('loanDetail.deleteRepaymentConfirm'))) return;

    this.deletingRepaymentId.set(repaymentId);
    this.errorMessage.set(null);
    this.loansService.deleteRepayment(repaymentId).subscribe({
      next: () => {
        this.deletingRepaymentId.set(null);
        this.loadDetail();
      },
      error: (err) => {
        this.deletingRepaymentId.set(null);
        this.errorMessage.set(
          extractApiErrorMessage(err, this.i18n.t('loanDetail.deleteRepaymentFailed')),
        );
      },
    });
  }

  statusLabel(l: Loan): string {
    return this.i18n.t(l.isOverdue ? 'loans.overdue' : `loans.${l.status.toLowerCase()}`);
  }

  statusPillClass(l: Loan): string {
    if (l.isOverdue) return 'bg-[#F5E4E1] text-[#9B3B2E]';
    if (l.status === 'PAID') return 'bg-[#E2EFE8] text-[#135D43]';
    if (l.status === 'PARTIAL') return 'bg-[#EFE3C8] text-[#6E4F1A]';
    return 'bg-[#E8E0D0] text-[#0F2A24]';
  }

  progressPercent(l: Loan): number {
    if (l.amount <= 0) return 0;
    return Math.min(100, Math.round((l.repaidAmount / l.amount) * 100));
  }

  methodLabel(method: PaymentMethod): string {
    const keys: Record<PaymentMethod, string> = {
      CASH: 'reports.methodCash',
      BANK: 'reports.methodBank',
      BKASH: 'reports.methodBkash',
      NAGAD: 'reports.methodNagad',
      OTHER: 'reports.methodOther',
    };
    return this.i18n.t(keys[method]);
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  formatDate(iso: string): string {
    return this.i18n.formatDate(iso, 'long');
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'H';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
