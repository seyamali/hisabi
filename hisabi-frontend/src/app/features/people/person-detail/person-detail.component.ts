import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LoansService } from '../../../core/api/loans.service';
import type { Loan, Person } from '../../../core/api/models';
import { PeopleService } from '../../../core/api/people.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { buildSmsUrl, buildWhatsAppUrl } from '../../../core/utils/contact-links';
import { bdPhoneValidator } from '../../../core/utils/phone';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';

@Component({
  selector: 'app-person-detail',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-6">
          <!-- Header -->
          <header class="flex items-center justify-between">
            <a
              routerLink="/people"
              [attr.aria-label]="'people.backToPeople' | t"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>

            <button
              type="button"
              (click)="openEditSheet()"
              [attr.aria-label]="'people.editPerson' | t"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24] cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"/>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
              </svg>
            </button>
          </header>

          @if (loading()) {
            <div class="h-32 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
          } @else if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] p-4 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          } @else if (person(); as p) {
            <!-- Centered Identity & Round Actions -->
            <section class="text-center space-y-4">
              <div class="mx-auto h-16 w-16 rounded-full bg-[#E2EFE8] text-[#135D43] text-lg font-semibold flex items-center justify-center">
                {{ initials(p.name) }}
              </div>
              <div>
                <h1 class="font-serif-display text-[26px] font-medium text-[#0F2A24] leading-tight">
                  {{ p.name }}
                </h1>
                <p class="text-sm text-[#5A6B65] mt-0.5">{{ p.phone }}</p>
              </div>

              <!-- Round Call, SMS (brass), WhatsApp Buttons -->
              <div class="flex items-center justify-center gap-6 pt-1">
                <a
                  [href]="'tel:' + p.phone"
                  class="flex flex-col items-center gap-1.5 text-xs font-medium text-[#5A6B65]"
                >
                  <span class="h-12 w-12 rounded-full border border-[rgba(15,42,36,0.22)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                  </span>
                  <span>{{ 'people.call' | t }}</span>
                </a>

                <button
                  type="button"
                  (click)="openSms(p)"
                  class="flex flex-col items-center gap-1.5 text-xs font-medium text-[#0F2A24] cursor-pointer"
                >
                  <span class="h-12 w-12 rounded-full bg-[#B8924A] hover:bg-[#A47F3B] flex items-center justify-center text-[#0F2A24]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                  </span>
                  <span>SMS</span>
                </button>

                <button
                  type="button"
                  (click)="openWhatsApp(p)"
                  class="flex flex-col items-center gap-1.5 text-xs font-medium text-[#5A6B65] cursor-pointer"
                >
                  <span class="h-12 w-12 rounded-full border border-[rgba(15,42,36,0.22)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="9"/>
                      <path d="M8 12h8"/>
                      <path d="M12 8v8"/>
                    </svg>
                  </span>
                  <span>WhatsApp</span>
                </button>
              </div>
            </section>

            <!-- Owes you / You owe Tiles -->
            <section class="grid grid-cols-2 gap-3">
              <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
                <p class="text-xs text-[#5A6B65]">{{ 'people.owesYou' | t }}</p>
                <p class="mt-1.5 text-[22px] font-semibold text-[#135D43]">
                  {{ formatMoney(totalReceivable()) }}
                </p>
              </div>
              <div class="rounded-[16px] border border-[rgba(15,42,36,0.12)] bg-[#FAF7F1] p-4">
                <p class="text-xs text-[#5A6B65]">{{ 'people.youOwe' | t }}</p>
                <p
                  class="mt-1.5 text-[22px] font-semibold"
                  [class]="totalPayable() > 0 ? 'text-[#9B3B2E]' : 'text-[#5A6B65]'"
                >
                  {{ formatMoney(totalPayable()) }}
                </p>
              </div>
            </section>

            <!-- Loans with this person -->
            <section class="space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-[19px] font-medium text-[#0F2A24]">
                  {{ 'people.loansWith' | t:{ name: firstName() } }}
                </h2>
                <a
                  routerLink="/loans/new"
                  [queryParams]="{ personId: p.id }"
                  class="text-xs font-semibold text-[#9A7432] hover:text-[#B8924A]"
                >
                  + {{ 'common.new' | t }}
                </a>
              </div>

              @if (loans().length === 0) {
                <p class="text-xs text-[#5A6B65] rounded-[16px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] p-4 text-center">
                  {{ 'people.noLoansWith' | t:{ name: p.name } }}
                </p>
              } @else {
                <div class="divide-y divide-[rgba(15,42,36,0.1)]">
                  @for (loan of loans(); track loan.id) {
                    <a
                      [routerLink]="['/loans', loan.id]"
                      class="py-3 flex items-center justify-between gap-3 hover:bg-black/[0.02]"
                    >
                      <div class="min-w-0">
                        <p class="text-[15px] font-medium text-[#0F2A24] truncate">
                          {{ loan.description || (loan.type === 'GIVEN' ? ('people.loanGiven' | t) : ('people.loanTaken' | t)) }}
                        </p>
                        <p class="text-xs text-[#5A6B65]">
                          {{ (loan.type === 'GIVEN' ? 'people.iGave' : 'people.iTook') | t }} ·
                          {{ loan.dueDate ? ('people.dueDate' | t:{ date: formatShortDate(loan.dueDate) }) : ('people.noDueDate' | t) }}
                        </p>
                      </div>
                      <div class="text-right shrink-0 space-y-1">
                        <p
                          class="text-sm font-semibold"
                          [class]="loan.type === 'GIVEN' ? 'text-[#135D43]' : 'text-[#9B3B2E]'"
                        >
                          {{ formatMoney(loan.outstanding) }}
                        </p>
                        <span class="inline-block rounded-full bg-[#EFE3C8] px-2 py-0.5 text-[10px] font-semibold text-[#6E4F1A]">
                          {{ loanStatusLabel(loan.status) }}
                        </span>
                      </div>
                    </a>
                  }
                </div>
              }
            </section>

            <!-- Archive / Restore Action -->
            <div class="pt-4 text-center">
              <button
                type="button"
                (click)="confirmArchiveOpen.set(true)"
                class="min-h-[44px] px-4 text-xs font-medium text-[#9B3B2E] hover:underline cursor-pointer"
              >
                {{ (p.archived ? 'people.restoreThisPerson' : 'people.archiveThisPerson') | t }}
              </button>
            </div>
          }
        </div>

        <!-- Archive Confirmation Modal -->
        @if (confirmArchiveOpen() && person(); as p) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-center justify-center px-6">
            <div class="w-full max-w-[340px] rounded-[24px] bg-[#F6F2EA] p-6 space-y-4">
              <h2 class="font-serif-display text-lg font-medium text-[#0F2A24]">
                {{ (p.archived ? 'people.restoreConfirmTitle' : 'people.archiveConfirmTitle') | t:{ name: p.name } }}
              </h2>
              <p class="text-xs text-[#5A6B65] leading-relaxed">
                {{
                  (p.archived ? 'people.restoreConfirmBody' : 'people.archiveConfirmBody') | t
                }}
              </p>
              <div class="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  (click)="confirmArchiveOpen.set(false)"
                  class="h-11 rounded-xl border border-[rgba(15,42,36,0.2)] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                >
                  {{ 'common.cancel' | t }}
                </button>
                <button
                  type="button"
                  (click)="confirmToggleArchive()"
                  class="h-11 rounded-xl bg-[#9B3B2E] text-xs font-semibold text-white cursor-pointer"
                >
                  {{ (p.archived ? 'people.restore' : 'people.archive') | t }}
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Edit Person Sheet -->
        @if (editSheetOpen()) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-end sm:items-center justify-center">
            <div class="w-full sm:max-w-[400px] rounded-t-[28px] sm:rounded-[28px] bg-[#F6F2EA] p-6 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-xl font-medium text-[#0F2A24]">{{ 'people.editPerson' | t }}</h2>
                <button
                  type="button"
                  (click)="editSheetOpen.set(false)"
                  class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.14)] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form [formGroup]="editForm" (ngSubmit)="saveEdit()" class="space-y-3" novalidate>
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1">{{ 'people.nameLabel' | t }}</label>
                  <input
                    type="text"
                    formControlName="name"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px]"
                  />
                </div>
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1">{{ 'people.phoneLabel' | t }}</label>
                  <input
                    type="tel"
                    formControlName="phone"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px]"
                  />
                </div>
                <button
                  type="submit"
                  [disabled]="editForm.invalid || savingEdit()"
                  class="h-14 w-full rounded-[16px] bg-[#B8924A] text-[#0F2A24] font-semibold text-[15px] cursor-pointer disabled:opacity-50"
                >
                  {{ (savingEdit() ? 'common.saving' : 'people.saveChanges') | t }}
                </button>
              </form>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class PersonDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly peopleService = inject(PeopleService);
  private readonly loansService = inject(LoansService);
  private readonly i18n = inject(I18nService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly person = signal<Person | null>(null);
  readonly loans = signal<Loan[]>([]);
  readonly confirmArchiveOpen = signal(false);
  readonly editSheetOpen = signal(false);
  readonly savingEdit = signal(false);

  readonly editForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    phone: ['', [Validators.required, bdPhoneValidator]],
  });

  readonly firstName = computed(() => {
    const full = this.person()?.name ?? '';
    return full.trim().split(/\s+/)[0] || 'them';
  });

  readonly totalReceivable = computed(() =>
    this.loans()
      .filter((l) => l.type === 'GIVEN' && l.status !== 'CANCELLED')
      .reduce((sum, l) => sum + l.outstanding, 0),
  );

  readonly totalPayable = computed(() =>
    this.loans()
      .filter((l) => l.type === 'TAKEN' && l.status !== 'CANCELLED')
      .reduce((sum, l) => sum + l.outstanding, 0),
  );

  ngOnInit(): void {
    this.loadPerson();
  }

  loadPerson(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigate(['/people']);
      return;
    }

    this.loading.set(true);
    forkJoin({
      detail: this.peopleService.getById(id),
      loans: this.loansService.list({ personId: id, limit: 50 }),
    }).subscribe({
      next: ({ detail, loans }) => {
        this.person.set(detail.person);
        this.loans.set(loans.items);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('people.errorLoad')));
      },
    });
  }

  openSms(p: Person): void {
    window.location.href = buildSmsUrl(p.phone, `Assalamu Alaikum ${p.name}, `);
  }

  openWhatsApp(p: Person): void {
    window.open(buildWhatsAppUrl(p.phone, `Assalamu Alaikum ${p.name}, `), '_blank');
  }

  openEditSheet(): void {
    const p = this.person();
    if (!p) return;
    this.editForm.setValue({ name: p.name, phone: p.phone });
    this.editSheetOpen.set(true);
  }

  saveEdit(): void {
    const p = this.person();
    if (!p || this.editForm.invalid || this.savingEdit()) return;
    this.savingEdit.set(true);
    const { name, phone } = this.editForm.getRawValue();
    this.peopleService.update(p.id, { name: name.trim(), phone: phone.trim() }).subscribe({
      next: (updated) => {
        this.person.set(updated);
        this.savingEdit.set(false);
        this.editSheetOpen.set(false);
      },
      error: (err) => {
        this.savingEdit.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('people.errorUpdate')));
      },
    });
  }

  confirmToggleArchive(): void {
    const p = this.person();
    if (!p) return;
    this.confirmArchiveOpen.set(false);
    const req = p.archived ? this.peopleService.restore(p.id) : this.peopleService.archive(p.id);
    req.subscribe({
      next: () => void this.router.navigate(['/people']),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('people.errorAction'))),
    });
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  formatShortDate(iso: string): string {
    return this.i18n.formatDate(iso, 'short');
  }

  loanStatusLabel(status: Loan['status']): string {
    return this.i18n.t(`loans.${status.toLowerCase()}`);
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
