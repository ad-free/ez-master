import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

/** Ask before leaving the page while requests are still being sent. */
const LeaveGuard = ({ active }: { active: boolean }) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname
  );
  const isBlocked = blocker.state === 'blocked';

  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);

  // Finished while the question was open: stay, so the results can be read.
  useEffect(() => {
    if (isBlocked && !active) blocker.reset();
  }, [isBlocked, active, blocker]);

  return (
    <Dialog open={isBlocked} onClose={() => blocker.reset?.()} aria-labelledby="leave-title" maxWidth="xs" fullWidth>
      <DialogTitle id="leave-title">Leave while registering?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          The remaining requests will still be sent, but you will not see whether they succeed.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => blocker.proceed?.()}>Leave</Button>
        <Button variant="contained" autoFocus onClick={() => blocker.reset?.()}>Stay</Button>
      </DialogActions>
    </Dialog>
  );
};

export default LeaveGuard;
