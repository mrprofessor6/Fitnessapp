import { CalendarMode } from '../types/gym';

// Accurate BS month day counts for BS 2075 to 2090 (covers ~2018 to ~2034 AD)
const BS_MONTH_DAYS: Record<number, number[]> = {
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2084: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2086: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2088: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2089: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2090: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
};

// Anchor: 2075-01-01 BS == 2018-04-14 AD
const BS_EPOCH_AD = Date.UTC(2018, 3, 14);
const BS_START_YEAR = 2075;

const BS_MONTHS_NP = [
  'बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फागुन', 'चैत',
];

const BS_MONTHS_EN = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

const NP_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toNepaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => NP_DIGITS[Number(d)] ?? d);
}

export interface BSDate {
  year: number;
  month: number; // 1-12
  day: number;   // 1-32
}

export function adToBs(adIso: string): BSDate | null {
  const parts = adIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const targetUtc = Date.UTC(y, m - 1, d);
  let diffDays = Math.floor((targetUtc - BS_EPOCH_AD) / 86400000);
  if (diffDays < 0) return null;

  let bsYear = BS_START_YEAR;
  while (BS_MONTH_DAYS[bsYear]) {
    const months = BS_MONTH_DAYS[bsYear];
    for (let mi = 0; mi < 12; mi++) {
      if (diffDays < months[mi]) {
        return { year: bsYear, month: mi + 1, day: diffDays + 1 };
      }
      diffDays -= months[mi];
    }
    bsYear++;
  }
  return null;
}

export function formatBS(adIso: string, nepaliScript = true): string {
  const bs = adToBs(adIso);
  if (!bs) return adIso;
  if (nepaliScript) {
    return `${toNepaliDigits(bs.day)} ${BS_MONTHS_NP[bs.month - 1]} ${toNepaliDigits(bs.year)}`;
  }
  return `${bs.day} ${BS_MONTHS_EN[bs.month - 1]} ${bs.year}`;
}

export function formatAD(adIso: string): string {
  const parts = adIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return adIso;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatGymDate(adIso: string, mode: CalendarMode, nepaliScript = true): string {
  if (!adIso) return '—';
  return mode === 'BS' ? formatBS(adIso, nepaliScript) : formatAD(adIso);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7);
}

export function addDaysISO(adIso: string, days: number): string {
  const parts = adIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return adIso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return dt.toISOString().slice(0, 10);
}

export function addMonthsISO(adIso: string, months: number): string {
  const parts = adIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return adIso;
  const [y, m, d] = parts;
  const wholeMonths = Math.max(1, Math.round(months));
  const targetMonthIndex = m - 1 + wholeMonths;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, daysInTargetMonth);
  const dt = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
  return dt.toISOString().slice(0, 10);
}

export function daysRemaining(expiryIso: string): number {
  if (!expiryIso) return 0;
  const parts = expiryIso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const expUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const todayParts = todayISO().split('-').map(Number);
  const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  return Math.ceil((expUtc - todayUtc) / 86400000);
}

export function formatNPR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-IN')}`;
}
