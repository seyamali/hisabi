export const paisaToTaka = (paisa: number): number => paisa / 100;

export const takaToPaisa = (taka: number): number => Math.round(taka * 100);

export const formatTaka = (paisa: number): string =>
  '৳' + (paisa / 100).toLocaleString('en-BD', { maximumFractionDigits: 2 });
