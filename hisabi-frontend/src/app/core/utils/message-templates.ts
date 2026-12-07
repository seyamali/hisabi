import { formatTakaI18n } from '../i18n/format';

export type TemplateKey =
  | 'GIVEN_REMINDER'
  | 'GIVEN_OVERDUE'
  | 'GIVEN_PARTIAL'
  | 'GIVEN_RECEIVED'
  | 'TAKEN_REMINDER'
  | 'TAKEN_REMINDER_NO_DUE'
  | 'TAKEN_PARTIAL'
  | 'TAKEN_PAID';

export type TemplateLang = 'bn' | 'en';

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  GIVEN_REMINDER: 'Upcoming due (Lent)',
  GIVEN_OVERDUE: 'Overdue reminder (Lent)',
  GIVEN_PARTIAL: 'Partial payment received',
  GIVEN_RECEIVED: 'Full payment received',
  TAKEN_REMINDER: 'Promise to repay (with date)',
  TAKEN_REMINDER_NO_DUE: 'Promise to repay (no date)',
  TAKEN_PARTIAL: 'Partial repayment sent',
  TAKEN_PAID: 'Full repayment sent',
};


export const DEFAULT_TEMPLATES: Record<TemplateKey, Record<TemplateLang, string>> = {
  GIVEN_REMINDER: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছে আমার {amount} টাকা পাওনা আছে। সময় করে টাকাটা দিয়ে দিলে ভালো হয়। ধন্যবাদ।',
    en: 'Assalamu Alaikum {name}, apnar kache amar {amount} taka pawna ache. Shomoy kore takata diye dile bhalo hoy. Dhonnobad.',
  },
  GIVEN_OVERDUE: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার {amount} টাকা {dueDate} তারিখের মধ্যে দেওয়ার কথা ছিল। সময় হলে টাকাটা দিয়ে দেবেন। ধন্যবাদ।',
    en: 'Assalamu Alaikum {name}, apnar {amount} taka {dueDate} tarikh er moddhe dewar kotha chilo. Shomoy hole takata diye diben. Dhonnobad.',
  },
  GIVEN_PARTIAL: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছ থেকে {lastPayment} টাকা পেয়েছি। সব মিলিয়ে {repaidAmount} টাকা পেয়েছি, এখনো {amount} টাকা বাকি আছে।',
    en: 'Assalamu Alaikum {name}, apnar kach theke {lastPayment} taka peyechi. Shob miliye {repaidAmount} taka peyechi, ekhono {amount} taka baki ache.',
  },
  GIVEN_RECEIVED: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছ থেকে আমার পাওনা সম্পূর্ণ {loanAmount} টাকা পেয়েছি। এখন আর কোনো টাকা বাকি নেই। ধন্যবাদ।',
    en: 'Assalamu Alaikum {name}, apnar kach theke amar shompurno {loanAmount} taka peyechi. Ekhon ar kono taka baki nei. Dhonnobad.',
  },
  TAKEN_REMINDER: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছ থেকে {amount} টাকা নিয়েছি। ইনশাআল্লাহ {dueDate} তারিখের মধ্যে টাকাটা দিয়ে দেব।',
    en: 'Assalamu Alaikum {name}, apnar kach theke {amount} taka niyechi. InshaAllah {dueDate} tarikh er moddhe takata diye dibo.',
  },
  TAKEN_REMINDER_NO_DUE: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছ থেকে {amount} টাকা নিয়েছি। ইনশাআল্লাহ যত তাড়াতাড়ি সম্ভব টাকাটা দেওয়ার চেষ্টা করব।',
    en: 'Assalamu Alaikum {name}, apnar kach theke {amount} taka niyechi. InshaAllah joto taratari shombhob takata dewar cheshta korbo.',
  },
  TAKEN_PARTIAL: {
    bn: 'আসসালামু আলাইকুম {name}, আপনাকে {lastPayment} টাকা দিলাম। সব মিলিয়ে {repaidAmount} টাকা পরিশোধ করেছি, এখনো {amount} টাকা বাকি আছে।',
    en: 'Assalamu Alaikum {name}, apnake {lastPayment} taka dilam. Shob miliye {repaidAmount} taka porishodh korechi, ekhono {amount} taka baki ache.',
  },
  TAKEN_PAID: {
    bn: 'আসসালামু আলাইকুম {name}, আপনার কাছ থেকে নেওয়া সম্পূর্ণ {loanAmount} টাকা পরিশোধ করে দিয়েছি। এখন আর কোনো টাকা বাকি নেই। ধন্যবাদ।',
    en: 'Assalamu Alaikum {name}, apnar kach theke neya shompurno {loanAmount} taka porishodh kore diyechi. Ekhon ar kono taka baki nei. Dhonnobad.',
  },
};


export function renderTemplate(
  key: TemplateKey,
  lang: TemplateLang,
  vars: {
    name: string;
    outstandingPaisa: number;
    loanAmountPaisa: number;
    repaidAmountPaisa?: number;
    lastPaymentPaisa?: number;
    dueDate?: string;
  },
  customTemplates?: Partial<Record<string, { bn?: string; en?: string }>>,
): string {
  const custom = customTemplates ?? loadCustomTemplates();
  const raw = custom?.[key]?.[lang] ?? DEFAULT_TEMPLATES[key][lang];
  const dueFormatted = vars.dueDate
    ? new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'Asia/Dhaka',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(vars.dueDate))
    : '';

  return raw
    .replaceAll('{name}', vars.name)
    .replaceAll('{amount}', formatTakaI18n(vars.outstandingPaisa, lang))
    .replaceAll('{loanAmount}', formatTakaI18n(vars.loanAmountPaisa, lang))
    .replaceAll('{repaidAmount}', formatTakaI18n(vars.repaidAmountPaisa ?? 0, lang))
    .replaceAll(
      '{lastPayment}',
      formatTakaI18n(vars.lastPaymentPaisa ?? vars.repaidAmountPaisa ?? 0, lang),
    )
    .replaceAll('{dueDate}', dueFormatted);
}

function loadCustomTemplates(): Partial<Record<TemplateKey, Partial<Record<TemplateLang, string>>>> | null {
  try {
    const raw = localStorage.getItem('loan.templates');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
