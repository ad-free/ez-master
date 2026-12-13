import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, IconButton, InputAdornment, Paper, TextField, Typography } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';

interface LoginPageProps {
  onLogin: (username: string, password: string) => Promise<void>;
  isLoading: boolean;
  error: string;
}

const LoginPage = ({ onLogin, isLoading, error }: LoginPageProps) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    document.title = 'Sign in · EZ Master';
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void onLogin(username.trim(), password);
  };

  return (
    <Box component="main" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 420, borderRadius: 1.5 }}>
        <Box
          aria-hidden
          sx={{
            width: 44, height: 44, borderRadius: 1, mb: 3, bgcolor: 'primary.main', color: 'primary.contrastText',
            display: 'grid', placeItems: 'center', fontWeight: 700,
          }}
        >
          EZ
        </Box>
        <Typography component="h1" variant="h5">Sign in to EZ Master</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
          Use your EZ account email and password.
        </Typography>

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'grid', gap: 2.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            required
            fullWidth
            autoFocus
            id="username"
            name="username"
            label="Email address"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={isLoading}
          />
          <TextField
            required
            fullWidth
            id="password"
            name="password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      edge="end"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((shown) => !shown)}
                    >
                      {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button type="submit" fullWidth variant="contained" size="large" loading={isLoading}>
            Sign in
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default LoginPage;
