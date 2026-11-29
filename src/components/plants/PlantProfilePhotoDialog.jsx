import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Box,
  Typography,
  Button,
  Grid,
  IconButton,
  Paper,
  Chip,
  Tooltip,
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import AddAPhotoIcon from '@mui/icons-material/AddAPhoto';
import { paths } from '../../navigation/paths';
import {
  getProfilePhotoShot,
  getStageRanges,
  isProfilePhotoImage,
  normalizeDate,
  parseDateToTimestamp,
} from './plantsHelpers';

const DAY_MS = 24 * 60 * 60 * 1000;

const PlantProfilePhotoDialog = ({ open, onClose, plant, onSelect, onPreview }) => {
  const theme = useTheme();
  // La foto de perfil sale de una sola toma según la etapa: cercano en
  // floración, lejano en el resto del ciclo. El resto no se ofrece acá para que
  // el perfil sea comparable semana a semana.
  const profileShot = getProfilePhotoShot(plant);
  const profileImages = Object.entries(plant.images || {}).filter(
    ([, image]) => (
      isProfilePhotoImage(plant, image)
      && (image.thumbUrl || image.url || image.dataUrl)
    )
  );
  const hasImages = profileImages.length > 0;
  const stageRanges = useMemo(() => getStageRanges(plant), [plant]);
  const previewItems = profileImages.map(([, image]) => ({
    src: image.url || image.thumbUrl || image.dataUrl,
    title: image.date,
    subtitle: `${plant.name} · Foto de perfil`,
    alt: `Foto del ${image.date} de ${plant.name}`,
  }));

  // Etapa y día/semana dentro de esa etapa para la fecha de cada foto.
  const getStageInfo = (dateStr) => {
    const photoTs = parseDateToTimestamp(normalizeDate(dateStr));
    if (!photoTs) return null;
    const range = stageRanges.find((r) => photoTs >= r.start && photoTs < r.end)
      || [...stageRanges].reverse().find((r) => photoTs >= r.start);
    if (!range) return null;
    const days = Math.floor((photoTs - range.start) / DAY_MS) + 1;
    const weeks = Math.max(1, Math.floor((days - 1) / 7) + 1);
    return { stage: range.stage, days, weeks, color: range.color };
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Seleccionar Foto de Perfil
        <IconButton aria-label="cerrar" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {hasImages ? (
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {profileImages.map(([key, image], imageIndex) => {
              const isCurrentProfile = plant.profilePhotoKey === key;
              // La grilla muestra el thumbnail; la foto completa queda para el perfil.
              const previewUrl = image.thumbUrl || image.url || image.dataUrl;
              const stageInfo = getStageInfo(image.date);
              return (
                <Grid item xs={6} sm={4} md={3} key={key}>
                  <Paper
                    elevation={3}
                    sx={{
                      p: 1,
                      position: 'relative',
                      border: isCurrentProfile ? `2px solid ${theme.palette.primary.main}` : 'none',
                      opacity: isCurrentProfile ? 0.8 : 1,
                      transition: 'all 0.2s',
                      '&:hover': {
                        transform: 'scale(1.03)',
                        boxShadow: `0 8px 16px ${alpha(theme.palette.common.black, 0.15)}`,
                      },
                    }}
                  >
                    <Tooltip title="Ver a pantalla completa">
                      <IconButton
                        size="small"
                        aria-label={`Ver foto del ${image.date} a pantalla completa`}
                        onClick={() => onPreview?.({
                          photos: previewItems,
                          index: imageIndex,
                        })}
                        sx={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          zIndex: 2,
                          width: 34,
                          height: 34,
                          color: '#fff',
                          bgcolor: alpha('#000', 0.42),
                          backdropFilter: 'blur(6px)',
                          '&:hover': { bgcolor: alpha('#000', 0.58) },
                        }}
                      >
                        <ZoomInIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Tooltip>

                    <Box
                      sx={{
                        width: '100%',
                        height: 150,
                        backgroundImage: `url(${previewUrl})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        borderRadius: 1,
                        cursor: 'pointer',
                      }}
                      onClick={() => onSelect(image, key)}
                    />

                    {isCurrentProfile && (
                      <Chip
                        label="Actual"
                        color="primary"
                        size="small"
                        sx={{ position: 'absolute', top: 8, right: 8, fontWeight: 'bold' }}
                      />
                    )}

                    <Box sx={{ mt: 1.25, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.4 }}>
                      <Typography
                        variant="subtitle1"
                        sx={{ fontWeight: 800, lineHeight: 1.15, color: 'text.primary' }}
                      >
                        {image.date}
                      </Typography>
                      {stageInfo && (
                        <>
                          <Typography
                            variant="caption"
                            sx={{ color: 'text.secondary', fontWeight: 600, lineHeight: 1.2 }}
                          >
                            D {String(stageInfo.days).padStart(2, '0')} (S{stageInfo.weeks})
                          </Typography>
                          <Box
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.5,
                              px: 0.75,
                              py: 0.2,
                              mt: 0.25,
                              borderRadius: 999,
                              bgcolor: alpha(stageInfo.color, 0.08),
                              border: `1px solid ${alpha(stageInfo.color, 0.2)}`,
                              maxWidth: '100%',
                              overflow: 'hidden',
                            }}
                          >
                            <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: stageInfo.color, flexShrink: 0 }} />
                            <Typography
                              variant="caption"
                              sx={{
                                color: stageInfo.color,
                                fontWeight: 700,
                                fontSize: '0.62rem',
                                letterSpacing: 0.5,
                                textTransform: 'uppercase',
                                lineHeight: 1,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {stageInfo.stage}
                            </Typography>
                          </Box>
                        </>
                      )}
                    </Box>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="body1" color="text.secondary" gutterBottom>
              No hay fotos {profileShot.label} disponibles
            </Typography>
            <Button
              variant="contained"
              component={Link}
              to={paths.plantPhoto(plant.id)}
              startIcon={<AddAPhotoIcon />}
              sx={{ mt: 2 }}
            >
              Añadir Nueva Foto
            </Button>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PlantProfilePhotoDialog;
