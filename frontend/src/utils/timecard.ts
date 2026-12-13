import {
  FlightTakeoff,
  HomeOutlined,
  MoreHoriz,
  Timer,
  WeekendOutlined,
  WorkOutlined,
  type SvgIconComponent,
} from '@mui/icons-material';
import type { CalendarEvent } from '../types/api';

interface Kind {
  label: string;
  color: string;
  Icon: SvgIconComponent;
}

export const KINDS = {
  office: { label: 'Office', color: 'grey.600', Icon: WorkOutlined },
  remote: { label: 'Remote / hybrid', color: 'primary.main', Icon: HomeOutlined },
  overtime: { label: 'Overtime', color: 'warning.dark', Icon: Timer },
  trip: { label: 'Business trip', color: 'secondary.main', Icon: FlightTakeoff },
  off: { label: 'Day off', color: 'grey.400', Icon: WeekendOutlined },
  other: { label: 'Other', color: 'info.main', Icon: MoreHoriz },
} satisfies Record<string, Kind>;

export const kindOf = (event: CalendarEvent): Kind => {
  if (event.Type === 2) return KINDS.overtime;
  if (event.Type === 3) return KINDS.trip;
  if (event.Type !== 0) return KINDS.other;
  switch (event.Style?.TypeTimeCard) {
    case 0:
    case 2:
      return KINDS.office;
    case 1:
    case 5:
      return KINDS.remote;
    case 4:
      return KINDS.off;
    default:
      return KINDS.other;
  }
};
