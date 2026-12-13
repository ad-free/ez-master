import type { FormEvent, ReactNode } from 'react';
import { Paper } from '@mui/material';

/** Card every form page uses, so widths and spacing match. */
interface FormCardProps {
  onSubmit: () => void;
  /** Room for a calendar beside the fields. */
  wide?: boolean;
  children: ReactNode;
}

const FormCard = ({ onSubmit, wide, children }: FormCardProps) => (
  <Paper
    variant="outlined"
    component="form"
    noValidate
    onSubmit={(e: FormEvent) => {
      e.preventDefault();
      onSubmit();
    }}
    sx={{ p: { xs: 2, sm: 3 }, maxWidth: wide ? 1040 : 640, borderRadius: 1.5, display: 'grid', gap: 3,
      ...(wide && { gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, columnGap: 4, alignItems: 'start' }),
    }}
  >
    {children}
  </Paper>
);

export default FormCard;
