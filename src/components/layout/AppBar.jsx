import React, { useState } from 'react';
import {
  Typography,
  IconButton,
  Box,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  ListItemIcon,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useReducedMotion } from 'framer-motion';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import MenuIcon from '@mui/icons-material/Menu';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSkipEnterOnMount } from '../../design-system/AnimatedCard';
import { APPBAR_HEIGHT, DRAWER_WIDTH, SAFE_AREA_TOP } from '../../design-system/layoutTokens';
import { paths } from '../../navigation/paths';
import { preloadPath } from '../../navigation/preload';

const AppBar = ({ toggleDrawer, title, showBack, onBack }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const reduceMotion = useReducedMotion();
  const skipEnter = useSkipEnterOnMount();
  const [profileAnchor, setProfileAnchor] = useState(null);

  const displayName = user?.displayName || 'Usuario';
  const email = user?.email || '';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: theme.zIndex.appBar,
        backdropFilter: 'blur(12px)',
        backgroundColor: 'background.paper',
        // En la app instalada en iOS el contenido llega hasta el notch.
        pt: SAFE_AREA_TOP,
        boxShadow: 'none',
        border: 'none',
        outline: 'none',
        ml: { md: `${DRAWER_WIDTH}px` },
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          minHeight: APPBAR_HEIGHT,
          px: { xs: 1, sm: 2 },
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        {/* Izquierda — un solo icono de navegación, como marca Material:
            back si la ruta tiene padre, hamburguesa si es raíz de módulo.
            Para llegar al menú desde un detalle: back → raíz → menú. */}
        <Box sx={{ justifySelf: 'start', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {showBack ? (
            <IconButton
              onClick={onBack}
              size="small"
              aria-label="Volver"
              sx={{ width: 44, height: 44, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
            >
              <ArrowBackIcon fontSize="small" />
            </IconButton>
          ) : (
            <IconButton
              onClick={toggleDrawer}
              size="small"
              aria-label="Abrir menú"
              sx={{
                width: 44,
                height: 44,
                display: { xs: 'inline-flex', md: 'none' },
                color: theme.palette.primary.light,
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.12) },
              }}
            >
              <MenuIcon fontSize="small" />
            </IconButton>
          )}
        </Box>

        {/* Centro — título */}
        <Typography
          variant="body1"
          sx={{
            fontWeight: 600,
            letterSpacing: 0.3,
            fontSize: { xs: '0.95rem', sm: '1rem' },
            textAlign: 'center',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
            maxWidth: '100%',
          }}
        >
          {reduceMotion ? (
            title || ''
          ) : (
            <Box
              component={motion.span}
              key={title || ''}
              initial={skipEnter ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              sx={{
                display: 'inline-block',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                verticalAlign: 'bottom',
              }}
            >
              {title || ''}
            </Box>
          )}
        </Typography>

        {/* Derecha — nombre, email y avatar */}
        <Box sx={{ justifySelf: 'end', display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box
            sx={{
              display: { xs: 'none', sm: 'block' },
              textAlign: 'right',
              minWidth: 0,
            }}
          >
            <Typography
              variant="body2"
              noWrap
              sx={{
                fontWeight: 700,
                lineHeight: 1.25,
                maxWidth: { sm: 150, md: 200 },
              }}
            >
              {displayName}
            </Typography>
            <Typography
              variant="caption"
              noWrap
              sx={{
                display: 'block',
                color: 'text.secondary',
                lineHeight: 1.3,
                maxWidth: { sm: 150, md: 200 },
              }}
            >
              {email}
            </Typography>
          </Box>
          <IconButton
            onClick={(e) => setProfileAnchor(e.currentTarget)}
            aria-label="Menú de perfil"
            sx={{ p: 0.5, width: 44, height: 44 }}
          >
            <Avatar
              src={user?.photoURL || undefined}
              sx={{
                width: { xs: 30, sm: 32 },
                height: { xs: 30, sm: 32 },
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: theme.palette.primary.main,
                fontSize: { xs: '0.85rem', sm: '0.95rem' },
                fontWeight: 600,
              }}
            >
              {!user?.photoURL && initial}
            </Avatar>
          </IconButton>

          <Menu
            anchorEl={profileAnchor}
            open={Boolean(profileAnchor)}
            onClose={() => setProfileAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{
              elevation: 3,
              sx: {
                mt: 1,
                borderRadius: 2.5,
                minWidth: 240,
                overflow: 'visible',
              },
            }}
          >
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                navigate(paths.settings);
              }}
              onPointerEnter={() => preloadPath(paths.settings)}
              sx={{ py: 1.25 }}
            >
              <ListItemIcon>
                <SettingsOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </ListItemIcon>
              <Typography variant="body2">Configuración</Typography>
            </MenuItem>
            <Divider />
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                navigate(paths.help);
              }}
              onPointerEnter={() => preloadPath(paths.help)}
              sx={{ py: 1.25 }}
            >
              <ListItemIcon>
                <HelpOutlineOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </ListItemIcon>
              <Typography variant="body2">Ayuda</Typography>
            </MenuItem>
            <Divider />
            <MenuItem
              onClick={async () => {
                setProfileAnchor(null);
                await signOut();
              }}
              sx={{ py: 1.25, color: 'error.main' }}
            >
              <ListItemIcon>
                <LogoutOutlinedIcon fontSize="small" sx={{ color: 'error.main' }} />
              </ListItemIcon>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                Cerrar sesión
              </Typography>
            </MenuItem>
          </Menu>
        </Box>
      </Box>
    </Box>
  );
};

export default AppBar;
