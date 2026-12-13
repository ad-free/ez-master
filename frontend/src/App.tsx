import { useEffect, useState } from 'react';
import { createHashRouter, Navigate, Route, RouterProvider, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';

import AppLayout from './components/AppLayout';
import LoginPage from './components/LoginPage';
import OTRegistrationForm from './components/OTRegistrationForm';
import SalaryDownload from './components/SalaryDownload';
import TimecardCalendar from './components/TimecardCalendar';
import WFHRegistrationForm from './components/WFHRegistrationForm';
import TicketsPage from './pages/TicketsPage';
import { apiClient, getErrorMessage } from './services/apiClient';
import { theme } from './theme';
import type { ProfileResponse } from './types/api';

const HOME = '/timecard';

const AppRoutes = () => {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(() => apiClient.loadTokenFromStorage());
  const [user, setUser] = useState<ProfileResponse | null>(() => apiClient.loadProfileFromStorage());
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    apiClient.onUnauthorized = () => {
      setUser(null);
      setIsAuthenticated(false);
      setLoginError('Your session has ended. Please sign in again.');
    };
    if (apiClient.loadTokenFromStorage()) {
      apiClient
        .getProfile()
        .then((profile) => {
          apiClient.saveProfileToStorage(profile);
          setUser(profile);
        })
        // A 401 is handled by onUnauthorized; on a network failure keep the session and cached profile.
        .catch(() => undefined);
    }
    return () => {
      apiClient.onUnauthorized = null;
    };
  }, []);

  const handleLogin = async (username: string, password: string) => {
    setLoginError('');
    setIsSigningIn(true);
    try {
      await apiClient.login({ username, password });
      const profile = await apiClient.getProfile();
      apiClient.saveProfileToStorage(profile);
      setUser(profile);
      setIsAuthenticated(true);
    } catch (error) {
      apiClient.clearToken();
      setLoginError(await getErrorMessage(error, 'Sign-in failed. Check your email and password.'));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = () => {
    apiClient.logout();
    setUser(null);
    setIsAuthenticated(false);
    setLoginError('');
  };

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isAuthenticated ? (
            <Navigate to={location.state?.from ?? HOME} replace />
          ) : (
            <LoginPage onLogin={handleLogin} isLoading={isSigningIn} error={loginError} />
          )
        }
      />
      <Route
        element={
          isAuthenticated ? (
            <AppLayout user={user} onLogout={handleLogout} />
          ) : (
            <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
          )
        }
      >
        <Route path="/timecard" element={<TimecardCalendar />} />
        <Route path="/requests" element={<TicketsPage />} />
        <Route path="/wfh" element={<WFHRegistrationForm />} />
        <Route path="/overtime" element={<OTRegistrationForm />} />
        <Route path="/payslips" element={<SalaryDownload />} />
        <Route path="/tickets" element={<Navigate to="/requests" replace />} />
        <Route path="*" element={<Navigate to={HOME} replace />} />
      </Route>
    </Routes>
  );
};

// A data router, because asking before leaving a page (LeaveGuard) needs one.
const router = createHashRouter([{ path: '*', element: <AppRoutes /> }]);

const App = () => (
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <RouterProvider router={router} />
    </LocalizationProvider>
  </ThemeProvider>
);

export default App;
