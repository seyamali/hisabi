import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PeopleService } from '../../core/api/people.service';
import type { LedgerPerson, PeopleListResponse } from '../../core/api/models';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';

type HomeFilter = 'all' | 'overdue' | 'upcoming' | 'settled';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BottomNavComponent, TPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  private readonly peopleService = inject(PeopleService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly response = signal<PeopleListResponse | null>(null);
  readonly loading = signal(false);
  readonly addOpen = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly search = signal('');
  readonly filter = signal<HomeFilter>('all');
  readonly totals = computed(() => this.response()?.totals ?? { toReceive: 0, toGive: 0, net: 0 });
  readonly overduePeople = computed(() =>
    (this.response()?.items ?? []).filter((person) => person.status === 'OVERDUE'),
  );
  readonly dueThisWeek = computed(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekEnd = new Date(today.getTime() + 7 * 86400000);
    return (this.response()?.items ?? []).filter((person) => {
      if (person.status !== 'ACTIVE' || !person.dueDate) return false;
      const due = new Date(person.dueDate);
      return due >= today && due < weekEnd;
    });
  });
  readonly overdueAmount = computed(() =>
    this.overduePeople().reduce((total, person) => total + Math.abs(person.balance), 0),
  );
  readonly visiblePeople = computed(() => {
    const items = this.response()?.items ?? [];
    if (this.filter() === 'overdue') return items.filter((person) => person.status === 'OVERDUE');
    if (this.filter() === 'upcoming') {
      const ids = new Set(this.dueThisWeek().map((person) => person.id));
      return items.filter((person) => ids.has(person.id));
    }
    if (this.filter() === 'settled') return items.filter((person) => person.status === 'SETTLED');
    return items;
  });
  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: [''],
    type: this.fb.nonNullable.control<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER'),
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.peopleService.list(this.search()).subscribe({
      next: (data) => {
        this.response.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set(this.i18n.t('dashboard.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.load();
  }

  setFilter(value: HomeFilter): void {
    this.filter.set(value);
  }

  openAdd(): void {
    this.addOpen.set(true);
  }

  openReminders(): void {
    void this.router.navigate(['/bulk-reminders']);
  }

  savePerson(): void {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.peopleService.create({
      name: this.form.controls.name.value,
      ...(this.form.controls.phone.value ? { phone: this.form.controls.phone.value } : {}),
      type: this.form.controls.type.value,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.addOpen.set(false);
        this.form.reset({ name: '', phone: '', type: 'CUSTOMER' });
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.errorMessage.set(this.i18n.t('people.saveFailed'));
      },
    });
  }

  greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return this.i18n.t('dashboard.greetingMorning');
    if (hour < 17) return this.i18n.t('dashboard.greetingAfternoon');
    return this.i18n.t('dashboard.greetingEvening');
  }

  storeTitle(): string {
    return 'Hisabi Store';
  }

  money(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  number(value: number): string {
    return this.i18n.lang() === 'bn' ? new Intl.NumberFormat('bn-BD').format(value) : String(value);
  }

  absolute(value: number): number {
    return Math.abs(value);
  }

  receivePercent(): number {
    const { toReceive, toGive } = this.totals();
    const total = toReceive + toGive;
    return total === 0 ? 50 : Math.min(100, Math.max(0, (toReceive / total) * 100));
  }

  initials(name: string): string {
    return name.trim().charAt(0).toLocaleUpperCase();
  }

  personSubtitle(person: LedgerPerson): string {
    if (person.status === 'OVERDUE' && person.dueDate) {
      const days = Math.max(1, Math.floor((Date.now() - new Date(person.dueDate).getTime()) / 86400000));
      return `${this.i18n.t('dashboard.overdueDays', { days: this.number(days) })}`;
    }
    if (person.dueDate) {
      return `${this.i18n.t('dashboard.due')} ${this.i18n.formatDate(person.dueDate, 'short')}`;
    }
    if (person.lastEntryAt) return this.timeAgo(person.lastEntryAt);
    return this.i18n.t('dashboard.noActivity');
  }

  timeAgo(iso: string): string {
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return this.i18n.t('dashboard.justNow');
    if (minutes < 60) return this.i18n.t('dashboard.minutesAgo', { minutes: this.number(minutes) });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return this.i18n.t('dashboard.hoursAgo', { hours: this.number(hours) });
    return this.i18n.t('dashboard.daysAgo', { days: this.number(Math.floor(hours / 24)) });
  }

  avatarClass(person: LedgerPerson): string {
    if (person.balance > 0) return 'bg-[#DDF1E8] text-[#17644F]';
    if (person.balance < 0) return 'bg-[#FCE9DF] text-[#A83212]';
    return 'bg-[#E8E6DF] text-[#53645D]';
  }

  filterClass(active: boolean): string {
    return active
      ? 'shrink-0 rounded-full bg-[#12332C] px-3 py-2.5 text-xs font-semibold text-white'
      : 'shrink-0 rounded-full border-2 border-[#E3DED2] bg-white px-3 py-2.5 text-xs font-medium text-[#253C35]';
  }
}
