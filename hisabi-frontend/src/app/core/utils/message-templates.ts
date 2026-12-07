import { formatTaka } from './money';

export type TemplateKey =
  | 'GIVEN_REMINDER'
  | 'GIVEN_OVERDUE'
  | 'GIVEN_RECEIVED'
  | 'TAKEN_REMINDER'
  | 'TAKEN_PAID';

export type TemplateLang = 'bn' | 'en';

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  GIVEN_REMINDER: 'Upcoming due',
  GIVEN_OVERDUE: 'Overdue reminder',
  GIVEN_RECEIVED: 'Payment received',
  TAKEN_REMINDER: 'Promise to repay',
  TAKEN_PAID: 'Repayment sent',
};

export const DEFAULT_TEMPLATES: Record<TemplateKey, Record<TemplateLang, string>> = {
  GIVEN_REMINDER: {
    bn: 'Assalamu Alaikum {name}, apnar kache amar {amount} taka pawna ache. Subidhamoto porishodh korben. Dhonnobad.',
    en: 'Hi {name}, a friendly reminder that {amount} is outstanding. Please repay when convenient. Thank you.',
  },
  GIVEN_OVERDUE: {
    bn: 'Assalamu Alaikum {name}, apnar kache amar {amount} taka pawna ache, jar tarikh {dueDate} chilo. Onugroho kore taratari porishodh korben.',
    en: 'Hi {name}, {amount} was due on {dueDate}. Please arrange repayment soon. Thank you.',
  },
  GIVEN_RECEIVED: {
    bn: '{name}, apnar {amount} taka peyechi. Dhonnobad.',
    en: 'Hi {name}, I received {amount}. Thank you.',
  },
  TAKEN_REMINDER: {
    bn: 'Assalamu Alaikum {name}, apnar kache theke neya {amount} taka ami {dueDate} er moddhe ferot debo, InshaAllah.',
    en: 'Hi {name}, I will repay the {amount} I owe you by {dueDate}.',
  },
  TAKEN_PAID: {
    bn: '{name}, apnake {amount} taka ferot dilam. Dhonnobad.',
    en: 'Hi {name}, I have repaid {amount}. Thank you.',
  },
};

export function renderTemplate(
  key: TemplateKey,
  lang: TemplateLang,
  vars: { name: string; outstandingPaisa: number; loanAmountPaisa: number; dueDate?: string },
): string {
  const custom = loadCustomTemplates();
  const raw = custom?.[key]?.[lang] ?? DEFAULT_TEMPLATES[key][lang];
  const dueFormatted = vars.dueDate
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(vars.dueDate))
    : 'soon';

  return raw
    .replaceAll('{name}', vars.name)
    .replaceAll('{amount}', formatTaka(vars.outstandingPaisa))
    .replaceAll('{loanAmount}', formatTaka(vars.loanAmountPaisa))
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
