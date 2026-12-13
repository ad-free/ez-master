import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AppBar,
  Avatar,
  Box,
  Container,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  CalendarMonthOutlined,
  ConfirmationNumberOutlined,
  HomeOutlined,
  Logout,
  Menu as MenuIcon,
  ReceiptLongOutlined,
  Schedule,
} from '@mui/icons-material';
import type { ProfileResponse } from '../types/api';

const DRAWER_WIDTH = 248;

const PAGES = [
  { path: '/timecard', label: 'Timecard', description: 'Your shifts, overtime and days off', icon: <CalendarMonthOutlined /> },
  { path: '/requests', label: 'Requests', description: 'Requests waiting for approval', icon: <ConfirmationNumberOutlined /> },
  { path: '/wfh', label: 'Work from home', description: 'Register days you will work from home', icon: <HomeOutlined /> },
  { path: '/overtime', label: 'Overtime', description: 'Register overtime hours for one or more days', icon: <Schedule /> },
  { path: '/payslips', label: 'Payslips', description: 'Download your monthly payslip as a PDF', icon: <ReceiptLongOutlined /> },
];

const Brand = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
    <Box
      aria-hidden
      sx={{
        width: 32, height: 32, borderRadius: 1, bgcolor: 'primary.main', color: 'primary.contrastText',
        display: 'grid', placeItems: 'center', typography: 'caption', fontWeight: 700,
      }}
    >
      EZ
    </Box>
    <Typography component="span" variant="h6">EZ Master</Typography>
  </Box>
);

interface AppLayoutProps {
  user: ProfileResponse | null;
  onLogout: () => void;
}

const AppLayout = ({ user, onLogout }: AppLayoutProps) => {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true });
  const page = PAGES.find((item) => item.path === pathname);

  useEffect(() => {
    document.title = page ? `${page.label} · EZ Master` : 'EZ Master';
  }, [page]);

  const fullName = user ? `${user.FirstName ?? ''} ${user.LastName ?? ''}`.trim() : '';

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant={isDesktop ? 'permanent' : 'temporary'}
        open={isDesktop || mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: 0 }}
        slotProps={{ paper: { sx: { width: DRAWER_WIDTH } } }}
      >
        <Box sx={{ px: 2.5, py: 2.5 }}><Brand /></Box>

        <Box component="nav" aria-label="Main" sx={{ flexGrow: 1 }}>
          <List sx={{ px: 1.5 }}>
            {PAGES.map((item) => (
              <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  component={NavLink}
                  to={item.path}
                  selected={item.path === pathname}
                  onClick={() => setMobileOpen(false)}
                  sx={{
                    borderRadius: 1,
                    color: 'text.secondary',
                    '&.Mui-selected': { color: 'primary.main' },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>{item.icon}</ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    slotProps={{ primary: { variant: 'body2', sx: { fontWeight: 600 } } }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>

        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36, typography: 'body2' }}>
            {user ? `${user.FirstName?.charAt(0) ?? ''}${user.LastName?.charAt(0) ?? ''}` : undefined}
          </Avatar>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            {user ? (
              <>
                <Typography variant="body2" noWrap title={fullName} sx={{ fontWeight: 600 }}>{fullName}</Typography>
                <Typography variant="caption" noWrap color="text.secondary" component="p">{user.ChucVu}</Typography>
              </>
            ) : (
              <Skeleton variant="text" width={100} />
            )}
          </Box>
          <Tooltip title="Sign out">
            <IconButton onClick={onLogout} size="small"><Logout fontSize="small" /></IconButton>
          </Tooltip>
        </Box>
      </Drawer>

      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        {!isDesktop && (
          <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Toolbar sx={{ gap: 1 }}>
              <IconButton edge="start" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
                <MenuIcon />
              </IconButton>
              <Brand />
            </Toolbar>
          </AppBar>
        )}

        <Container component="main" maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
          {page && (
            <Box sx={{ mb: 3 }}>
              <Typography component="h1" variant="h5">{page.label}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{page.description}</Typography>
            </Box>
          )}
          <Outlet />
        </Container>
      </Box>
    </Box>
  );
};

export default AppLayout;
