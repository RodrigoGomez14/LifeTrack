import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { getPhotoOrderPositions, getPlantNumber } from './plantsHelpers';

// Orden en el que el wizard de fotos avanza para las plantas separadas de 3 L.
// Se guarda por ambiente como números de planta (Genética 1, 2, ...) y se
// configura una sola vez. En un RDWC de satélites siempre hay 4 lugares,
// aunque hoy falte alguna planta: los números sin planta quedan desactivados.
const PhotoOrderDialog = ({ open, ambiente, plants = [], onClose, onSave }) => {
  const theme = useTheme();
  const [ordered, setOrdered] = useState([]);
  const [saving, setSaving] = useState(false);

  const numberCounts = useMemo(() => {
    const map = new Map();
    plants.forEach((plant) => {
      const number = getPlantNumber(plant);
      if (number !== null) map.set(number, (map.get(number) || 0) + 1);
    });
    return map;
  }, [plants]);

  const duplicateNumbers = useMemo(
    () => [...numberCounts.entries()]
      .filter(([, count]) => count > 1)
      .map(([number, count]) => ({ number, count })),
    [numberCounts]
  );

  useEffect(() => {
    if (!open) return;
    setOrdered(getPhotoOrderPositions(ambiente, plants));
    setSaving(false);
  }, [open, plants, ambiente]);

  const move = (index, direction) => {
    setOrdered((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [position] = next.splice(index, 1);
      next.splice(target, 0, position);
      return next;
    });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave?.(ambiente, ordered);
      onClose?.();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, pb: 0.5 }}>
        Orden de fotos
        <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
          Ambiente {ambiente?.number}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, mt: 0.5 }}>
          Ordená los números de planta. Arriba se fotografía primero. Los
          números que hoy no tienen planta quedan desactivados y se saltean.
        </Typography>

        {duplicateNumbers.length > 0 && (
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
            {duplicateNumbers.length === 1
              ? `Hay ${duplicateNumbers[0].count} plantas que terminan en ${duplicateNumbers[0].number}.`
              : 'Hay varios números repetidos entre las plantas del ambiente.'}{' '}
            El wizard las muestra a todas; la que no entra en el orden completa
            el primer lugar libre.
          </Alert>
        )}

        {ordered.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
            Este ambiente no tiene plantas activas.
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {ordered.map((number, index) => {
              const active = numberCounts.has(number);
              return (
                <Box
                  key={number}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 1.5,
                    py: 1,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: alpha(theme.palette.primary.main, active ? 0.03 : 0),
                    opacity: active ? 1 : 0.55,
                  }}
                >
                  <Typography
                    sx={{
                      width: 40,
                      flexShrink: 0,
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '1.35rem',
                      lineHeight: 1.2,
                      color: active
                        ? theme.palette.common.white
                        : alpha(theme.palette.common.white, 0.38),
                    }}
                  >
                    {number}
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <IconButton
                    size="small"
                    aria-label={`Subir número ${number}`}
                    disabled={index === 0 || saving}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label={`Bajar número ${number}`}
                    disabled={index === ordered.length - 1 || saving}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                </Box>
              );
            })}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: 'none', borderRadius: 999 }}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving || ordered.length === 0}
          startIcon={<PhotoCameraOutlinedIcon />}
          sx={{ textTransform: 'none', borderRadius: 999, fontWeight: 600 }}
        >
          {saving ? 'Guardando...' : 'Guardar orden'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PhotoOrderDialog;
