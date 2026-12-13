import { useState } from 'react';
import { getErrorMessage, isUnauthorized, isUncertain } from '../services/apiClient';

export interface BatchItem {
  label: string;
  /** The YYYY-MM-DD days this request covers. */
  days: string[];
  send: () => Promise<unknown>;
}

export interface BatchOutcome {
  label: string;
  error?: string;
}

/** Send requests one at a time and record the result of each, so a partial failure is visible. */
export const useBatch = () => {
  const [outcomes, setOutcomes] = useState<BatchOutcome[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  /** Resolves to the days that still need registering, or null when the session ended. */
  const run = async (items: BatchItem[]): Promise<string[] | null> => {
    const done: BatchOutcome[] = [];
    const remaining: string[] = [];
    setOutcomes([]);
    setIsRunning(true);
    for (const { label, days, send } of items) {
      try {
        await send();
        done.push({ label });
      } catch (error) {
        if (isUnauthorized(error)) return null; // The app is already showing the sign-in page.
        remaining.push(...days);
        done.push({
          label,
          error: isUncertain(error)
            ? 'EZ did not confirm this. It may already be registered, so check Requests before trying again.'
            : await getErrorMessage(error, 'Could not register. Try again.'),
        });
      }
      setOutcomes([...done]);
    }
    setIsRunning(false);
    return remaining;
  };

  return { outcomes, isRunning, run, reset: () => setOutcomes([]) };
};
