import { addDays, differenceInCalendarDays, format, isValid, parse, parseISO, startOfWeek } from 'date-fns';

// Local-time formatting on purpose: toISOString() shifts dates to the previous day or month east of UTC.
export const toApiDate = (date: Date) => format(date, 'yyyy-MM-dd');
export const toApiMonth = (date: Date) => format(date, 'yyyy-MM');
export const toApiTime = (date: Date) => format(date, 'HH:mm');

export const formatDay = (date: Date) => format(date, 'EEE, d MMM yyyy');

/** Format a date string from the API, or return it unchanged when it cannot be parsed. */
export const formatApiDate = (value?: string) => {
  if (!value) return '—';
  const date = parseISO(value);
  return isValid(date) ? format(date, 'd MMM yyyy') : value;
};

/** Read a YYYY-MM-DD day, for example from the URL. Returns null when it is not a real date. */
export const parseDay = (value: string | null): string | null =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value)) ? value : null;

/** Read an HH:mm time. Returns null when it is not a real time. */
export const parseTime = (value: unknown): Date | null => {
  if (typeof value !== 'string') return null;
  const time = parse(value, 'HH:mm', new Date());
  return isValid(time) ? time : null;
};

export const MAX_DAYS = 31;

/** Monday to Friday of the week that contains the date, as YYYY-MM-DD. */
export const weekdaysOf = (date: Date): string[] => {
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  return [0, 1, 2, 3, 4].map((offset) => toApiDate(addDays(monday, offset)));
};

/** Split YYYY-MM-DD days into runs of consecutive days, in date order. */
export const groupConsecutive = (days: string[]): string[][] => {
  const groups: string[][] = [];
  for (const day of [...new Set(days)].sort()) {
    const group = groups[groups.length - 1];
    if (group && differenceInCalendarDays(parseISO(day), parseISO(group[group.length - 1])) === 1) group.push(day);
    else groups.push([day]);
  }
  return groups;
};

/** Minutes between two times on the same day, or null when incomplete or not positive. */
export const minutesBetween = (from: Date | null, to: Date | null): number | null => {
  if (!from || !to || !isValid(from) || !isValid(to)) return null;
  const minutes = to.getHours() * 60 + to.getMinutes() - (from.getHours() * 60 + from.getMinutes());
  return minutes > 0 ? minutes : null;
};

export const formatMinutes = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours}h`, rest > 0 && `${rest}m`].filter(Boolean).join(' ');
};

export const pluralDays = (count: number) => `${count} day${count === 1 ? '' : 's'}`;
