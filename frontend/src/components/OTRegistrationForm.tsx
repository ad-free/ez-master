import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, FormControlLabel, FormHelperText, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { addHours, format, isSameDay, isValid, parseISO } from 'date-fns';
import BatchResults from './BatchResults';
import DayPicker from './DayPicker';
import FormCard from './FormCard';
import { useBatch } from '../hooks/useBatch';
import { apiClient } from '../services/apiClient';
import { formatDay, formatMinutes, MAX_DAYS, minutesBetween, parseDay, pluralDays, toApiTime } from '../utils/dates';
import { loadLastOvertime, saveLastOvertime, type OvertimeDetails } from '../utils/lastOvertime';

interface Hours {
  fromTime: Date | null;
  toTime: Date | null;
}

interface HoursFieldsProps extends Hours {
  label: string;
  disabled: boolean;
  showError: boolean;
  size?: 'small' | 'medium';
  onChange: (hours: Hours) => void;
}

const HoursFields = ({ label, fromTime, toTime, disabled, showError, size = 'medium', onChange }: HoursFieldsProps) => {
  const textField = { fullWidth: true, size, error: showError && minutesBetween(fromTime, toTime) === null };
  return (
    <Box role="group" aria-label={label} sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
      <TimePicker
        label="From"
        ampm={false}
        value={fromTime}
        disabled={disabled}
        onChange={(value) => onChange({ fromTime: value, toTime })}
        slotProps={{ textField }}
      />
      <TimePicker
        label="To"
        ampm={false}
        value={toTime}
        disabled={disabled}
        onChange={(value) => onChange({ fromTime, toTime: value })}
        slotProps={{ textField }}
      />
    </Box>
  );
};

interface FormState extends OvertimeDetails {
  days: string[];
  differs: boolean;
  /** Hours for single days, by YYYY-MM-DD. Days without an entry use the shared hours. */
  perDay: Record<string, Hours>;
}

