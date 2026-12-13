import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import TicketsTable from '../components/TicketsTable';
import { apiClient, getErrorMessage } from '../services/apiClient';
import type { Ticket } from '../types/api';

const TicketsPage = () => {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [target, setTarget] = useState<Ticket | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelledId, setCancelledId] = useState('');

  const loadTickets = useCallback(async () => {
    setLoadError('');
    try {
      setTickets(await apiClient.getTickets());
    } catch (error) {
      setLoadError(await getErrorMessage(error, 'Could not load your requests.'));
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const openDialog = (ticket: Ticket) => {
    setTarget(ticket);
    setCancelError('');
    setCancelledId('');
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    if (!isCancelling) setIsDialogOpen(false);
  };

  const confirmCancel = async () => {
    if (!target) return;
    setIsCancelling(true);
    setCancelError('');
    try {
      await apiClient.rejectTicket(target.ticket_id);
      setTickets((prev) => prev?.filter((ticket) => ticket.ticket_id !== target.ticket_id) ?? null);
      setCancelledId(target.ticket_id);
      setIsDialogOpen(false);
    } catch (error) {
      setCancelError(await getErrorMessage(error, 'Could not cancel this request. Try again.'));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <Stack spacing={2}>
      {loadError && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={loadTickets}>Try again</Button>}>
          {loadError}
        </Alert>
      )}
      {cancelledId && (
        <Alert severity="success" onClose={() => setCancelledId('')}>Request #{cancelledId} was cancelled.</Alert>
      )}

      {tickets === null && !loadError && (
        <Paper variant="outlined" aria-busy="true" aria-label="Loading requests" sx={{ p: 3, borderRadius: 1.5 }}>
          {[0, 1, 2, 3].map((row) => <Skeleton key={row} height={44} />)}
        </Paper>
      )}

      {tickets?.length === 0 && (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 1.5 }}>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>No pending requests</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            New work-from-home and overtime requests appear here until they are approved.
          </Typography>
          <Button component={Link} to="/wfh" variant="outlined">Register work from home</Button>
        </Paper>
      )}

      {tickets && tickets.length > 0 && <TicketsTable tickets={tickets} onCancel={openDialog} />}

      <Dialog open={isDialogOpen} onClose={closeDialog} aria-labelledby="cancel-title" maxWidth="xs" fullWidth>
        <DialogTitle id="cancel-title">Cancel request #{target?.ticket_id}?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ overflowWrap: 'anywhere' }}>
            {target?.owner}: {target?.reason || 'no reason given'}. You cannot undo this here.
          </DialogContentText>
          {cancelError && <Alert severity="error" sx={{ mt: 2 }}>{cancelError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog} disabled={isCancelling} autoFocus>Keep request</Button>
          <Button color="error" variant="contained" onClick={confirmCancel} loading={isCancelling}>Cancel request</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default TicketsPage;
