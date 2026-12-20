import { PaymentMethod } from '../types/gym';

export const CLIENT_PAYMENT_METHODS: { id: PaymentMethod; label: string; hint: string }[] = [
  { id: 'fonepay', label: 'Fonepay', hint: 'Scan Owner QR or pay via Fonepay merchant' },
  { id: 'esewa', label: 'eSewa', hint: 'Transfer to Owner eSewa ID' },
  { id: 'khalti', label: 'Khalti', hint: 'Transfer to Owner Khalti ID' },
  { id: 'cash', label: 'Cash', hint: 'Pay at front desk / trainer upon pickup' },
];

export function formatPaymentMethod(method: PaymentMethod): string {
  switch (method) {
    case 'fonepay':
      return 'Fonepay';
    case 'esewa':
      return 'eSewa';
    case 'khalti':
      return 'Khalti';
    case 'qr':
      return 'QR Pay';
    case 'bank':
      return 'Bank';
    default:
      return 'Cash';
  }
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function weekStartISO(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMon);
  return dt.toISOString().slice(0, 10);
}

export function formatDurationSec(sec?: number): string {
  const total = Math.max(0, Math.round(sec ?? 0));
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}
