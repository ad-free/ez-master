import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, List, ListItem, ListItemIcon, ListItemText, Paper, Stack, Typography } from '@mui/material';
import { HomeOutlined, Schedule } from '@mui/icons-material';
import { isSameMonth, parseISO, startOfMonth } from 'date-fns';
import MonthCalendar from './MonthCalendar';
import { useTimecard } from '../hooks/useTimecard';
import { formatDay, toApiDate } from '../utils/dates';
import { kindOf } from '../utils/timecard';

const TimecardCalendar = () => {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => toApiDate(new Date()));
  const { eventsByDate, error, isLoading, retry } = useTimecard(month);

  const goToMonth = (date: Date) => {
    const now = new Date();
    setMonth(startOfMonth(date));
    setSelected(toApiDate(isSameMonth(date, now) ? now : startOfMonth(date)));
  };

  const events = eventsByDate.get(selected) ?? [];

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 300px' }, gap: 2, alignItems: 'start' }}>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 3 }, borderRadius: 1.5 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={retry}>Try again</Button>}>
            {error}
          </Alert>
        )}
        <MonthCalendar
          month={month}
          onMonthChange={goToMonth}
          selected={[selected]}
          onDayClick={setSelected}
          eventsByDate={eventsByDate}
          isLoading={isLoading}
        />
      </Paper>

      <Paper variant="outlined" component="section" aria-label="Selected day" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 1.5 }}>
        <Box aria-live="polite">
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>{formatDay(parseISO(selected))}</Typography>
          {events.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {isLoading ? 'Loading…' : error ? 'Not available' : 'Nothing recorded for this day.'}
            </Typography>
          ) : (
            <List dense disablePadding sx={{ mt: 1 }}>
              {events.map((event, index) => {
                const { Icon, color, label } = kindOf(event);
                return (
                  <ListItem key={index} disableGutters>
                    <ListItemIcon sx={{ minWidth: 36, color }}><Icon /></ListItemIcon>
                    <ListItemText primary={event.Title} secondary={label} sx={{ overflowWrap: 'anywhere' }} />
                  </ListItem>
                );
              })}
            </List>
          )}
        </Box>
        <Stack spacing={1} sx={{ mt: 2 }}>
          <Button component={Link} to={`/overtime?day=${selected}`} variant="outlined" startIcon={<Schedule />}>Register overtime</Button>
          <Button component={Link} to={`/wfh?day=${selected}`} variant="outlined" startIcon={<HomeOutlined />}>Register WFH</Button>
        </Stack>
      </Paper>
    </Box>
  );
};

export default TimecardCalendar;
