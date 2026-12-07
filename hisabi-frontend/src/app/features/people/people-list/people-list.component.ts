import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Person } from '../../../core/api/models';
import { PeopleService } from '../../../core/api/people.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { bdPhoneValidator } from '../../../core/utils/phone';
import { TPipe } from '../../../core/i18n/t.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';
import { BottomNavComponent } from '../../../shared/components/bottom-nav/bottom-nav.component';

@Component({
  selector: 'app-people-list',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BottomNavComponent, TPipe],
  template: `
    <div class="min-h-[100dvh] w-full flex justify-center sm:items-center bg-[#F6F2EA] sm:bg-[#191B18] sm:py-6 sm:px-4">
      <div class="w-full sm:max-w-[400px] min-h-[100dvh] app-screen-frame flex flex-col bg-[#F6F2EA] sm:rounded-[36px] sm:overflow-hidden sm:border sm:border-white/10 sm:shadow-2xl text-[#0F2A24] relative">
        <div class="app-screen-scroll flex-1 min-h-0 overflow-y-auto px-6 pt-[calc(env(safe-area-inset-top)+18px)] pb-6 space-y-4">
          <!-- Header -->
          <header class="flex items-center justify-between">
            <h1 class="font-serif-display text-[26px] font-medium tracking-[-0.02em] text-[#0F2A24]">
              {{ 'people.title' | t }}
            </h1>
            <button
              type="button"
              (click)="openAddSheet()"
              class="min-h-[40px] px-4 rounded-full bg-[#B8924A] hover:bg-[#A47F3B] text-[#0F2A24] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>+ {{ 'common.add' | t }}</span>
            </button>
          </header>

          <!-- Search & Active/Archived Toggle -->
          <div class="space-y-2.5">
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
                [placeholder]="'people.searchPlaceholder' | t"
                class="h-12 w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] pl-10 pr-4 text-[16px] text-[#0F2A24] placeholder:text-[#5A6B65]/60 focus:outline-none focus:border-[#B8924A]"
              />
            </div>

            <div class="inline-flex rounded-full bg-[#E8E0D0] p-1">
              <button
                type="button"
                (click)="setArchived(false)"
                [class]="
                  !showArchived()
                    ? 'min-h-[32px] px-4 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                    : 'min-h-[32px] px-4 rounded-full text-xs font-medium text-[#5A6B65] cursor-pointer'
                "
              >
                {{ 'people.active' | t }}
              </button>
              <button
                type="button"
                (click)="setArchived(true)"
                [class]="
                  showArchived()
                    ? 'min-h-[32px] px-4 rounded-full text-xs font-semibold bg-[#0F2A24] text-[#F6F2EA] cursor-pointer'
                    : 'min-h-[32px] px-4 rounded-full text-xs font-medium text-[#5A6B65] cursor-pointer'
                "
              >
                {{ 'people.archived' | t }}
              </button>
            </div>
          </div>

          @if (errorMessage()) {
            <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B43C3C]">
              {{ errorMessage() }}
            </div>
          }

          @if (loading()) {
            <div class="space-y-3">
              @for (item of [1, 2, 3]; track item) {
                <div class="h-16 rounded-2xl bg-[rgba(15,42,36,0.06)] animate-pulse"></div>
              }
            </div>
          } @else if (people().length === 0) {
            <div class="rounded-[18px] border border-[rgba(15,42,36,0.1)] bg-[#FAF7F1] px-5 py-8 text-center space-y-2">
              <p class="text-sm font-medium text-[#0F2A24]">
                {{ (showArchived() ? 'people.noArchived' : 'people.noContacts') | t }}
              </p>
              <p class="text-xs text-[#5A6B65]">
                {{ 'people.emptyHint' | t }}
              </p>
            </div>
          } @else {
            <div class="divide-y divide-[rgba(15,42,36,0.1)]">
              @for (person of people(); track person.id) {
                <div class="py-3.5 flex items-center justify-between gap-3">
                  <a [routerLink]="['/people', person.id]" class="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      class="h-10 w-10 shrink-0 rounded-full text-xs font-semibold flex items-center justify-center"
                      [class]="avatarClass(person)"
                    >
                      {{ initials(person.name) }}
                    </div>
                    <div class="min-w-0">
                      <p class="text-[15px] font-medium text-[#0F2A24] truncate">{{ person.name }}</p>
                      <p class="text-xs text-[#5A6B65]">{{ person.phone }}</p>
                    </div>
                  </a>

                  @if (showArchived()) {
                    <button
                      type="button"
                      (click)="restorePerson(person.id)"
                      class="shrink-0 min-h-[34px] px-3 rounded-full border border-[rgba(15,42,36,0.2)] bg-[#FAF7F1] text-xs font-semibold text-[#0F2A24] cursor-pointer"
                    >
                      {{ 'people.restore' | t }}
                    </button>
                  } @else {
                    <a [routerLink]="['/people', person.id]" class="text-right shrink-0">
                      @if ((person.totalReceivable ?? 0) > 0) {
                        <p class="text-[11px] text-[#5A6B65]">{{ 'people.owesYou' | t }}</p>
                        <p class="text-sm font-semibold text-[#135D43]">
                          {{ formatMoney(person.totalReceivable ?? 0) }}
                        </p>
                      } @else if ((person.totalPayable ?? 0) > 0) {
                        <p class="text-[11px] text-[#5A6B65]">{{ 'people.youOwe' | t }}</p>
                        <p class="text-sm font-semibold text-[#9B3B2E]">
                          {{ formatMoney(person.totalPayable ?? 0) }}
                        </p>
                      } @else {
                        <span class="inline-block rounded-full bg-[#E8E0D0] px-2.5 py-0.5 text-[11px] font-medium text-[#5A6B65]">
                          {{ 'people.settled' | t }}
                        </span>
                      }
                    </a>
                  }
                </div>
              }
            </div>
          }
        </div>

        <!-- Add Person Bottom Sheet -->
        @if (addSheetOpen()) {
          <div class="fixed inset-0 z-40 bg-black/45 flex items-end sm:items-center justify-center">
            <div class="animate-fade-rise w-full sm:max-w-[400px] rounded-t-[28px] sm:rounded-[28px] bg-[#F6F2EA] p-6 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="font-serif-display text-xl font-medium text-[#0F2A24]">{{ 'people.addPerson' | t }}</h2>
                <button
                  type="button"
                  (click)="closeAddSheet()"
                  class="min-w-[40px] min-h-[40px] rounded-full border border-[rgba(15,42,36,0.14)] text-[#5A6B65] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              @if (sheetError()) {
                <div class="rounded-[14px] border border-[rgba(180,60,60,0.28)] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#B43C3C]">
                  {{ sheetError() }}
                </div>
              }

              <form [formGroup]="form" (ngSubmit)="savePerson()" class="space-y-3.5" novalidate>
                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1">{{ 'people.nameLabel' | t }}</label>
                  <input
                    type="text"
                    formControlName="name"
                    placeholder="Rahim Ahmed"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>

                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1">{{ 'people.phoneLabel' | t }}</label>
                  <input
                    type="tel"
                    formControlName="phone"
                    placeholder="01712345678"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                  @if (form.controls.phone.touched && form.controls.phone.hasError('invalidBdPhone')) {
                    <p class="mt-1 text-xs text-[#B43C3C]">{{ 'people.invalidPhone' | t }}</p>
                  }
                </div>

                <div>
                  <label class="block text-xs font-medium text-[#5A6B65] mb-1">{{ 'people.notesLabel' | t }}</label>
                  <input
                    type="text"
                    formControlName="notes"
                    [placeholder]="'people.notesPlaceholder' | t"
                    class="h-[50px] w-full rounded-[14px] border border-[rgba(15,42,36,0.16)] bg-[#FAF7F1] px-4 text-[16px] text-[#0F2A24] focus:outline-none focus:border-[#B8924A]"
                  />
                </div>

                <button
                  type="submit"
                  [disabled]="form.invalid || saving()"
                  class="h-14 w-full rounded-[16px] bg-[#B8924A] hover:bg-[#A47F3B] disabled:opacity-55 text-[#0F2A24] font-semibold text-[16px] cursor-pointer"
                >
                  {{ (saving() ? 'common.saving' : 'people.savePerson') | t }}
                </button>
              </form>
            </div>
          </div>
        }

        <app-bottom-nav active="people" />
      </div>
    </div>
  `,
})
export class PeopleListComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly i18n = inject(I18nService);
  private readonly peopleService = inject(PeopleService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly sheetError = signal<string | null>(null);
  readonly people = signal<Person[]>([]);
  readonly search = signal('');
  readonly showArchived = signal(false);
  readonly addSheetOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    phone: ['', [Validators.required, bdPhoneValidator]],
    notes: [''],
  });

  ngOnInit(): void {
    this.loadPeople();
  }

  loadPeople(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.peopleService.list(this.search(), this.showArchived()).subscribe({
      next: (items) => {
        this.people.set(items);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('people.errorLoad')));
      },
    });
  }

  onSearch(val: string): void {
    this.search.set(val);
    this.loadPeople();
  }

  setArchived(archived: boolean): void {
    this.showArchived.set(archived);
    this.loadPeople();
  }

  restorePerson(id: string): void {
    this.peopleService.restore(id).subscribe({
      next: () => this.loadPeople(),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err, this.i18n.t('people.errorRestore'))),
    });
  }

  openAddSheet(): void {
    this.form.reset();
    this.sheetError.set(null);
    this.addSheetOpen.set(true);
  }

  closeAddSheet(): void {
    this.addSheetOpen.set(false);
  }

  savePerson(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.sheetError.set(null);

    const raw = this.form.getRawValue();
    this.peopleService
      .create({
        name: raw.name.trim(),
        phone: raw.phone.trim(),
        ...(raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.addSheetOpen.set(false);
          this.loadPeople();
        },
        error: (err) => {
          this.saving.set(false);
          this.sheetError.set(extractApiErrorMessage(err, this.i18n.t('people.errorSave')));
        },
      });
  }

  avatarClass(p: Person): string {
    if ((p.totalReceivable ?? 0) > 0) return 'bg-[#E2EFE8] text-[#135D43]';
    if ((p.totalPayable ?? 0) > 0) return 'bg-[#F5E4E1] text-[#9B3B2E]';
    return 'bg-[#E8E0D0] text-[#5A6B65]';
  }

  formatMoney(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
}
