import { format, parseISO, isValid, addDays, getDay, getDate } from 'date-fns';
import { es } from 'date-fns/locale';

export function parseDateSafe(iso: string): Date {
  const parsed = parseISO(iso);
  return isValid(parsed) ? parsed : new Date();
}

export function formatSundayLong(iso: string): string {
  const d = parseDateSafe(iso);
  const text = format(d, "EEEE d 'de' MMMM 'de' yyyy", { locale: es });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatSundayShort(iso: string): string {
  const d = parseDateSafe(iso);
  const text = format(d, "d 'de' MMM", { locale: es });
  return text.replace('.', '');
}

export function formatMonthYear(iso: string): string {
  const d = parseDateSafe(iso);
  const text = format(d, "MMMM yyyy", { locale: es });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDayNumber(iso: string): string {
  return format(parseDateSafe(iso), 'dd');
}

export function isFirstSunday(iso: string): boolean {
  const d = parseDateSafe(iso);
  return getDay(d) === 0 && getDate(d) <= 7;
}

export function getNextSundayISO(from: Date = new Date()): string {
  const day = getDay(from); // 0 = Sunday
  const daysToAdd = day === 0 ? 0 : 7 - day;
  return format(addDays(from, daysToAdd), 'yyyy-MM-dd');
}

export function getFollowingSundayISO(iso: string): string {
  const d = parseDateSafe(iso);
  const day = getDay(d);
  const daysToAdd = day === 0 ? 7 : 7 - day;
  return format(addDays(d, daysToAdd), 'yyyy-MM-dd');
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
