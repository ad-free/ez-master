import { Box, Button, ButtonBase, IconButton, LinearProgress, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, startOfMonth } from 'date-fns';
import type { CalendarEvent } from '../types/api';
import { formatDay, toApiDate } from '../utils/dates';
import { KINDS, kindOf } from '../utils/timecard';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Dot = ({ color }: { color: string }) => (
  <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
);

interface MonthCalendarProps {
  /** First day of the month shown. */
  month: Date;
  /** Receives any day in the month to show. */
  onMonthChange: (date: Date) => void;
  /** Selected days as YYYY-MM-DD. */
  selected: string[];
  onDayClick: (day: string) => void;
  eventsByDate: Map<string, CalendarEvent[]>;
  isLoading: boolean;
  /** Dots only, for use inside a form. */
  compact?: boolean;
  disabled?: boolean;
}

const MonthCalendar = ({
  month, onMonthChange, selected, onDayClick, eventsByDate, isLoading, compact = false, disabled = false,
}: MonthCalendarProps) => {
  const todayKey = toApiDate(new Date());
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const leading = getDay(days[0]);
  const trailing = 6 - getDay(days[days.length - 1]);

  return (
    <div>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
        <Typography component="h2" variant={compact ? 'subtitle1' : 'h6'} aria-live="polite" sx={{ flexGrow: 1, fontWeight: 600 }}>
          {format(month, 'MMMM yyyy')}
        </Typography>
        {!compact && (
          <Button size="small" variant="outlined" color="inherit" onClick={() => onMonthChange(new Date())}>Today</Button>
        )}
        <IconButton aria-label="Previous month" onClick={() => onMonthChange(addMonths(month, -1))}><ChevronLeft /></IconButton>
        <IconButton aria-label="Next month" onClick={() => onMonthChange(addMonths(month, 1))}><ChevronRight /></IconButton>
      </Box>

      <Box sx={{ height: 4, mb: 1 }}>{isLoading && <LinearProgress aria-label="Loading timecard" />}</Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', mb: 0.5 }}>
        {WEEKDAYS.map((weekday) => (
          <Typography key={weekday} variant="caption" align="center" color="text.secondary" sx={{ fontWeight: 600 }}>
            {weekday}
          </Typography>
        ))}
      </Box>

      {/* 1px gaps over the divider colour draw the grid lines. */}
      <Box
        sx={{
          display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '1px',
          bgcolor: 'divider', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden',
        }}
      >
        {leading > 0 && <Box sx={{ gridColumn: `span ${leading}`, bgcolor: 'grey.50' }} />}
        {days.map((day) => {
          const key = toApiDate(day);
          const events = eventsByDate.get(key) ?? [];
          const isToday = key === todayKey;
          const isSelected = selected.includes(key);
          return (
            <ButtonBase
              key={key}
              disabled={disabled}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={[formatDay(day), ...events.map((event) => `${kindOf(event).label}: ${event.Title}`)].join(', ')}
              onClick={() => onDayClick(key)}
              sx={{
                minHeight: compact ? 52 : { xs: 60, sm: 96 },
                p: compact ? 0.5 : { xs: 0.5, sm: 0.75 },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                justifyContent: 'flex-start',
                gap: 0.5,
                textAlign: 'left',
                bgcolor: 'background.paper',
                '&:hover': { bgcolor: 'grey.100' },
                // Layered over white, because the grid behind the cells is the divider colour.
                ...(isSelected && {
                  backgroundImage: (theme) =>
                    `linear-gradient(${alpha(theme.palette.primary.main, 0.12)}, ${alpha(theme.palette.primary.main, 0.12)})`,
                  boxShadow: (theme) => `inset 0 0 0 2px ${theme.palette.primary.main}`,
                }),
                '&.Mui-focusVisible': { outline: 3, outlineColor: 'primary.light', outlineOffset: -3 },
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  alignSelf: compact ? 'center' : { xs: 'center', sm: 'flex-start' }, typography: 'body2',
                  ...(isToday && { bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 600 }),
                }}
              >
                {format(day, 'd')}
              </Box>
              <Box
                component="span"
                sx={{
                  display: 'flex', gap: 0.5, minWidth: 0,
                  flexDirection: compact ? 'row' : { xs: 'row', sm: 'column' },
                  justifyContent: compact ? 'center' : { xs: 'center', sm: 'flex-start' },
                }}
              >
                {events.map((event, i) => (
                  <Box component="span" key={i} sx={{ display: 'flex', alignItems: { xs: 'center', sm: 'baseline' }, gap: 0.5, minWidth: 0 }}>
                    <Dot color={kindOf(event).color} />
                    {!compact && (
                      <Typography
                        component="span"
                        variant="caption"
                        sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0, lineHeight: 1.4, overflowWrap: 'anywhere' }}
                      >
                        {event.Title}
                      </Typography>
                    )}
                  </Box>
                ))}
              </Box>
            </ButtonBase>
          );
        })}
        {trailing > 0 && <Box sx={{ gridColumn: `span ${trailing}`, bgcolor: 'grey.50' }} />}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, mt: 1.5 }}>
        {Object.values(KINDS).map((kind) => (
          <Box key={kind.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Dot color={kind.color} />
            <Typography variant="caption" color="text.secondary">{kind.label}</Typography>
          </Box>
        ))}
      </Box>
    </div>
  );
};

export default MonthCalendar;
