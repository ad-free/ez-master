import { useMemo, useState } from 'react';
import {
  Button,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
} from '@mui/material';
import type { Ticket } from '../types/api';
import { formatApiDate } from '../utils/dates';

interface Props {
  tickets: Ticket[];
  onCancel: (ticket: Ticket) => void;
}

const COLUMNS: { key: keyof Ticket; label: string }[] = [
  { key: 'ticket_id', label: 'ID' },
  { key: 'owner', label: 'Owner' },
  { key: 'reason', label: 'Reason' },
  { key: 'created_at', label: 'Submitted' },
  { key: 'approver', label: 'Approver' },
  { key: 'status', label: 'Status' },
];

const TicketsTable = ({ tickets, onCancel }: Props) => {
  const [orderBy, setOrderBy] = useState<keyof Ticket>('ticket_id');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const sorted = useMemo(() => {
    const direction = order === 'asc' ? 1 : -1;
    return [...tickets].sort(
      (a, b) => direction * String(a[orderBy] ?? '').localeCompare(String(b[orderBy] ?? ''), undefined, { numeric: true })
    );
  }, [tickets, orderBy, order]);

  const handleSort = (key: keyof Ticket) => {
    setOrder(orderBy === key && order === 'asc' ? 'desc' : 'asc');
    setOrderBy(key);
  };

  return (
    <TableContainer component={Paper} variant="outlined" tabIndex={0} role="region" aria-label="Pending requests" sx={{ borderRadius: 1.5 }}>
      <Table sx={{ minWidth: 860 }}>
        <TableHead>
          <TableRow>
            {COLUMNS.map(({ key, label }) => (
              <TableCell key={key} sortDirection={orderBy === key ? order : false}>
                <TableSortLabel active={orderBy === key} direction={orderBy === key ? order : 'asc'} onClick={() => handleSort(key)}>
                  {label}
                </TableSortLabel>
              </TableCell>
            ))}
            <TableCell align="right">Action</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((ticket) => (
            <TableRow key={ticket.ticket_id} hover sx={{ '&:last-child td': { border: 0 } }}>
              <TableCell>#{ticket.ticket_id}</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>{ticket.owner}</TableCell>
              <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>{ticket.reason || '—'}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatApiDate(ticket.created_at)}</TableCell>
              <TableCell>{ticket.approver || 'Unassigned'}</TableCell>
              <TableCell><Chip size="small" variant="outlined" label={ticket.status} /></TableCell>
              <TableCell align="right">
                <Button color="error" size="small" aria-label={`Cancel request ${ticket.ticket_id}`} onClick={() => onCancel(ticket)}>
                  Cancel
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default TicketsTable;
