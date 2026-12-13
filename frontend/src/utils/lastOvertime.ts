import { apiClient } from '../services/apiClient';
import type { RegisterOTRequest } from '../types/api';
import { parseTime, toApiTime } from './dates';

export interface OvertimeDetails {
  fromTime: Date | null;
  toTime: Date | null;
  otType: RegisterOTRequest['ot_type'];
  benefit: RegisterOTRequest['ot_benefit_type'];
  reason: string;
}

// Stored per user, so a shared browser never offers one person's entry to another.
const storageKey = () => `ez_last_ot_${apiClient.loadProfileFromStorage()?.ID ?? ''}`;

export const loadLastOvertime = (): OvertimeDetails => {
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey()) ?? '{}') ?? {};
  } catch {
    // Unreadable saved entry: start from an empty form.
  }
  return {
    fromTime: parseTime(saved.fromTime),
    toTime: parseTime(saved.toTime),
    otType: saved.otType === 'ADDITIONAL' ? 'ADDITIONAL' : 'PLAN',
    benefit: saved.benefit === 'COMPENSATION' || saved.benefit === 'SALARY' ? saved.benefit : 'DILIGENCE',
    reason: typeof saved.reason === 'string' ? saved.reason : '',
  };
};

/** Expects valid times. */
export const saveLastOvertime = ({ fromTime, toTime, ...rest }: OvertimeDetails) => {
  localStorage.setItem(
    storageKey(),
    JSON.stringify({ ...rest, fromTime: fromTime && toApiTime(fromTime), toTime: toTime && toApiTime(toTime) })
  );
};
