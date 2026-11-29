import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { paths } from '../../navigation/paths';
import {
  Box, Typography, TextField, Button, Snackbar, Alert, Checkbox,
  FormControlLabel,
} from '@mui/material';
import { addNutriente } from '../../services/plants';
import { AnimatedGroup, AnimatedItem, AnimatedSuccess } from '../../design-system';
import WizardFooter from '../../components/plants/WizardFooter';
import WizardShell from '../../components/shared/WizardShell';

const COLOR = '#4CAF50';

const CrearNutriente = () => {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [foliar, setFoliar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [snack, setSnack] = useState('');

  const canSubmit = name.trim() && brand.trim();

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const _name = name.trim();
      const _brand = brand.trim();
      await addNutriente({ name: _name, brand: _brand, type: 'Fertilizante', foliar });
      setSavedSnapshot({ name: _name, brand: _brand, foliar });
    } catch {
      setSnack('Error al guardar');
    }
    setSubmitting(false);
  };

  if (savedSnapshot) {
    return (
      <WizardShell bare onClose={() => navigate(-1)}>
        <AnimatedSuccess color={COLOR} title="¡Nutriente creado!">
          <Typography variant="body1" sx={{ fontWeight: 600, mb: 0.5 }}>{savedSnapshot.name}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            {savedSnapshot.brand}{savedSnapshot.foliar ? ' · Foliar' : ''}
          </Typography>
          <Button fullWidth variant="contained" size="large"
            onClick={() => { setName(''); setBrand(''); setFoliar(false); setSavedSnapshot(null); }}
            sx={{ maxWidth: 320, bgcolor: COLOR, color: 'white', borderRadius: 999, py: 1.5, fontWeight: 600, textTransform: 'none', '&:hover': { opacity: 0.9 } }}>
            Crear otro
          </Button>
          <Button onClick={() => navigate(paths.nutrients)} sx={{ mt: 1, textTransform: 'none', color: 'text.secondary' }}>Volver a Nutrientes</Button>
        </AnimatedSuccess>
      </WizardShell>
    );
  }

  return (
    <>
      <WizardShell busy={submitting}
        title="Crear Nutriente"
        onClose={() => navigate(-1)}
        onEnter={canSubmit ? handleSubmit : undefined}
        footer={<WizardFooter label="Guardar Nutriente" disabled={!canSubmit} onClick={handleSubmit} loading={submitting} color={COLOR} />}
      >
        <AnimatedGroup>
          <AnimatedItem>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
              NOMBRE
            </Typography>
            <TextField fullWidth multiline rows={2} value={name} autoFocus
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Bio Grow, Top Max..."
              sx={{ mb: 3, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />

            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', display: 'block', mb: 1 }}>
              MARCA
            </Typography>
            <TextField fullWidth multiline rows={2} value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Ej: BioBizz, Advanced Nutrients..."
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />

            <FormControlLabel
              control={(
                <Checkbox
                  checked={foliar}
                  onChange={(e) => setFoliar(e.target.checked)}
                  inputProps={{ 'aria-label': 'Foliar' }}
                  sx={{ '&.Mui-checked': { color: '#7CB342' } }}
                />
              )}
              label={(
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Foliar</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Se aplica por aspersión, no va en la solución.
                  </Typography>
                </Box>
              )}
              sx={{
                mt: 2,
                mx: 0,
                width: '100%',
                alignItems: 'center',
                border: '1px solid',
                borderColor: foliar ? '#7CB342' : 'divider',
                bgcolor: foliar ? 'rgba(124, 179, 66, 0.08)' : 'transparent',
                borderRadius: 2,
                px: 1.5,
                py: 0.75,
                transition: 'border-color 0.15s, background-color 0.15s',
              }}
            />
          </AnimatedItem>
        </AnimatedGroup>
      </WizardShell>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>{snack}</Alert>
      </Snackbar>
    </>
  );
};

export default CrearNutriente;
