export type TemplateKey = 'AFTER_SAVE' | 'AFTER_SAVE_GAVE' | 'AFTER_SAVE_RECEIVED' | 'REMINDER' | 'REMINDER_OWE';
export type TemplateLang = 'bn' | 'en';

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  AFTER_SAVE: 'After-save message',
  AFTER_SAVE_GAVE: 'After-save (Gave)',
  AFTER_SAVE_RECEIVED: 'After-save (Received)',
  REMINDER: 'Reminder (They owe you)',
  REMINDER_OWE: 'Reminder (You owe them)',
};

export const DEFAULT_TEMPLATES: Record<TemplateKey, Record<TemplateLang, string>> = {
  AFTER_SAVE: {
    bn: 'আসসালামু আলাইকুম {name} ভাই, আপনার থেকে {amount} টাকা পেলাম। নতুন ব্যালেন্স {balance} টাকা। তারিখ: {date}',
    en: '{name}: {amount} added. New balance: {balance}. Date: {date}.',
  },
  AFTER_SAVE_GAVE: {
    bn: 'আসসালামু আলাইকুম {name} ভাই, আপনাকে {amount} টাকা দিলাম। {balanceText} তারিখ: {date}',
    en: 'Assalamu Alaikum {name} Bhai, I gave you {amount}. {balanceText} Date: {date}.',
  },
  AFTER_SAVE_RECEIVED: {
    bn: 'আসসালামু আলাইকুম {name} ভাই, আপনার থেকে {amount} টাকা পেলাম। {balanceText} তারিখ: {date}',
    en: 'Assalamu Alaikum {name} Bhai, I received {amount} from you. {balanceText} Date: {date}.',
  },
  REMINDER: {
    bn: 'আসসালামু আলাইকুম {name} ভাই, আপনার কাছে মোট {balance} টাকা বাকি আছে।',
    en: 'Assalamu Alaikum {name} Bhai, your balance is {balance}.',
  },
  REMINDER_OWE: {
    bn: 'আসসালামু আলাইকুম {name} ভাই, আমার কাছে আপনি মোট {balance} টাকা পাবেন।',
    en: 'Assalamu Alaikum {name} Bhai, I owe you {balance}.',
  },
};

export function renderTemplate(
  key: TemplateKey,
  lang: TemplateLang,
  vars: {
    name: string;
    amount?: number;
    balance?: number;
    balanceText?: string;
    date?: string;
    note?: string;
  },
  customTemplates?: Partial<Record<string, { bn?: string; en?: string }>>,
): string {
  const raw = customTemplates?.[key]?.[lang] ?? DEFAULT_TEMPLATES[key][lang];
  const format = (paisa: number) => '৳' + (paisa / 100).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 2,
  });
  return raw
    .replaceAll('{name}', vars.name)
    .replaceAll('{amount}', format(vars.amount ?? 0))
    .replaceAll('{balance}', format(Math.abs(vars.balance ?? 0)))
    .replaceAll('{balanceText}', vars.balanceText ?? format(Math.abs(vars.balance ?? 0)))
    .replaceAll('{date}', vars.date ?? '')
    .replaceAll('{note}', vars.note ?? '');
}
