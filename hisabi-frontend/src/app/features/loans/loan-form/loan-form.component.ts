import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoansService } from '../../../core/api/loans.service';
import type { LoanType, Person } from '../../../core/api/models';
import { PeopleService } from '../../../core/api/people.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { toAsciiDigits } from '../../../core/i18n/digits';
import { TPipe } from '../../../core/i18n/t.pipe';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { paisaToTaka, takaToPaisa } from '../../../core/utils/money';
import { parseVCardContacts, toBdPhoneInputValue, type PhoneContactEntry } from '../../../core/utils/phone-contact';
import { bdPhoneValidator, normalizeBdPhone } from '../../../core/utils/phone';

type DuePreset = '1w' | '2w' | '1m' | 'none' | 'custom';

@Component({
  selector: 'app-loan-form',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-8 space-y-5">
          <!-- Header -->
          <header class="flex items-center justify-between">
            <a
              [routerLink]="editId() ? ['/loans', editId()] : ['/loans']"
              aria-label="Back"
              class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] flex items-center justify-center text-[#0F2A24]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </a>
            <h1 class="font-serif-display text-[20px] font-medium text-[#0F2A24]">
              {{ (editId() ? 'loans.editLoan' : 'loans.newLoan') | t }}
            </h1>
            <div class="w-10"></div>
          </header>

          @if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <!-- Type Switch -->
            <div class="grid grid-cols-2 rounded-full bg-[#E8E0D0] p-1">
              <button
                type="button"
                [disabled]="hasRepayments()"
                (click)="setType('GIVEN')"
                [class]="
                  form.controls.type.value === 'GIVEN'
                    ? 'min-h-[40px] rounded-full text-sm font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer disabled:opacity-60 transition-colors'
                    : 'min-h-[40px] rounded-full text-sm font-medium text-[#5A6B65] cursor-pointer disabled:opacity-60 transition-colors'
                "
              >
                {{ 'loans.iGave' | t }}
              </button>
              <button
                type="button"
                [disabled]="hasRepayments()"
                (click)="setType('TAKEN')"
                [class]="
                  form.controls.type.value === 'TAKEN'
                    ? 'min-h-[40px] rounded-full text-sm font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer disabled:opacity-60 transition-colors'
                    : 'min-h-[40px] rounded-full text-sm font-medium text-[#5A6B65] cursor-pointer disabled:opacity-60 transition-colors'
                "
              >
                {{ 'loans.iTook' | t }}
              </button>
            </div>

            <!-- Person Section (Create mode only) -->
            @if (!editId()) {
              <input
                #contactFileInput
                type="file"
                accept=".vcf,text/vcard"
                class="hidden"
                (change)="onContactFileSelected($event)"
              />
              @if (newPersonMode() || people().length === 0) {
                <!-- Case 1: Inline New Person Card -->
                <section class="rounded-[18px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] p-4 space-y-3">
                  <div class="flex items-center justify-between">
                    <h2 class="font-serif-display text-[16px] font-medium text-[#0F2A24]">
                      {{ 'loanForm.whoIsItWith' | t }}
                    </h2>
                    <span class="rounded-full bg-[#EFE3C8] px-2.5 py-0.5 text-[11px] font-medium text-[#5B4318]">
                      {{ 'loanForm.newPerson' | t }}
                    </span>
                  </div>

                  <div>
                    <div class="mb-1 flex items-center justify-between">
                      <label class="block text-xs font-medium text-[#5A6B65]">
                      {{ 'loanForm.nameLabel' | t }}
                      </label>
                      <button
                        type="button"
                        (click)="choosePhoneContact(contactFileInput)"
                        [attr.aria-label]="'loanForm.selectPhoneContact' | t"
                        [attr.title]="'loanForm.selectPhoneContact' | t"
                        class="h-9 w-9 rounded-[10px] border border-[rgba(15,42,36,0.16)] bg-[#F6F2EA] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <rect x="3" y="4" width="18" height="16" rx="2"/>
                          <circle cx="9" cy="10" r="2.5"/>
                          <path d="M5.5 17a3.5 3.5 0 0 1 7 0M16 9h3M16 13h3"/>
                        </svg>
                      </button>
                    </div>
                    <input
                      type="text"
                      [ngModel]="newPersonName()"
                      (ngModelChange)="newPersonName.set($event)"
                      [ngModelOptions]="{ standalone: true }"
                      [placeholder]="'loanForm.namePlaceholder' | t"
                      class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.18)] bg-[#F6F2EA] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                    />
                  </div>

                  <div>
                    <label class="block text-xs font-medium text-[#5A6B65] mb-1">
                      {{ 'loanForm.phoneLabel' | t }}
                      <span class="font-normal opacity-75">({{ 'common.optional' | t }})</span>
                    </label>
                    <div class="flex items-center h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.18)] bg-[#F6F2EA] px-3 focus-within:border-[#B8924A]">
                      <span class="shrink-0 rounded-lg bg-[#E8E0D0] px-2.5 py-1 text-xs font-semibold text-[#5A6B65] mr-2.5">
                        {{ 'loanForm.dialCode' | t }}
                      </span>
                      <input
                        type="tel"
                        [ngModel]="newPersonPhone()"
                        (ngModelChange)="onNewPhoneChange($event)"
                        [ngModelOptions]="{ standalone: true }"
                        placeholder="1712 345678"
                        class="w-full bg-transparent text-[16px] text-[#0F2A24] focus:outline-none"
                      />
                    </div>
                    <p class="mt-1 text-[11px] text-[#5A6B65]">
                      {{ 'loanForm.phoneHelp' | t }}
                    </p>
                  </div>

                  @if (duplicatePerson(); as dup) {
                    <div class="rounded-[14px] border border-[rgba(184,146,74,0.45)] bg-[#EFE3C8]/60 p-3 space-y-2 text-xs text-[#5B4318]">
                      <p>{{ 'loanForm.duplicateTitle' | t:{ name: dup.name } }}</p>
                      <div class="flex gap-2">
                        <button
                          type="button"
                          (click)="useDuplicate(dup.id)"
                          class="px-3 py-1.5 rounded-lg bg-[#0F2A24] text-[#F6F2EA] font-semibold cursor-pointer"
                        >
                          {{ 'loanForm.useExisting' | t:{ name: dup.name } }}
                        </button>
                        <button
                          type="button"
                          (click)="ignoreDuplicate.set(true)"
                          class="px-3 py-1.5 rounded-lg border border-[rgba(15,42,36,0.2)] font-medium cursor-pointer"
                        >
                          {{ 'loanForm.keepAsNew' | t }}
                        </button>
                      </div>
                    </div>
                  }

                  @if (newPersonName().trim()) {
                    <p class="flex items-center gap-1.5 text-xs text-[#135D43]">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="9 12 11 14 15 10"/>
                      </svg>
                      <span>{{ 'loanForm.saveNotice' | t:{ name: newPersonName().trim() } }}</span>
                    </p>
                  }

                  @if (people().length > 0) {
                    <button
                      type="button"
                      (click)="newPersonMode.set(false)"
                      class="text-xs font-semibold text-[#9A7432] hover:underline cursor-pointer"
                    >
                      {{ 'loanForm.chooseFromSaved' | t }}
                    </button>
                  }
                </section>
              } @else {
                <!-- Case 2: Search or Type to Add -->
                <div class="space-y-2">
                  <label class="block text-xs font-medium text-[#5A6B65]">
                    {{ 'loanForm.person' | t }}
                  </label>

                  @if (selectedPerson(); as p) {
                    <div class="min-h-[56px] rounded-[16px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 py-2.5 flex items-center justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0">
                        <div class="h-9 w-9 shrink-0 rounded-full bg-[#E2EFE8] text-[#135D43] text-xs font-semibold flex items-center justify-center">
                          {{ initials(p.name) }}
                        </div>
                        <div class="min-w-0">
                          <p class="text-[15px] font-medium text-[#0F2A24] truncate">{{ p.name }}</p>
                          <p class="text-xs text-[#5A6B65]">{{ p.phone }}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="clearSelectedPerson()"
                        class="text-xs font-semibold text-[#9A7432] cursor-pointer"
                      >
                        {{ 'common.edit' | t }}
                      </button>
                    </div>
                  } @else {
                    <div class="rounded-[16px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] overflow-hidden">
                      <div class="flex items-center border-b border-[rgba(15,42,36,0.1)]">
                        <input
                          type="search"
                          [ngModel]="personSearch()"
                          (ngModelChange)="personSearch.set($event)"
                          [ngModelOptions]="{ standalone: true }"
                          [placeholder]="'loanForm.searchOrType' | t"
                          class="h-12 min-w-0 flex-1 bg-transparent px-4 text-[16px] text-[#0F2A24] focus:outline-none"
                        />
                        <button
                          type="button"
                          (click)="choosePhoneContact(contactFileInput)"
                          [attr.aria-label]="'loanForm.selectPhoneContact' | t"
                          [attr.title]="'loanForm.selectPhoneContact' | t"
                          class="h-9 w-9 shrink-0 mr-2 rounded-[10px] border border-[rgba(15,42,36,0.16)] bg-[#F6F2EA] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <rect x="3" y="4" width="18" height="16" rx="2"/>
                            <circle cx="9" cy="10" r="2.5"/>
                            <path d="M5.5 17a3.5 3.5 0 0 1 7 0M16 9h3M16 13h3"/>
                          </svg>
                        </button>
                      </div>
                      <div class="max-h-48 overflow-y-auto divide-y divide-[rgba(15,42,36,0.08)]">
                        @for (p of filteredPeople(); track p.id) {
                          <button
                            type="button"
                            (click)="selectPerson(p.id)"
                            class="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-black/[0.03] cursor-pointer"
                          >
                            <div class="h-8 w-8 shrink-0 rounded-full bg-[#E2EFE8] text-[#135D43] text-xs font-semibold flex items-center justify-center">
                              {{ initials(p.name) }}
                            </div>
                            <div class="min-w-0">
                              <p class="text-sm font-medium text-[#0F2A24] truncate">{{ p.name }}</p>
                              @if (p.phone) {
                                <p class="text-xs text-[#5A6B65]">{{ p.phone }}</p>
                              }
                            </div>
                          </button>
                        }
                        @if (personSearch().trim()) {
                          <button
                            type="button"
                            (click)="startNewFromSearch()"
                            class="w-full px-4 py-3 flex items-center gap-2.5 text-left text-xs font-semibold text-[#9A7432] hover:bg-black/[0.03] cursor-pointer"
                          >
                            <span class="h-7 w-7 rounded-full bg-[#EFE3C8] text-[#5B4318] flex items-center justify-center text-sm">+</span>
                            <span>{{ 'loanForm.addAsNew' | t:{ name: personSearch().trim() } }}</span>
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>
              }

              @if (contactCandidates().length > 0) {
                <section class="rounded-[16px] border border-[rgba(15,42,36,0.14)] bg-[#FAF7F1] p-3 space-y-2">
                  <h3 class="text-xs font-semibold text-[#5A6B65]">{{ 'loanForm.chooseImportedContact' | t }}</h3>
                  @for (contact of contactCandidates(); track $index) {
                    <button
                      type="button"
                      (click)="selectPhoneContact(contact)"
                      class="min-h-[48px] w-full rounded-[10px] bg-[#F6F2EA] px-3 text-left cursor-pointer"
                    >
                      <span class="block text-sm font-medium text-[#0F2A24]">{{ contact.name || contact.phone }}</span>
                      @if (contact.name && contact.phone) {
                        <span class="block text-xs text-[#5A6B65]">{{ contact.phone }}</span>
                      }
                    </button>
                  }
                </section>
              }

              @if (contactImportError()) {
                <p class="text-xs text-[#B43C3C]" role="alert">{{ contactImportError() }}</p>
              }
            }

            <!-- Large Taka Amount Field -->
            <div>
              <label for="loan-amount" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ 'loanForm.amount' | t }}
              </label>
              <div class="flex items-center h-[64px] w-full rounded-[16px] border border-[rgba(15,42,36,0.18)] bg-[#FAF7F1] px-4 focus-within:border-[#B8924A] focus-within:ring-2 focus-within:ring-[#B8924A]/35 transition-colors">
                <span class="font-serif-display text-[28px] font-medium text-[#9A7432] mr-2.5 select-none">৳</span>
                <input
                  id="loan-amount"
                  type="number"
                  inputmode="decimal"
                  step="0.01"
                  formControlName="amountTaka"
                  placeholder="0"
                  class="w-full bg-transparent font-serif-display text-[28px] font-medium text-[#0F2A24] placeholder:text-[#5A6B65]/40 focus:outline-none disabled:opacity-60"
                />
              </div>
              @if (hasRepayments()) {
                <p class="mt-1 text-xs text-[#5A6B65]">{{ 'loanForm.amountLockedHint' | t }}</p>
              }
            </div>

            <!-- Loan Date & Due Date -->
            <div class="space-y-2.5">
              <div class="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3">
                <div class="min-w-0">
                  <label for="loan-date" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                    {{ 'loanForm.loanDate' | t }}
                  </label>
                  <input
                    id="loan-date"
                    type="date"
                    formControlName="loanDate"
                    (change)="onDateManualChange()"
                    class="h-[50px] min-w-0 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-3 text-[14px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>
                <div class="min-w-0">
                  <label for="due-date" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                    {{ 'loanForm.dueDate' | t }} <span class="font-normal opacity-75">({{ 'common.optional' | t }})</span>
                  </label>
                  <input
                    id="due-date"
                    type="date"
                    formControlName="dueDate"
                    (change)="duePreset.set('custom')"
                    class="h-[50px] min-w-0 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-3 text-[14px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>
              </div>

              <!-- Quick Due-Date Chips -->
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  (click)="applyDuePreset('1w')"
                  [class]="chipClass(duePreset() === '1w')"
                >
                  {{ 'loanForm.oneWeek' | t }}
                </button>
                <button
                  type="button"
                  (click)="applyDuePreset('2w')"
                  [class]="chipClass(duePreset() === '2w')"
                >
                  {{ 'loanForm.twoWeeks' | t }}
                </button>
                <button
                  type="button"
                  (click)="applyDuePreset('1m')"
                  [class]="chipClass(duePreset() === '1m')"
                >
                  {{ 'loanForm.oneMonth' | t }}
                </button>
                <button
                  type="button"
                  (click)="applyDuePreset('none')"
                  [class]="chipClass(duePreset() === 'none')"
                >
                  {{ 'loanForm.noDueDate' | t }}
                </button>
              </div>
            </div>

            <!-- Note (optional) -->
            <div>
              <label for="loan-desc" class="block text-xs font-medium text-[#5A6B65] mb-1.5">
                {{ 'loanForm.note' | t }} <span class="font-normal opacity-75">({{ 'common.optional' | t }})</span>
              </label>
              <input
                id="loan-desc"
                type="text"
                formControlName="description"
                [placeholder]="'loanForm.notePlaceholder' | t"
                class="h-[52px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/50 focus:outline-none focus:border-[#B8924A]"
              />
            </div>

            <!-- Receipt Attachment Placeholder -->
            <div class="h-[52px] rounded-[14px] border border-dashed border-[rgba(15,42,36,0.24)] bg-[#FAF7F1]/60 px-4 flex items-center justify-between text-xs text-[#5A6B65]">
              <span class="flex items-center gap-2.5">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
                <span>{{ 'loanForm.attachReceipt' | t }}</span>
              </span>
              <span class="rounded-full bg-[#E8E0D0] px-2 py-0.5 text-[10px] font-medium">{{ 'common.soon' | t }}</span>
            </div>

            <!-- Save Button -->
            <div class="pt-1">
              <button
                type="submit"
                [disabled]="!canSubmit() || loading()"
                class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] active:scale-[0.98] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] cursor-pointer transition-all"
              >
                {{ (loading() ? 'loanForm.saving' : editId() ? 'loanForm.saveChanges' : 'loans.saveLoan') | t }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class LoanFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly loansService = inject(LoansService);
  private readonly peopleService = inject(PeopleService);
  private readonly i18n = inject(I18nService);

  readonly editId = signal<string | null>(null);
  readonly hasRepayments = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly people = signal<Person[]>([]);
  readonly personSearch = signal('');
  readonly selectedPersonId = signal('');
  readonly contactCandidates = signal<PhoneContactEntry[]>([]);
  readonly contactImportError = signal<string | null>(null);
  readonly duePreset = signal<DuePreset>('2w');

  readonly newPersonMode = signal(false);
  readonly newPersonName = signal('');
  readonly newPersonPhone = signal('');
  readonly ignoreDuplicate = signal(false);
  readonly amountValue = signal('');
  readonly loanDateValue = signal(new Date().toISOString().slice(0, 10));

  readonly form = this.fb.nonNullable.group({
    type: ['GIVEN' as LoanType, [Validators.required]],
    personId: [''],
    amountTaka: ['', [Validators.required, Validators.min(1)]],
    loanDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    dueDate: [''],
    description: [''],
  });

  constructor() {
    this.form.controls.amountTaka.valueChanges.subscribe((v) => this.amountValue.set(String(v ?? '')));
    this.form.controls.loanDate.valueChanges.subscribe((v) => this.loanDateValue.set(String(v ?? '')));
  }

  readonly selectedPerson = computed(() => {
    return this.people().find((person) => person.id === this.selectedPersonId()) ?? null;
  });

  readonly filteredPeople = computed(() => {
    const q = this.personSearch().trim().toLowerCase();
    if (!q) return this.people();
    return this.people().filter(
      (p) => p.name.toLowerCase().includes(q) || p.phone.includes(q),
    );
  });

  readonly duplicatePerson = computed(() => {
    if (this.ignoreDuplicate()) return null;
    const raw = toAsciiDigits(this.newPersonPhone()).trim();
    if (!raw) return null;
    try {
      const normalized = normalizeBdPhone(raw);
      return this.people().find((p) => p.phone === normalized) ?? null;
    } catch {
      return null;
    }
  });

  readonly canSubmit = computed(() => {
    const amountNum = Number(this.amountValue());
    const amountValid = Number.isFinite(amountNum) && amountNum > 0 && this.loanDateValue().length > 0;
    if (!amountValid) return false;
    if (this.editId()) return true;
    if (this.newPersonMode() || this.people().length === 0) {
      return this.newPersonName().trim().length > 0;
    }
    return this.selectedPersonId().length > 0;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    const qType = this.route.snapshot.queryParamMap.get('type');
    const qPersonId = this.route.snapshot.queryParamMap.get('personId');

    if (qType === 'GIVEN' || qType === 'TAKEN') {
      this.form.controls.type.setValue(qType);
    }
    if (qPersonId) {
      this.setSelectedPersonId(qPersonId);
    }

    this.peopleService.list('', false).subscribe({
      next: (items) => this.people.set(items),
    });

    if (id) {
      this.editId.set(id);
      this.loansService.getDetail(id).subscribe({
        next: ({ loan, repayments }) => {
          const activeRepayments = repayments.some((r) => !r.voided);
          this.hasRepayments.set(activeRepayments);
          if (activeRepayments) {
            this.form.controls.amountTaka.disable();
          }
          this.form.patchValue({
            type: loan.type,
            personId: loan.personId,
            amountTaka: String(paisaToTaka(loan.amount)),
            loanDate: loan.loanDate.slice(0, 10),
            dueDate: loan.dueDate ? loan.dueDate.slice(0, 10) : '',
            description: loan.description ?? '',
          });
          this.selectedPersonId.set(loan.personId);
          this.duePreset.set(loan.dueDate ? 'custom' : 'none');
        },
        error: (err) => this.errorMessage.set(extractApiErrorMessage(err, 'Could not load loan')),
      });
    } else {
      this.applyDuePreset('2w');
    }
  }

  setType(type: LoanType): void {
    if (!this.hasRepayments()) {
      this.form.controls.type.setValue(type);
    }
  }

  selectPerson(personId: string): void {
    this.setSelectedPersonId(personId);
    this.newPersonMode.set(false);
  }

  private setSelectedPersonId(personId: string): void {
    this.form.controls.personId.setValue(personId);
    this.selectedPersonId.set(personId);
  }

  clearSelectedPerson(): void {
    this.setSelectedPersonId('');
  }

  startNewFromSearch(): void {
    this.newPersonName.set(this.personSearch().trim());
    this.newPersonPhone.set('');
    this.ignoreDuplicate.set(false);
    this.newPersonMode.set(true);
  }

  async choosePhoneContact(fileInput: HTMLInputElement): Promise<void> {
    this.contactImportError.set(null);
    const contactPicker = (navigator as Navigator & {
      contacts?: {
        select: (
          properties: string[],
          options: { multiple: boolean },
        ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
      };
    }).contacts;

    if (contactPicker?.select) {
      try {
        const [contact] = await contactPicker.select(['name', 'tel'], { multiple: false });
        if (contact) {
          this.selectPhoneContact({
            name: contact.name?.[0]?.trim() ?? '',
            phone: contact.tel?.[0]?.trim() ?? '',
          });
        }
      } catch (error) {
        if ((error as { name?: string }).name !== 'AbortError') {
          fileInput.click();
        }
      }
      return;
    }

    fileInput.click();
  }

  onContactFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    void file.text().then((contents) => {
      const contacts = parseVCardContacts(contents);
      if (contacts.length === 0) {
        this.contactImportError.set(this.i18n.t('loanForm.contactImportFailed'));
        return;
      }
      this.contactCandidates.set(contacts);
      if (contacts.length === 1) this.selectPhoneContact(contacts[0]);
    }).catch(() => {
      this.contactImportError.set(this.i18n.t('loanForm.contactImportFailed'));
    });
  }

  selectPhoneContact(contact: PhoneContactEntry): void {
    const phone = toBdPhoneInputValue(contact.phone);
    const normalizedPhone = phone ? normalizeBdPhone(phone) : '';
    const existing = normalizedPhone
      ? this.people().find((person) => normalizeBdPhone(person.phone) === normalizedPhone)
      : undefined;

    if (existing) {
      this.selectPerson(existing.id);
      this.personSearch.set('');
    } else {
      this.newPersonName.set(contact.name);
      this.newPersonPhone.set(phone);
      this.setSelectedPersonId('');
      this.ignoreDuplicate.set(false);
      this.newPersonMode.set(true);
    }
    this.contactCandidates.set([]);
    this.contactImportError.set(null);
  }

  onNewPhoneChange(val: string): void {
    this.ignoreDuplicate.set(false);
    this.newPersonPhone.set(val);
  }

  useDuplicate(personId: string): void {
    this.setSelectedPersonId(personId);
    this.newPersonMode.set(false);
  }

  applyDuePreset(preset: DuePreset): void {
    this.duePreset.set(preset);
    if (preset === 'none') {
      this.form.controls.dueDate.setValue('');
      return;
    }

    const baseStr = this.form.controls.loanDate.value || new Date().toISOString().slice(0, 10);
    const base = new Date(`${baseStr}T00:00:00Z`);
    if (preset === '1w') base.setUTCDate(base.getUTCDate() + 7);
    if (preset === '2w') base.setUTCDate(base.getUTCDate() + 14);
    if (preset === '1m') base.setUTCMonth(base.getUTCMonth() + 1);
    this.form.controls.dueDate.setValue(base.toISOString().slice(0, 10));
  }

  onDateManualChange(): void {
    const preset = this.duePreset();
    if (preset === '1w' || preset === '2w' || preset === '1m') {
      this.applyDuePreset(preset);
    }
  }

  chipClass(active: boolean): string {
    return active
      ? 'min-h-[34px] px-3.5 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer transition-colors'
      : 'min-h-[34px] px-3.5 rounded-full text-xs font-medium border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] text-[#5A6B65] cursor-pointer transition-colors';
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (!this.canSubmit() || this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    const raw = this.form.getRawValue();
    const id = this.editId();

    if (id) {
      this.loansService
        .update(id, {
          ...(!this.hasRepayments()
            ? { type: raw.type, amount: takaToPaisa(Number(raw.amountTaka)) }
            : {}),
          loanDate: raw.loanDate,
          dueDate: raw.dueDate ? raw.dueDate : null,
          description: raw.description.trim() ? raw.description.trim() : null,
        })
        .subscribe({
          next: () => {
            this.loading.set(false);
            void this.router.navigate(['/loans', id]);
          },
          error: (err) => {
            this.loading.set(false);
            this.errorMessage.set(extractApiErrorMessage(err, 'Could not update loan'));
          },
        });
      return;
    }

    const isInlineNew = this.newPersonMode() || this.people().length === 0;
    const phoneAscii = toAsciiDigits(this.newPersonPhone()).trim();

    this.loansService
      .create({
        ...(isInlineNew
          ? {
              newPerson: {
                name: this.newPersonName().trim(),
                ...(phoneAscii ? { phone: phoneAscii } : {}),
              },
            }
          : { personId: raw.personId }),
        type: raw.type,
        amount: takaToPaisa(Number(raw.amountTaka)),
        loanDate: raw.loanDate,
        ...(raw.dueDate ? { dueDate: raw.dueDate } : {}),
        ...(raw.description.trim() ? { description: raw.description.trim() } : {}),
      })
      .subscribe({
        next: (created) => {
          this.loading.set(false);
          void this.router.navigate(['/loans', created.id]);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Could not create loan'));
        },
      });
  }
}
