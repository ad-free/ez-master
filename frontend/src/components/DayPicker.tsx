import { useState } from 'react';
import { Box, Button, Chip, FormHelperText, Typography } from '@mui/material';
import { addDays, format, parseISO, startOfMonth } from 'date-fns';
import MonthCalendar from './MonthCalendar';
import { useTimecard } from '../hooks/useTimecard';
import { formatDay, toApiDate, weekdaysOf } from '../utils/dates';

interface DayPickerProps {
  /** Selected days as YYYY-MM-DD, in date order. */
  days: string[];
  onChange: (days: string[]) => void;
  error?: string;
  disabled: boolean;
}

/** Click days to select them; the timecard shows what is already registered. */
const DayPicker = ({ days, onChange, error, disabled }: DayPickerProps) => {
  const [month, setMonth] = useState(() => startOfMonth(days[0] ? parseISO(days[0]) : new Date()));
  const { eventsByDate, error: timecardError, isLoading } = useTimecard(month);

  const today = new Date();
  const todayKey = toApiDate(today);
  const shortcuts = [
    { label: 'Today', days: [todayKey] },
    { label: 'Tomorrow', days: [toApiDate(addDays(today, 1))] },
    { label: 'This week', days: weekdaysOf(today).filter((day) => day >= todayKey) },
    { label: 'Next week', days: weekdaysOf(addDays(today, 7)) },
  ].filter((shortcut) => shortcut.days.length > 0);

  const add = (more: string[]) => {
    onChange([...new Set([...days, ...more])].sort());
    setMonth(startOfMonth(parseISO(more[0])));
  };

  const toggle = (day: string) =>
    onChange(days.includes(day) ? days.filter((other) => other !== day) : [...days, day].sort());

  return (
    <Box role="group" aria-labelledby="day-picker-label" sx={{ minWidth: 0 }}>
      <Typography id="day-picker-label" variant="subtitle2">Days</Typography>
      <Typography variant="body2" color="text.secondary">Click each day you want. Click again to remove it.</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, my: 1.5 }}>
        {shortcuts.map((shortcut) => (
          <Button key={shortcut.label} size="small" variant="outlined" disabled={disabled} onClick={() => add(shortcut.days)}>
            {shortcut.label}
          </Button>
        ))}
      </Box>

      <MonthCalendar
        compact
        month={month}
        onMonthChange={(date) => setMonth(startOfMonth(date))}
        selected={days}
        onDayClick={toggle}
        eventsByDate={eventsByDate}
        isLoading={isLoading}
        disabled={disabled}
      />
      {timecardError && <FormHelperText>Your timecard could not be loaded. You can still choose days.</FormHelperText>}
      {error && <FormHelperText error role="alert">{error}</FormHelperText>}

      {days.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 2 }}>
          {days.map((day) => (
            <Chip
              key={day}
              size="small"
              label={format(parseISO(day), 'EEE d MMM')}
              title={formatDay(parseISO(day))}
              disabled={disabled}
              onDelete={() => toggle(day)}
            />
          ))}
          <Button size="small" disabled={disabled} onClick={() => onChange([])}>Clear</Button>
        </Box>
      )}
    </Box>
  );
};

export default DayPicker;
