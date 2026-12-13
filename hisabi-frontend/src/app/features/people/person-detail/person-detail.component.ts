import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EntriesService } from '../../../core/api/entries.service';
import type { LedgerEntry, LedgerPerson } from '../../../core/api/models';
import { PeopleService } from '../../../core/api/people.service';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { NotificationService } from '../../../core/ui/notification.service';
import { buildSmsUrl, buildWhatsAppUrl } from '../../../core/utils/contact-links';
import { renderTemplate } from '../../../core/utils/message-templates';

type MessageChannel = 'sms' | 'whatsapp';

@Component({
  selector: 'app-person-detail',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  templateUrl: './person-detail.component.html',
  styleUrl: './person-detail.component.css',
})
export class PersonDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);
  private readonly peopleService = inject(PeopleService);
  private readonly entriesService = inject(EntriesService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  readonly i18n = inject(I18nService);
  readonly person = signal<LedgerPerson | null>(null);
  readonly entries = signal<LedgerEntry[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly savingPerson = signal(false);
  readonly formError = signal('');
  readonly personError = signal('');
  readonly personEditorOpen = signal(false);
  readonly showDueDate = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly activeEntryId = signal<string | null>(null);
  readonly channel = signal<MessageChannel>(this.savedChannel());
  readonly form = this.fb.nonNullable.group({
    gave: [0],
    received: [0],
    note: ['', Validators.maxLength(500)],
    date: [this.nowValue(), Validators.required],
    dueDate: [''],
    sendMessage: [true],
  });
  readonly personForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: [''],
    type: this.fb.nonNullable.control<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER'),
  });

  ngOnInit(): void {
    void this.auth.getTemplates().subscribe({
      error: (error: unknown) => this.formError.set(this.errorText(error, this.i18n.t('personDetail.templateLoadFailed'))),
    });
    this.load();
  }

  private load(): void {
    const id = String(this.route.snapshot.paramMap.get('id'));
    this.loading.set(true);
    this.peopleService.getById(id).subscribe({
      next: (data) => {
        this.person.set(data.person);
        this.entries.set(data.entries);
        this.form.controls.sendMessage.setValue(Boolean(data.person.phone));
        this.loading.set(false);
      },
      error: () => {
        this.formError.set(this.i18n.t('dashboard.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  private nowValue(): string {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  clearReceived(): void {
    if (Number(this.form.controls.gave.value) > 0) this.form.controls.received.setValue(0);
  }

  clearGave(): void {
    if (Number(this.form.controls.received.value) > 0) this.form.controls.gave.setValue(0);
  }

  toggleSendMessage(): void {
    this.form.controls.sendMessage.setValue(!this.form.controls.sendMessage.value);
  }

  setChannel(channel: MessageChannel): void {
    this.channel.set(channel);
    try {
      localStorage.setItem('hisabi.messageChannel', channel);
    } catch {
      this.formError.set(this.i18n.t('personDetail.preferenceSaveFailed'));
    }
  }

  saveEntry(): void {
    const person = this.person();
    if (!person || this.saving()) return;

    const gaveTaka = Number(this.form.controls.gave.value || 0);
    const receivedTaka = Number(this.form.controls.received.value || 0);
    if ((gaveTaka > 0) === (receivedTaka > 0)) {
      this.formError.set(this.i18n.t('personDetail.enterOneAmount'));
      return;
    }
    if (gaveTaka < 0 || receivedTaka < 0) {
      this.formError.set(this.i18n.t('personDetail.amountMustBePositive'));
      return;
    }

    this.saving.set(true);
    this.formError.set('');
    const payload = {
      ...(gaveTaka > 0 ? { gave: Math.round(gaveTaka * 100) } : { received: Math.round(receivedTaka * 100) }),
      ...(this.form.controls.note.value ? { note: this.form.controls.note.value } : {}),
      date: new Date(this.form.controls.date.value).toISOString(),
      ...(this.form.controls.dueDate.value
        ? { dueDate: new Date(`${this.form.controls.dueDate.value}T00:00:00`).toISOString() }
        : {}),
    };
    const entryId = this.editingId();
    const request = entryId
      ? this.entriesService.update(entryId, payload)
      : this.entriesService.create(person.id, payload);
    const shouldSendMessage = this.form.controls.sendMessage.value && Boolean(person.phone);
    const selectedChannel = this.channel();
    const amountPaisa = gaveTaka > 0 ? Math.round(gaveTaka * 100) : Math.round(receivedTaka * 100);
    const note = this.form.controls.note.value;

    request.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.editingId.set(null);
        this.showDueDate.set(false);
        this.form.reset({
          gave: 0,
          received: 0,
          note: '',
          date: this.nowValue(),
          dueDate: '',
          sendMessage: Boolean(person.phone),
        });
        this.load();
        if (shouldSendMessage) {
          const bal = result.personBalance;
          const absBal = Math.abs(bal);
          const fmt = (paisa: number) => this.i18n.formatTaka(paisa);
          const balanceText =
            bal > 0
              ? `আপনার কাছে মোট ${fmt(absBal)} টাকা পাব।`
              : bal < 0
                ? `আমার কাছে আপনি মোট ${fmt(absBal)} টাকা পাবেন।`
                : `হিসাব সমান (৳০)।`;
          const key = gaveTaka > 0 ? 'AFTER_SAVE_GAVE' : 'AFTER_SAVE_RECEIVED';
          const message = renderTemplate(
            key,
            'bn',
            {
              name: person.name,
              amount: amountPaisa,
              balance: absBal,
              balanceText,
              date: this.i18n.formatDate(new Date(), 'short'),
              note,
            },
            this.auth.templates(),
          );
          this.openMessage(selectedChannel, person.phone, message);
        }
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.errorText(error, this.i18n.t('personDetail.entrySaveFailed')));
      },
    });
  }

  openPersonEditor(): void {
    const person = this.person();
    if (!person) return;
    this.personError.set('');
    this.personForm.reset({
      name: person.name,
      phone: person.phone,
      type: person.type,
    });
    this.personEditorOpen.set(true);
  }

  savePerson(): void {
    const person = this.person();
    if (!person || this.personForm.invalid) return;
    this.savingPerson.set(true);
    this.personError.set('');
    const value = this.personForm.getRawValue();
    this.peopleService.update(person.id, {
      name: value.name,
      phone: value.phone,
      type: value.type,
    }).subscribe({
      next: (updated) => {
        this.person.set({ ...person, ...updated });
        this.personEditorOpen.set(false);
        this.savingPerson.set(false);
      },
      error: (error: unknown) => {
        this.savingPerson.set(false);
        this.personError.set(this.errorText(error, this.i18n.t('people.errorUpdate')));
      },
    });
  }

  toggleEntryActions(id: string): void {
    this.activeEntryId.set(this.activeEntryId() === id ? null : id);
  }

  editEntry(entry: LedgerEntry): void {
    this.editingId.set(entry.id);
    this.activeEntryId.set(null);
    this.form.patchValue({
      gave: entry.gave / 100,
      received: entry.received / 100,
      note: entry.note,
      date: this.localDateTime(entry.date),
      dueDate: entry.dueDate ? entry.dueDate.slice(0, 10) : '',
      sendMessage: false,
    });
    this.showDueDate.set(Boolean(entry.dueDate));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  deleteEntry(entry: LedgerEntry): void {
    if (!window.confirm(this.i18n.t('personDetail.deleteEntryConfirm'))) return;
    this.entriesService.delete(entry.id).subscribe({
      next: () => {
        this.activeEntryId.set(null);
        this.load();
      },
      error: (error: unknown) => this.formError.set(this.errorText(error, this.i18n.t('personDetail.entryDeleteFailed'))),
    });
  }

  sendReminder(): void {
    const person = this.person();
    if (!person?.phone || person.balance === 0) return;
    const key = person.balance > 0 ? 'REMINDER' : 'REMINDER_OWE';
    const message = renderTemplate(key, 'bn', {
      name: person.name,
      balance: Math.abs(person.balance),
      date: person.dueDate ? this.i18n.formatDate(person.dueDate, 'short') : '',
    }, this.auth.templates());
    this.openMessage(this.channel(), person.phone, message);
  }

  private openMessage(channel: MessageChannel, phone: string, message: string): void {
    const url = channel === 'sms'
      ? buildSmsUrl(phone, message)
      : buildWhatsAppUrl(phone, message);
    window.location.assign(url);
  }

  private savedChannel(): MessageChannel {
    try {
      return localStorage.getItem('hisabi.messageChannel') === 'whatsapp' ? 'whatsapp' : 'sms';
    } catch {
      return 'sms';
    }
  }

  private localDateTime(value: string): string {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  private errorText(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'error' in body) {
        const detail = body.error;
        if (typeof detail === 'object' && detail !== null && 'message' in detail && typeof detail.message === 'string') {
          return detail.message;
        }
      }
    }
    return fallback;
  }

  personSubtitle(): string {
    const person = this.person();
    if (!person) return '';
    const type = this.i18n.t(person.type === 'CUSTOMER' ? 'people.customer' : 'people.supplier');
    return [person.phone, type].filter(Boolean).join(' · ');
  }

  balanceDueText(person: LedgerPerson): string {
    if (person.status === 'OVERDUE' && person.dueDate) {
      const days = Math.max(1, Math.floor((Date.now() - new Date(person.dueDate).getTime()) / 86400000));
      return `${this.i18n.formatDate(person.dueDate, 'short')} · ${this.i18n.t('dashboard.overdueDays', { days })}`;
    }
    if (person.dueDate) return `${this.i18n.t('dashboard.due')} ${this.i18n.formatDate(person.dueDate, 'short')}`;
    if (person.lastEntryAt) return `${this.i18n.t('personDetail.lastActivity')} · ${this.relativeTime(person.lastEntryAt)}`;
    return this.i18n.t('people.noDueDate');
  }

  private relativeTime(iso: string): string {
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return this.i18n.t('dashboard.justNow');
    if (minutes < 60) return this.i18n.t('dashboard.minutesAgo', { minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return this.i18n.t('dashboard.hoursAgo', { hours });
    return this.i18n.t('dashboard.daysAgo', { days: Math.floor(hours / 24) });
  }

  entryDate(value: string): string {
    return this.i18n.formatDate(value, 'short');
  }

  entryTime(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'bn' ? 'bn-BD' : 'en-US', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  }

  money(paisa: number): string {
    return this.i18n.formatTaka(paisa);
  }

  absolute(paisa: number): number {
    return Math.abs(paisa);
  }

  channelClass(channel: MessageChannel): string {
    return this.channel() === channel
      ? 'rounded-[12px] bg-[#12332C] px-3 py-3 text-xs font-bold text-white'
      : 'rounded-[12px] px-3 py-3 text-xs font-semibold text-[#71817B]';
  }

  totalGave(): number {
    return this.entries().reduce((sum, e) => sum + e.gave, 0);
  }

  totalReceived(): number {
    return this.entries().reduce((sum, e) => sum + e.received, 0);
  }

  async downloadPdf(): Promise<void> {
    const p = this.person();
    if (!p) return;
    const rows = this.entries()
      .map(
        (e) =>
          `<tr>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;text-align:left">${this.entryDate(e.date)}${e.note ? ' · ' + e.note : ''}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right;color:#8E3524">${e.gave > 0 ? this.money(e.gave) : '—'}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right;color:#1F5A41">${e.received > 0 ? this.money(e.received) : '—'}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right">${e.runningBalance < 0 ? '−' : ''}${this.money(this.absolute(e.runningBalance))}</td>
          </tr>`,
      )
      .join('');

    const generatedAt = this.i18n.formatDate(new Date(), 'long');
    const balLabel =
      p.balance === 0
        ? this.i18n.t('personDetail.settled')
        : p.balance > 0
          ? this.i18n.t('personDetail.theyOweYou')
          : this.i18n.t('personDetail.youOweThem');

    const html = `<div style="width:700px;padding:24px;background:#ffffff;color:#1C2622;font-family:'DM Sans','Noto Sans Bengali',system-ui,sans-serif">
      <div style="background:#0F2A24;color:#F6F2EA;padding:20px 24px;border-radius:10px;display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px">
        <div>
          <div style="font-family:Georgia,serif;font-size:24px;font-weight:700;color:#F6F2EA">Hisab</div>
          <div style="font-size:12px;color:#D9CFB8;margin-top:4px">${p.name}${p.phone ? ' · ' + p.phone : ''}</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#D9CFB8">${generatedAt}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px">
        <div style="border:1.5px solid #B5AA92;background:#FBF8F2;border-radius:8px;padding:12px 14px">
          <div style="font-size:11px;font-weight:600;color:#55605B;margin-bottom:4px">${this.i18n.t('personDetail.gave')}</div>
          <div style="font-size:16px;font-weight:700;color:#8E3524">${this.money(this.totalGave())}</div>
        </div>
        <div style="border:1.5px solid #B5AA92;background:#FBF8F2;border-radius:8px;padding:12px 14px">
          <div style="font-size:11px;font-weight:600;color:#55605B;margin-bottom:4px">${this.i18n.t('personDetail.received')}</div>
          <div style="font-size:16px;font-weight:700;color:#1F5A41">${this.money(this.totalReceived())}</div>
        </div>
        <div style="border:1.5px solid #B5AA92;background:#FBF8F2;border-radius:8px;padding:12px 14px">
          <div style="font-size:11px;font-weight:600;color:#55605B;margin-bottom:4px">${balLabel}</div>
          <div style="font-size:16px;font-weight:700;color:${p.balance >= 0 ? '#1F5A41' : '#8E3524'}">${p.balance < 0 ? '−' : ''}${this.money(this.absolute(p.balance))}</div>
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12.5px;border:1.5px solid #9E947E">
        <thead>
          <tr style="background:#EAE3D2;font-weight:700;color:#1C2622;font-size:11px">
            <th style="padding:10px 12px;border:1px solid #C8BEA8;text-align:left">${this.i18n.t('common.date')}</th>
            <th style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right">${this.i18n.t('personDetail.gave')}</th>
            <th style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right">${this.i18n.t('personDetail.received')}</th>
            <th style="padding:10px 12px;border:1px solid #C8BEA8;text-align:right">${this.i18n.t('personDetail.balance')}</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr style="font-weight:700;background:#EAE3D2;font-size:13px">
            <td style="padding:10px 12px;border:1px solid #C8BEA8;border-top:2px solid #9E947E">${this.i18n.t('common.total')}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;border-top:2px solid #9E947E;text-align:right;color:#8E3524">${this.money(this.totalGave())}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;border-top:2px solid #9E947E;text-align:right;color:#1F5A41">${this.money(this.totalReceived())}</td>
            <td style="padding:10px 12px;border:1px solid #C8BEA8;border-top:2px solid #9E947E;text-align:right">${p.balance < 0 ? '−' : ''}${this.money(this.absolute(p.balance))}</td>
          </tr>
        </tfoot>
      </table>
    </div>`;

    this.notify.showLoading('Generating PDF...');
    try {
      const mod = await import('html2pdf.js');
      const html2pdf = mod.default;
      const safeName = p.name.trim().replace(/[^a-zA-Z0-9\u0980-\u09FF]+/g, '-');
      await html2pdf()
        .set({
          margin: 10,
          filename: `${safeName}-hisab-statement.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        })
        .from(html)
        .save();
    } finally {
      this.notify.hideLoading();
    }
  }
}