const OTRegistrationForm = () => {
  const [params] = useSearchParams();
  const [form, setForm] = useState<FormState>(() => {
    const day = parseDay(params.get('day'));
    return { ...loadLastOvertime(), days: day ? [day] : [], differs: false, perDay: {} };
  });
  const [errors, setErrors] = useState<{ days?: string; hours?: string; reason?: string }>({});
  const { outcomes, isRunning, run, reset } = useBatch();

  const update = (changes: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...changes }));
    setErrors({});
    reset();
  };

  const { fromTime, toTime, days } = form;
  const showPerDay = form.differs && days.length > 1;
  const hoursFor = (day: string): Hours => (showPerDay && form.perDay[day]) || { fromTime, toTime };
  const minutesByDay = days.map((day) => {
    const hours = hoursFor(day);
    return minutesBetween(hours.fromTime, hours.toTime);
  });
  const hasAllHours = minutesByDay.every((minutes) => minutes !== null);
  const totalMinutes = minutesByDay.reduce<number>((sum, minutes) => sum + (minutes ?? 0), 0);

  const handleSubmit = async () => {
    const reason = form.reason.trim();
    const newErrors: typeof errors = {};
    if (days.length === 0) newErrors.days = 'Choose at least one day';
    if (days.length > MAX_DAYS) newErrors.days = `Choose ${MAX_DAYS} days or fewer`;
    if (!hasAllHours) newErrors.hours = 'Enter a start time and a later end time. Overnight overtime is not supported here.';
    if (!reason) newErrors.reason = 'Enter a reason';
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    // One request per day: the API stops at the first failure without saying which days were registered.
    const remaining = await run(
      days.map((day) => {
        const hours = hoursFor(day);
        const from = toApiTime(hours.fromTime!);
        const to = toApiTime(hours.toTime!);
        return {
          label: `${formatDay(parseISO(day))}, ${from}–${to}`,
          days: [day],
          send: () =>
            apiClient.registerOT({
              from_date: day,
              to_date: day,
              from_time: from,
              to_time: to,
              ot_type: form.otType,
              ot_benefit_type: form.benefit,
              reason,
            }),
        };
      })
    );
    if (!remaining) return;
    if (remaining.length < days.length) {
      const usual = showPerDay && minutesBetween(fromTime, toTime) === null ? hoursFor(days[0]) : { fromTime, toTime };
      saveLastOvertime({ ...usual, otType: form.otType, benefit: form.benefit, reason });
    }
    setForm((prev) => {
      // One remaining day hides the per-day rows, so move its own hours into the shared fields.
      const only = remaining.length === 1 && prev.differs ? prev.perDay[remaining[0]] : undefined;
      return { ...prev, ...only, days: remaining, ...(remaining.length < 2 && { differs: false, perDay: {} }) };
    });
  };

  return (
    <FormCard wide onSubmit={handleSubmit}>
      <DayPicker days={days} onChange={(next) => update({ days: next })} error={errors.days} disabled={isRunning} />

      <Stack spacing={3}>
        <div>
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>{showPerDay ? 'Usual hours' : 'Hours on each day'}</Typography>
          <HoursFields
            label="Hours"
            fromTime={fromTime}
            toTime={toTime}
            disabled={isRunning}
            showError={!!errors.hours && !showPerDay}
            onChange={update}
          />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
            {[1, 2, 3, 4].map((hours) => {
              const end = fromTime && isValid(fromTime) ? addHours(fromTime, hours) : null;
              return (
                <Button
                  key={hours}
                  size="small"
                  variant="outlined"
                  aria-label={`End ${hours} hour${hours > 1 ? 's' : ''} after the start`}
                  disabled={isRunning || !end || !isSameDay(end, fromTime!)}
                  onClick={() => update({ toTime: end })}
                >
                  +{hours}h
                </Button>
              );
            })}
          </Box>

          {days.length > 1 && (
            <FormControlLabel
              sx={{ mt: 1 }}
              control={<Switch checked={form.differs} disabled={isRunning} onChange={(e) => update({ differs: e.target.checked })} />}
              label="Different hours on some days"
            />
          )}
          {showPerDay && (
            <Stack spacing={1.5} sx={{ mt: 1.5 }}>
              {days.map((day) => (
                <Box key={day} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '96px 1fr' }, gap: 1, alignItems: 'center' }}>
                  <Typography variant="body2">{format(parseISO(day), 'EEE d MMM')}</Typography>
                  <HoursFields
                    label={`Hours on ${formatDay(parseISO(day))}`}
                    size="small"
                    {...hoursFor(day)}
                    disabled={isRunning}
                    showError={!!errors.hours}
                    onChange={(hours) => update({ perDay: { ...form.perDay, [day]: hours } })}
                  />
                </Box>
              ))}
            </Stack>
          )}
          {errors.hours && <FormHelperText error role="alert">{errors.hours}</FormHelperText>}
        </div>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <TextField
            select
            fullWidth
            id="ot-type"
            label="Overtime type"
            value={form.otType}
            disabled={isRunning}
            onChange={(e) => update({ otType: e.target.value as FormState['otType'] })}
          >
            <MenuItem value="PLAN">Planned</MenuItem>
            <MenuItem value="ADDITIONAL">Additional</MenuItem>
          </TextField>
          <TextField
            select
            fullWidth
            id="ot-benefit"
            label="Benefit"
            value={form.benefit}
            disabled={isRunning}
            onChange={(e) => update({ benefit: e.target.value as FormState['benefit'] })}
          >
            <MenuItem value="DILIGENCE">Diligence</MenuItem>
            <MenuItem value="COMPENSATION">Compensation</MenuItem>
            <MenuItem value="SALARY">Salary</MenuItem>
          </TextField>
        </Box>

        <TextField
          fullWidth
          multiline
          minRows={2}
          id="ot-reason"
          label="Reason"
          value={form.reason}
          disabled={isRunning}
          error={!!errors.reason}
          helperText={errors.reason}
          onChange={(e) => update({ reason: e.target.value })}
        />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="body2" color="text.secondary" aria-live="polite">
            {days.length === 0
              ? 'No days selected'
              : `${pluralDays(days.length)}${hasAllHours ? `, ${formatMinutes(totalMinutes)} total` : ''}`}
          </Typography>
          <Button type="submit" variant="contained" size="large" loading={isRunning}>Register overtime</Button>
        </Box>

        <BatchResults outcomes={outcomes} isRunning={isRunning} />
      </Stack>
    </FormCard>
  );
};

export default OTRegistrationForm;
