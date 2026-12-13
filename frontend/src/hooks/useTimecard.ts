import { useEffect, useMemo, useRef, useState } from 'react';
import { endOfMonth, format } from 'date-fns';
import { apiClient, getErrorMessage } from '../services/apiClient';
import type { CalendarDayData } from '../types/api';
import { toApiDate } from '../utils/dates';

/** Load the timecard for a month. Months already seen are kept until the page is left. */
export const useTimecard = (month: Date) => {
  const [data, setData] = useState<CalendarDayData[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, CalendarDayData[]>());

  useEffect(() => {
    const key = format(month, 'yyyy-MM');
    const cached = cache.current.get(key);
    setError('');
    setData(cached ?? null);
    if (cached) return;

    let stale = false;
    apiClient
      .getCalendarData(`${toApiDate(month)}T00:00:00.000Z`, `${toApiDate(endOfMonth(month))}T00:00:00.000Z`)
      .then((days) => {
        cache.current.set(key, days);
        if (!stale) setData(days);
      })
      .catch(async (err: unknown) => {
        const message = await getErrorMessage(err, 'Could not load your timecard.');
        if (!stale) setError(message);
      });
    return () => {
      stale = true;
    };
  }, [month, attempt]);

  const eventsByDate = useMemo(
    () => new Map((data ?? []).map((day) => [day.Date, Array.isArray(day.Data) ? day.Data : []])),
    [data]
  );

  return { eventsByDate, error, isLoading: data === null && !error, retry: () => setAttempt((n) => n + 1) };
};
