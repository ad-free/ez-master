import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { parseISO } from 'date-fns';
import BatchResults from './BatchResults';
import DayPicker from './DayPicker';
import FormCard from './FormCard';
import { useBatch } from '../hooks/useBatch';
import { apiClient } from '../services/apiClient';
import { formatDay, groupConsecutive, MAX_DAYS, parseDay, pluralDays } from '../utils/dates';

const REASONS = [
  'WFH as planned',
  'Personal matters',
  'Health reasons',
  'Family emergency',
  'Weather conditions',
];

const WFHRegistrationForm = () => {
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => {
    const day = parseDay(params.get('day'));
    return { days: day ? [day] : [], reason: REASONS[0] };
  });
  const [errors, setErrors] = useState<{ days?: string; reason?: string }>({});
  const { outcomes, isRunning, run, reset } = useBatch();

  const update = (changes: Partial<typeof form>) => {
    setForm((prev) => ({ ...prev, ...changes }));
    setErrors({});
    reset();
  };

  // The API takes date ranges, so days next to each other go in one request.
  const ranges = groupConsecutive(form.days);

  const handleSubmit = async () => {
    const reason = form.reason.trim();
    const newErrors: typeof errors = {};
    if (form.days.length === 0) newErrors.days = 'Choose at least one day';
    if (form.days.length > MAX_DAYS) newErrors.days = `Choose ${MAX_DAYS} days or fewer`;
    if (!reason) newErrors.reason = 'Enter a reason';
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const remaining = await run(
      ranges.map((days) => {
        const first = days[0];
        const last = days[days.length - 1];
        return {
          label: [...new Set([first, last])].map((day) => formatDay(parseISO(day))).join(' – '),
          days,
          send: () => apiClient.registerWFH({ from_date: first, to_date: last, reason }),
        };
      })
    );
    if (remaining) setForm((prev) => ({ ...prev, days: remaining }));
  };

  return (
    <FormCard wide onSubmit={handleSubmit}>
      <DayPicker days={form.days} onChange={(days) => update({ days })} error={errors.days} disabled={isRunning} />

      <Stack spacing={3}>
        <div>
          <TextField
            fullWidth
            multiline
            minRows={2}
            id="wfh-reason"
            label="Reason"
            value={form.reason}
            disabled={isRunning}
            error={!!errors.reason}
            helperText={errors.reason}
            onChange={(e) => update({ reason: e.target.value })}
          />
          <Box role="group" aria-label="Common reasons" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
            {REASONS.map((reason) => (
              <Button key={reason} size="small" variant="outlined" disabled={isRunning} onClick={() => update({ reason })}>
                {reason}
              </Button>
            ))}
          </Box>
        </div>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="body2" color="text.secondary" aria-live="polite">
            {form.days.length === 0
              ? 'No days selected'
              : `${pluralDays(form.days.length)}${ranges.length > 1 ? `, sent as ${ranges.length} requests` : ''}`}
          </Typography>
          <Button type="submit" variant="contained" size="large" loading={isRunning}>Register WFH</Button>
        </Box>

        <BatchResults outcomes={outcomes} isRunning={isRunning} />
      </Stack>
    </FormCard>
  );
};

export default WFHRegistrationForm;
