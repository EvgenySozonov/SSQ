/**
 * Приводит телефон к виду +7XXXXXXXXXX.
 * Принимает 8/7/10-значные номера, любые разделители. Неразбираемое возвращает как «+digits».
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) return `+7${digits.slice(1)}`;
  if (digits.length === 10) return `+7${digits}`;
  if (digits.length > 11 && digits.startsWith('7')) return `+7${digits.slice(1, 11)}`;
  return `+${digits}`;
}
