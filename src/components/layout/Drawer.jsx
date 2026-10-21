import React from 'react';
import {
  Drawer as MuiDrawer,
  Box,
  Typography,
  Avatar,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link, useLocation } from 'react-router-dom';

import { useAuth } from '../../hooks/useAuth';
import { useStore } from '../../store';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { isItemActive } from './navUtils';
import { NAV_SECTIONS } from './navigation';
import { DRAWER_WIDTH } from '../../design-system/layoutTokens';

const Drawer = ({ open, toggleDrawer }) => {
  const theme = useTheme();
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const { user } = useAuth();
  const { userData } = useStore();

  const displayName = userData?.displayName || user?.displayName || 'Usuario';
  const email = user?.email || '';
  const initial = displayName.charAt(0).toUpperCase();

  // En desktop el drawer es permanente: no hay nada que cerrar.
  const closeOnMobile = () => {
    if (!isDesktop) toggleDrawer();
  };

  const renderGroup = (group) => (
    <Box key={group.label || group.items[0].path}>
      {group.label && (
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            px: 3.5,
            pt: 2.5,
            pb: 1,
            fontWeight: 700,
            letterSpacing: 1,
            fontSize: 10,
            color: 'text.secondary',
          }}
        >
          {group.label}
        </Typography>
      )}
      {group.items.map(renderItem)}
    </Box>
  );

  const renderItem = (item) => {
    const Icon = item.icon;
    const active = isItemActive(location.pathname, item.path);
    // Color de acento por módulo (token del theme o hex directo).
    const paletteEntry = theme.palette[item.color];
    const accent = paletteEntry ? paletteEntry.light || paletteEntry.main : item.color || theme.palette.primary.light;
    return (
      <Box
        key={item.path}
        component={Link}
        to={item.path}
        onClick={closeOnMobile}
        aria-current={active ? 'page' : undefined}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: 2,
          py: 1.25,
          mx: 1.5,
          mb: 0.25,
          borderRadius: 2,
          textDecoration: 'none',
          color: active ? accent : 'text.secondary',
          bgcolor: active ? alpha(accent, 0.14) : 'transparent',
          transition: 'background-color 0.15s ease, color 0.15s ease',
          '&:hover': {
            bgcolor: active
              ? alpha(accent, 0.2)
              : alpha(theme.palette.text.primary, 0.06),
            color: active ? accent : 'text.primary',
          },
        }}
      >
        <Icon sx={{ fontSize: 26 }} />
        <Typography
          variant="body1"
          noWrap
          sx={{
            fontWeight: active ? 700 : 500,
            fontSize: '0.95rem',
          }}
        >
          {item.label}
        </Typography>
      </Box>
    );
  };

  const content = (
    <>
      {/* Header */}
      <Box
        sx={{
          pt: 3,
          pb: 2.5,
          px: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          bgcolor: 'primary.dark',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Avatar
          src={user?.photoURL || undefined}
          sx={{
            width: 56,
            height: 56,
            bgcolor: alpha('#fff', 0.15),
            color: '#fff',
            fontSize: '1.4rem',
            fontWeight: 700,
            mb: 1,
          }}
        >
          {!user?.photoURL && initial}
        </Avatar>
        <Typography variant="body1" sx={{ fontWeight: 700, color: '#fff', maxWidth: '100%' }} noWrap>
          {displayName}
        </Typography>
        <Typography
          variant="caption"
          noWrap
          sx={{
            display: 'block',
            maxWidth: '100%',
            color: alpha('#fff', 0.7),
          }}
        >
          {email}
        </Typography>
      </Box>

      {/* Menú principal */}
      <Box sx={{ flex: 1, overflowY: 'auto', pt: 1, pb: 2 }}>
        {NAV_SECTIONS.map(renderGroup)}
      </Box>
    </>
  );

  const paperSx = {
    width: DRAWER_WIDTH,
    border: 'none',
    bgcolor: 'background.default',
    display: 'flex',
    flexDirection: 'column',
  };

  // Desktop: parte fija del layout, sin overlay ni apertura/cierre.
  if (isDesktop) {
    return (
      <MuiDrawer
        variant="permanent"
        open
        PaperProps={{
          sx: {
            ...paperSx,
            zIndex: theme.zIndex.appBar - 1,
          },
        }}
      >
        {content}
      </MuiDrawer>
    );
  }

  // Mobile: drawer temporal superpuesto sobre la interfaz.
  return (
    <MuiDrawer
      variant="temporary"
      open={open}
      onClose={toggleDrawer}
      PaperProps={{ sx: paperSx }}
    >
      {content}
    </MuiDrawer>
  );
};

export default Drawer;
