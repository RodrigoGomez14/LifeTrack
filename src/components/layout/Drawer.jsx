import React from 'react';
import {
  Drawer as MuiDrawer,
  Box,
  Typography,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link } from 'react-router-dom';

import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useCurrentRoute } from '../../navigation/useCurrentRoute';
import { NAV_SECTIONS } from '../../navigation/modules';
import { preloadPath } from '../../navigation/preload';
import { DRAWER_WIDTH, SAFE_AREA_TOP, APPBAR_HEIGHT } from '../../design-system/layoutTokens';

const Drawer = ({ open, toggleDrawer }) => {
  const theme = useTheme();
  const isDesktop = useIsDesktop();
  const { route } = useCurrentRoute();
  const activeModule = route?.module;

  // En desktop el drawer es permanente: no hay nada que cerrar.
  const closeOnMobile = () => {
    if (!isDesktop) toggleDrawer();
  };

  const renderGroup = (group) => (
    <Box key={group.id}>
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
    const active = item.id === activeModule;
    // Color de acento por módulo (token del theme o hex directo).
    const paletteEntry = theme.palette[item.color];
    const accent = paletteEntry ? paletteEntry.light || paletteEntry.main : item.color || theme.palette.primary.light;
    return (
      <Box
        key={item.path}
        component={Link}
        to={item.path}
        data-drawer-module={item.id}
        onClick={closeOnMobile}
        onMouseEnter={() => preloadPath(item.path)}
        onFocus={() => preloadPath(item.path)}
        onTouchStart={() => preloadPath(item.path)}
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
      {/* Espaciador: mantiene la alineación con el AppBar (64 px) aunque
          la identidad ahora viva únicamente en el navbar. */}
      <Box
        aria-hidden="true"
        sx={{
          flexShrink: 0,
          height: APPBAR_HEIGHT,
          bgcolor: 'background.paper',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      />

      {/* Menú principal — el divisor arranca acá, debajo del header,
          y usa el mismo tono que la línea del MonthNav. */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          pt: 1,
          pb: 2,
          borderRight: '1px solid',
          borderColor: alpha(theme.palette.divider, 0.6),
        }}
      >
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
    // En mobile instalado (iOS) el drawer también arranca bajo el notch.
    pt: SAFE_AREA_TOP,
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
