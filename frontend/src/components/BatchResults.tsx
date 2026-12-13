import { Alert, List, ListItem, ListItemIcon, ListItemText } from '@mui/material';
import { CheckCircleOutlined, ErrorOutline } from '@mui/icons-material';
import LeaveGuard from './LeaveGuard';
import type { BatchOutcome } from '../hooks/useBatch';

const BatchResults = ({ outcomes, isRunning }: { outcomes: BatchOutcome[]; isRunning: boolean }) => {
  const failed = outcomes.filter((outcome) => outcome.error).length;
  return (
    <div>
      <LeaveGuard active={isRunning} />
      {!isRunning && outcomes.length > 0 && (
        <Alert severity={failed === 0 ? 'success' : failed < outcomes.length ? 'warning' : 'error'}>
          {failed === 0
            ? 'Registered successfully.'
            : `${outcomes.length - failed} of ${outcomes.length} registered. Days that failed are still selected.`}
        </Alert>
      )}
      <List dense disablePadding aria-label="Results" hidden={outcomes.length === 0} sx={{ mt: 1 }}>
        {outcomes.map(({ label, error }) => (
          <ListItem key={label} disableGutters>
            <ListItemIcon sx={{ minWidth: 36 }}>
              {error ? <ErrorOutline color="error" /> : <CheckCircleOutlined color="success" />}
            </ListItemIcon>
            <ListItemText primary={label} secondary={error ?? 'Registered'} sx={{ overflowWrap: 'anywhere' }} />
          </ListItem>
        ))}
      </List>
    </div>
  );
};

export default BatchResults;
