import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
  Chip,
  Avatar,
  IconButton,
  TextField,
  Switch,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import DevicesIcon from '@mui/icons-material/Devices';
import BackupIcon from '@mui/icons-material/Backup';
import SaveIcon from '@mui/icons-material/Save';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

import { PageContainer, KpiTile, DashedAddCard, CardHeader, InfoRow } from '../../design-system';
import {
  DAYS_SHORT,
  moduleLabel,
  BACKUP_FREQUENCIES,
  slotLabel,
  frequencyLabel,
  birthdayToInput,
  inputToBirthday,
  formatLastBackup,
} from './configHelpers';

/**
 * Configuración en desktop (≥ md).
 * Dashboard de dos columnas: estado arriba (KPIs) y, abajo, perfil + notificaciones
 * a la izquierda con las cards de dispositivo / datos / avanzado fijas a la derecha.
 * Toda la lógica y los handlers viven en `Configuracion.jsx`.
 */
const ConfiguracionDesktop = ({
  displayName,
  email,
  photoURL,
  uploadingPhoto,
  onPhotoUpload,
  nameValue,
  onNameChange,
  onSaveName,
  savingName,
  birthday,
  onBirthdayChange,
  notifEntries,
  onDeleteNotif,
  onNewNotif,
  deviceLinked,
  linkingDevice,
  unlinkingDevice,
  onLinkDevice,
  onUnlinkDevice,
  dataBackupEnabled,
  onToggleBackup,
  backupFrequency,
  onFrequencyChange,
  lastBackupDate,
  isCreatingBackup,
  onCreateBackup,
  onTestAnimation,
}) => {
  const theme = useTheme();
  const lastBackup = formatLastBackup(lastBackupDate);
  const initial = (displayName || email || '?').charAt(0).toUpperCase();
  const nameUnchanged = nameValue.trim() === (displayName || '').trim();
  const deviceBusy = linkingDevice || unlinkingDevice;

  return (
    <PageContainer wide>
      {/* ── Estado general ── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: '1.35fr 1fr 1fr 1fr' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiTile
          hero
          accent={theme.palette.primary.main}
          label="NOTIFICACIONES"
          value={notifEntries.length}
          sub={notifEntries.length === 1 ? 'recordatorio programado' : 'recordatorios programados'}
          icon={<NotificationsActiveIcon sx={{ fontSize: 16, color: theme.palette.primary.light }} />}
        />
        <KpiTile
          label="DISPOSITIVO"
          value={deviceLinked ? 'Vinculado' : 'Sin vincular'}
          valueColor={deviceLinked ? theme.palette.success.main : theme.palette.warning.main}
          sub="notificaciones push"
          icon={<DevicesIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
        />
        <KpiTile
          label="AUTO-BACKUP"
          value={dataBackupEnabled ? frequencyLabel(backupFrequency) : 'Desactivado'}
          valueColor={dataBackupEnabled ? theme.palette.success.main : theme.palette.text.secondary}
          sub={dataBackupEnabled ? 'copia automática activa' : 'sin copias automáticas'}
          icon={<BackupIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
        />
        <KpiTile
          label="ÚLTIMO BACKUP"
          value={lastBackup.label}
          sub={lastBackup.time || 'todavía sin copias'}
          icon={<SaveIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
        />
      </Box>

      {/* ── Perfil + notificaciones | dispositivo + datos ── */}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2.5,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.55fr) minmax(320px, 1fr)' },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0 }}>
          {/* Perfil */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardHeader
              caption="PERFIL"
              title="Tu cuenta"
              action={
                <Chip
                  size="small"
                  icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
                  label="Sesión activa"
                  variant="outlined"
                  color="success"
                />
              }
            />
            <Box sx={{ p: 3, display: 'flex', gap: 3, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Box sx={{ position: 'relative', flexShrink: 0 }}>
                <Avatar
                  src={photoURL || undefined}
                  sx={{
                    width: 104,
                    height: 104,
                    fontSize: 40,
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.primary.main, 0.15),
                    color: 'primary.main',
                    border: '2px solid',
                    borderColor: alpha(theme.palette.primary.main, 0.35),
                  }}
                >
                  {!photoURL && initial}
                </Avatar>
                <Box
                  component="label"
                  aria-label="Cambiar foto de perfil"
                  sx={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    border: '2px solid',
                    borderColor: 'background.paper',
                    transition: 'background-color 0.15s',
                    '&:hover': { bgcolor: 'primary.dark' },
                  }}
                >
                  {uploadingPhoto
                    ? <CircularProgress size={16} sx={{ color: '#fff' }} />
                    : <PhotoCameraIcon sx={{ fontSize: 16 }} />}
                  <input type="file" accept="image/*" hidden onChange={onPhotoUpload} />
                </Box>
              </Box>

              <Box sx={{ flex: 1, minWidth: 240 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                  {displayName || 'Sin nombre'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {email}
                </Typography>

                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mt: 2.5, flexWrap: 'wrap' }}>
                  <TextField
                    label="Nombre"
                    size="small"
                    value={nameValue}
                    onChange={(e) => onNameChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !nameUnchanged) onSaveName(); }}
                    sx={{ flex: '1 1 220px', maxWidth: 300, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <Button
                    variant="contained"
                    onClick={onSaveName}
                    disabled={savingName || !nameValue.trim() || nameUnchanged}
                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600, minWidth: 104, height: 40 }}
                  >
                    {savingName ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Guardar'}
                  </Button>
                </Box>

                <Box sx={{ mt: 2 }}>
                  <TextField
                    label="Cumpleaños"
                    type="date"
                    size="small"
                    value={birthdayToInput(birthday)}
                    onChange={(e) => { if (e.target.value) onBirthdayChange(inputToBirthday(e.target.value)); }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ width: 190, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                    Solo para el saludo de cumpleaños en Home.
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Paper>

          {/* Notificaciones */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardHeader
              caption="NOTIFICACIONES"
              title="Recordatorios programados"
              action={
                notifEntries.length > 0 ? (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={onNewNotif}
                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}
                  >
                    Nueva
                  </Button>
                ) : null
              }
            />

            {notifEntries.length === 0 ? (
              <Box sx={{ p: 3 }}>
                <DashedAddCard
                  label="Nueva notificación"
                  desc="Programá un recordatorio con día y horario"
                  onClick={onNewNotif}
                />
              </Box>
            ) : (
              notifEntries.map(([id, n], index) => (
                <Box
                  key={id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    px: 3,
                    py: 1.75,
                    borderBottom: index === notifEntries.length - 1 ? 0 : 1,
                    borderColor: 'divider',
                    '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.03) },
                  }}
                >
                  <Avatar
                    sx={{
                      width: 38,
                      height: 38,
                      bgcolor: alpha(theme.palette.primary.main, 0.12),
                      color: 'primary.light',
                    }}
                  >
                    <NotificationsActiveIcon sx={{ fontSize: 18 }} />
                  </Avatar>

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                        {n.name}
                      </Typography>
                      <Chip
                        label={slotLabel(n.slot)}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          color: 'primary.light',
                        }}
                      />
                    </Box>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                      “{n.title}” · {moduleLabel(n.redirectTo)}
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                    {(n.days || []).slice().sort().map((d) => (
                      <Box
                        key={d}
                        sx={{
                          width: 26,
                          height: 24,
                          borderRadius: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: alpha(theme.palette.text.primary, 0.06),
                          color: 'text.secondary',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                        }}
                      >
                        {DAYS_SHORT[d]}
                      </Box>
                    ))}
                  </Box>

                  <IconButton
                    size="small"
                    onClick={() => onDeleteNotif(id)}
                    aria-label={`Eliminar ${n.name}`}
                    sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))
            )}
          </Paper>
        </Box>

        {/* Columna derecha */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            alignSelf: 'start',
            position: { lg: 'sticky' },
            top: { lg: '80px' },
          }}
        >
          {/* Dispositivo */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardHeader caption="PUSH" title="Este dispositivo" />
            <Box sx={{ p: 2.5 }}>
              <InfoRow
                label={deviceLinked ? 'Notificaciones activas' : 'Sin vincular'}
                sub={deviceLinked ? 'Las notificaciones llegan a este dispositivo' : 'Vinculá este dispositivo para recibirlas'}
                value={deviceLinked ? 'ON' : 'OFF'}
                color={deviceLinked ? theme.palette.success.main : theme.palette.text.secondary}
              />
              <Divider sx={{ my: 1 }} />
              {deviceLinked ? (
                <Button
                  fullWidth
                  variant="outlined"
                  color="error"
                  onClick={onUnlinkDevice}
                  disabled={deviceBusy}
                  sx={{ mt: 1.5, borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                >
                  {unlinkingDevice ? 'Desvinculando...' : 'Desincronizar'}
                </Button>
              ) : (
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<NotificationsActiveIcon />}
                  onClick={onLinkDevice}
                  disabled={deviceBusy}
                  sx={{ mt: 1.5, borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                >
                  {linkingDevice ? 'Sincronizando...' : 'Vincular este dispositivo'}
                </Button>
              )}
            </Box>
          </Paper>

          {/* Datos */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardHeader caption="DATOS" title="Copia de seguridad" />
            <Box sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Auto-backup
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Copia automática de tus datos
                  </Typography>
                </Box>
                <Switch checked={dataBackupEnabled} onChange={(e) => onToggleBackup(e.target.checked)} />
              </Box>

              {dataBackupEnabled && (
                <FormControl fullWidth size="small" sx={{ mt: 1.5 }}>
                  <InputLabel id="backup-frequency-label">Frecuencia</InputLabel>
                  <Select
                    labelId="backup-frequency-label"
                    label="Frecuencia"
                    value={backupFrequency}
                    onChange={(e) => onFrequencyChange(e.target.value)}
                    sx={{ borderRadius: 2 }}
                  >
                    {BACKUP_FREQUENCIES.map((f) => (
                      <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}

              <Divider sx={{ my: 1.5 }} />
              <InfoRow
                label="Último backup"
                value={lastBackup.label}
                sub={lastBackup.time ? `a las ${lastBackup.time}` : 'Todavía no hiciste una copia'}
              />

              <Button
                fullWidth
                variant="outlined"
                onClick={onCreateBackup}
                disabled={isCreatingBackup}
                startIcon={isCreatingBackup ? <CircularProgress size={16} /> : <SaveIcon />}
                sx={{ mt: 1.5, borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
              >
                {isCreatingBackup ? 'Creando backup...' : 'Exportar backup ahora'}
              </Button>
            </Box>
          </Paper>

          {/* Avanzado */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardHeader caption="AVANZADO" title="Herramientas" />
            <Box sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Pantallas de prueba para revisar animaciones y flujos.
              </Typography>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<PlayCircleIcon />}
                onClick={onTestAnimation}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  borderStyle: 'dashed',
                  color: 'text.secondary',
                  '&:hover': { borderColor: 'primary.main', color: 'primary.main' },
                }}
              >
                Probar animación de éxito
              </Button>
            </Box>
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default ConfiguracionDesktop;
