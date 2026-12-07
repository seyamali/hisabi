/**
 * Returns the start of "today" (00:00:00.000) in Asia/Dhaka (+06:00) as a UTC Date.
 */
export function getDhakaTodayStart(now = new Date()): Date {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateStr = formatter.format(now); // YYYY-MM-DD in Asia/Dhaka
  return new Date(`${dateStr}T00:00:00.000+06:00`);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
