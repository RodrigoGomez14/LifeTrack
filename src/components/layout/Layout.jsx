import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import AppBar from './AppBar';
import Drawer from './Drawer';
import BottomNav from './BottomNav';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import {
  APPBAR_HEIGHT,
  BOTTOM_NAV_SPACE,
  DRAWER_WIDTH,
} from '../../design-system/layoutTokens';

const Layout = ({ children, title, showBack, onBack }) => {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [openDrawer, setOpenDrawer] = useState(false);

  const toggleDrawer = () => setOpenDrawer((v) => !v);

  // Al pasar a desktop el drawer deja de ser temporal: cerramos el estado mobile
  // para que no reaparezca abierto si se vuelve a un ancho chico.
  useEffect(() => {
    if (isDesktop) setOpenDrawer(false);
  }, [isDesktop]);

  // El "+" global abre el wizard directamente en modo Gasto.
  // El toggle del paso 1 permite cambiar a Ingreso sin salir del flujo.
  const goToNewExpense = () => navigate('/nuevoMovimiento', { state: { type: 'expense' } });

  return (
    <>
      <AppBar toggleDrawer={toggleDrawer} title={title} showBack={showBack} onBack={onBack} />
      <Drawer open={openDrawer} toggleDrawer={toggleDrawer} />
      {/* pt compensa el alto del AppBar fijo.
          pb compensa la BottomNav mobile para que no tape el final del contenido.
          ml reserva el ancho del drawer permanente en desktop. */}
      <Box
        sx={{
          pt: APPBAR_HEIGHT,
          pb: { xs: BOTTOM_NAV_SPACE, md: 0 },
          minHeight: '100vh',
          ml: { md: `${DRAWER_WIDTH}px` },
          position: 'relative',
        }}
      >
        {children}
      </Box>
      <BottomNav onQuickAdd={goToNewExpense} />
    </>
  );
};

export default Layout;
