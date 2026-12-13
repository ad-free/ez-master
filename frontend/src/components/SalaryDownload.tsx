import { useState } from 'react';
import { Alert, Box, Button } from '@mui/material';
import { Download } from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { format, isValid, startOfMonth } from 'date-fns';
import FormCard from './FormCard';
import { apiClient, getErrorMessage } from '../services/apiClient';
import { toApiMonth } from '../utils/dates';

const SalaryDownload = () => {
  const [month, setMonth] = useState<Date | null>(() => startOfMonth(new Date()));
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

  const isUsable = month !== null && isValid(month) && month.getFullYear() >= 2000 && month <= new Date();

  const handleDownload = async () => {
    if (!month || !isUsable) return;
    const apiMonth = toApiMonth(month);
    const label = format(month, 'MMMM yyyy');
    setIsLoading(true);
    setResult(null);
    try {
      const url = URL.createObjectURL(await apiClient.downloadSalary(apiMonth));
      const link = document.createElement('a');
      link.href = url;
      link.download = `salary_${apiMonth}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      setResult({ severity: 'success', text: `Payslip for ${label} downloaded.` });
    } catch (error) {
      setResult({ severity: 'error', text: await getErrorMessage(error, `Could not download the payslip for ${label}.`) });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <FormCard onSubmit={handleDownload}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr auto' }, gap: 2 }}>
        <DatePicker
          label="Month"
          views={['year', 'month']}
          openTo="month"
          disableFuture
          value={month}
          disabled={isLoading}
          onChange={(date) => {
            setMonth(date);
            setResult(null);
          }}
          slotProps={{ textField: { fullWidth: true } }}
        />
        <Button type="submit" variant="contained" size="large" startIcon={<Download />} loading={isLoading} loadingPosition="start" disabled={!isUsable}>
          Download PDF
        </Button>
      </Box>
      {result && <Alert severity={result.severity}>{result.text}</Alert>}
    </FormCard>
  );
};

export default SalaryDownload;
